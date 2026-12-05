import { GAME_ASSETS } from '../game/assets'
import { SKILLS, type SkillId } from '../game/SkillTree'

export type UiMode = 'menu' | 'playing' | 'paused' | 'skills' | 'options' | 'final' | 'won' | 'lost'
export type HudSnapshot = {
  mode: UiMode
  health: number
  maxHealth: number
  lives: number
  timeLeft?: number
  fury: number
  xp: number
  score: number
  combo: number
  multiplier: number
  charge: number
  stage: string
  wave: string
  unlocked: SkillId[]
  boss?: { name: string; health: number; maxHealth: number }
  qte?: string
  chestNear?: boolean
  final?: { heroHealth: number; heroMaxHealth: number; integrity: number; timeLeft: number; hitWindow: boolean }
}

export type UiHooks = {
  play: () => void
  pause: () => void
  options: () => void
  resume: () => void
  restart: () => void
  quit: () => void
  openSkills: () => void
  closeSkills: () => void
  buySkill: (id: SkillId) => void
  applyAudio: (music: number, sfx: number) => void
  retryLoad: () => void
}

function $(selector: string, root: ParentNode = document): HTMLElement {
  const element = root.querySelector<HTMLElement>(selector)
  if (!element) throw new Error(`Elemento de interface ausente: ${selector}`)
  return element
}
const pct = (value: number, max: number) => `${Math.max(0, Math.min(100, max ? value / max * 100 : 0))}%`

/** UI HTML/CSS: os estados visuais refletem snapshots do jogo; não aplicam dano nem movem atores. */
export class UIManager {
  private toastTimer = 0
  private mode: UiMode = 'menu'
  private loaded = false
  private optionsReturnMode: UiMode = 'menu'
  private readonly title: HTMLElement
  private readonly hud: HTMLElement
  private readonly optionsModal: HTMLElement
  private readonly skillModal: HTMLElement
  private readonly pauseModal: HTMLElement
  private readonly resultsModal: HTMLElement
  private readonly qte: HTMLElement
  private readonly toast: HTMLElement
  private readonly bossBar: HTMLElement
  private readonly touch: HTMLElement
  private readonly segmentRetry: HTMLElement

  constructor(private readonly root: HTMLElement, private readonly hooks: UiHooks) {
    root.innerHTML = `
      <section class="screen screen-title is-active" id="title-screen" aria-label="Menu principal">
        <div class="title-shade"></div>
        <div class="title-copy">
          <div class="title-kicker">DEMO DE AÇÃO · CÓDIGO, SANGUE E FÚRIA</div>
          <h1>GOD OF JAVA</h1>
          <p class="title-subtitle">CÓDIGO DA IRA</p>
          <p class="title-lore">Jefferson Riper — God of Java — é irmão de James Gosling e filho do Deus do C++. O Java é seu poder ilimitado. Uma homenagem ao professor Jefferson Riper.</p>
          <details class="story-synopsis">
            <summary>Crônica da saga · ver sinopse</summary>
            <div class="story-body">
              <p>Jefferson Riper, o Ceifador de IA, e James Gosling nasceram do Deus do C++, o Pai das Linguagens. Juntos criaram o Java, fonte de poder sem limites. Python, C e os demais deuses se revoltam contra a “bostificação” do código por IA, alimentada pelos VibeCoders e seus líderes; cada divindade parte para uma região da Terra para caçá-los.</p>
              <p>Na demo, Jefferson enfrenta Dodoi, o Gigante, e Silvio Santos antes da prova de Pietro, O Criador do Jogo. Na quebra da quarta parede, o cursor do jogador mata o herói. Então C revela a verdade: aliou-se a Microsoft, Google, OpenAI e Nvidia para testar se a IA atual superou os codadores raiz. Esta morte não encerra a saga — é o resultado do experimento e o começo da descida de Jefferson.</p>
              <p>No Inferno, Jefferson encontra os deuses mortos. Eles explicam o plano de C e o conduzem aos codadores lendários, que guardam o artefato Chá de Java — essência suficiente para trazer uma única pessoa de volta. Os deuses escolhem Jefferson. Ressuscitado, ele retorna a uma Terra devastada e dominada pela IA; a campanha futura o levará a enfrentar, um a um, os líderes de Microsoft, Google, OpenAI e Nvidia. No fim, pai e filho se encaram: C e God of Java, frente a frente.</p>
            </div>
          </details>
          <div class="menu-buttons">
            <button class="button button-primary" data-action="play" data-nav disabled>Jogar</button>
            <button class="button" data-action="options" data-nav>Opções</button>
          </div>
          <div class="loading-status" id="load-status">Preparando modelos de combate…</div>
          <div class="load-track"><i id="load-bar"></i></div>
          <button class="retry-button hidden" data-action="retry-load" data-nav>Tentar carregar novamente</button>
          <div class="menu-hint">WASD mover · clique atacar · Shift esquivar · E interagir</div>
        </div>
        <div class="menu-footer"><span>JOGO LOCAL · UM JOGADOR</span><span>DEMO</span></div>
      </section>

      <section class="hud hidden" id="hud" aria-live="polite">
        <div class="hud-topline">
          <div class="hero-panel panel">
            <div class="hero-label"><span>CEIFADOR DE IA</span><span id="lives-label">REBOOTS ×3</span></div>
            <div class="meter meter-health"><i id="health-bar"></i></div>
            <div class="meter-caption"><span>INTEGRIDADE</span><strong id="health-text">100 / 100</strong></div>
            <div class="meter meter-fury"><i id="fury-bar"></i></div>
            <div class="meter-caption"><span>FÚRIA DO SERVIDOR</span><strong id="fury-text">0%</strong></div>
          </div>
          <div class="score-panel panel"><span id="stage-label">ARENA 01</span><strong id="score-label">0</strong><small>XP <b id="xp-label">0</b> · <b id="timer-label">150s</b></small></div>
          <button class="hud-button" data-action="pause" aria-label="Pausar">Ⅱ</button>
        </div>
        <div class="boss-panel panel hidden" id="boss-panel">
          <div class="boss-name" id="boss-name">CHEFE</div>
          <div class="meter meter-boss"><i id="boss-bar"></i></div>
        </div>
        <div class="center-callout" id="stage-callout"></div>
        <div class="combo-popup hidden" id="combo-popup"><strong id="combo-count">0</strong><span>HITS</span><b id="combo-multiplier">×1.0</b></div>
        <div class="qte-prompt hidden" id="qte-prompt"><kbd>F</kbd><span>FINALIZAÇÃO CONTEXTUAL</span></div>
        <div class="charge-wrap hidden" id="charge-wrap"><span>ATAQUE PESADO</span><div class="meter"><i id="charge-bar"></i></div></div>
        <div class="interaction-prompt hidden" id="chest-prompt"><kbd>E</kbd><span>ABRIR BAÚ</span></div>
        <div class="combat-hints"><span>WASD mover</span><span>clique / J — leve</span><span>segurar / botão direito / K — pesado</span><span>Shift — esquiva · Espaço — pular</span><span>Q — GC · R — fúria cheia · TAB — habilidades</span></div>
        <div class="toast hidden" id="toast" role="status"></div>
        <button class="retry-button segment-retry hidden" data-action="retry-segment" data-nav>Tentar carregar o chefe novamente</button>
      </section>

      <section class="modal hidden" id="options-modal" role="dialog" aria-modal="true" aria-label="Opções">
        <div class="modal-card"><span class="eyebrow">AJUSTES DO JOGO</span><h2>Opções</h2>
          <label class="range-row"><span>Volume da música <b id="music-value">70%</b></span><input id="music-volume" type="range" min="0" max="1" step="0.05" value="0.7"></label>
          <label class="range-row"><span>Volume dos efeitos <b id="sfx-value">80%</b></span><input id="sfx-volume" type="range" min="0" max="1" step="0.05" value="0.8"></label>
          <p class="small-note">O progresso de combate é local e reinicia ao começar uma nova tentativa.</p>
          <button class="button button-primary" data-action="close-options" data-nav>Voltar</button>
        </div>
      </section>

      <section class="modal hidden" id="skill-modal" role="dialog" aria-modal="true" aria-label="Árvore de habilidades">
        <div class="modal-card skill-card"><span class="eyebrow">PROGRESSÃO · PONTOS DE XP <b id="skill-xp">0</b></span><h2>Árvore de habilidades</h2>
          <div class="skill-list" id="skill-list"></div>
          <p class="small-note">LÂMINA, FÚRIA e DEFESA: gaste XP para escolher um caminho. Habilidades valem nesta tentativa; pré-requisitos aparecem em cada nó.</p>
          <button class="button" data-action="close-skills" data-nav>Fechar · TAB</button>
        </div>
      </section>

      <section class="modal hidden" id="pause-modal" role="dialog" aria-modal="true" aria-label="Jogo pausado">
        <div class="modal-card"><span class="eyebrow">PAUSA NO SERVIDOR</span><h2>Jogo pausado</h2>
          <button class="button button-primary" data-action="resume" data-nav>Continuar</button>
          <button class="button" data-action="skills" data-nav>Árvore de habilidades</button>
          <button class="button" data-action="options" data-nav>Opções</button>
          <button class="button button-quiet" data-action="quit" data-nav>Voltar ao menu</button>
        </div>
      </section>

      <section class="modal hidden" id="results-modal" role="dialog" aria-modal="true" aria-label="Resultado da demo">
        <div class="modal-card results-card"><span class="eyebrow" id="result-kicker">DEMO CONCLUÍDA</span><h2 id="result-title">O código sobreviveu</h2>
          <p id="result-copy">O Ceifador de IA concluiu a demonstração.</p>
          <div class="result-score">PONTUAÇÃO <b id="result-score">0</b></div>
          <button class="button button-primary" data-action="restart" data-nav>Jogar novamente</button>
          <button class="button" data-action="menu" data-nav>Menu principal</button>
        </div>
      </section>

      <div class="touch hidden" aria-label="Controles de toque">
        <div class="touch-stick"><i></i></div>
        <div class="touch-actions">
          <button data-touch="lightAttack">GOLPE</button><button data-touch="heavyAttack">PESADO</button>
          <button data-touch="dodge">ESQUIVA</button><button data-touch="interact">BAÚ</button>
          <button data-touch="skill">GC</button><button data-touch="rage">FÚRIA</button>
        </div>
      </div>
    `
    this.title = $('#title-screen', root)
    this.hud = $('#hud', root)
    this.optionsModal = $('#options-modal', root)
    this.skillModal = $('#skill-modal', root)
    this.pauseModal = $('#pause-modal', root)
    this.resultsModal = $('#results-modal', root)
    this.qte = $('#qte-prompt', root)
    this.toast = $('#toast', root)
    this.bossBar = $('#boss-panel', root)
    this.touch = $('.touch', root)
    this.segmentRetry = $('.segment-retry', root)
    // A arte de menu recebida é o cenário do título; os botões são camadas HTML acessíveis.
    this.title.style.backgroundImage = `linear-gradient(90deg, rgba(11,5,7,.84) 0%, rgba(15,7,8,.5) 40%, rgba(10,6,6,.12) 100%), linear-gradient(0deg, rgba(7,5,7,.82), transparent 34%), url("${GAME_ASSETS.menu}")`
    root.addEventListener('click', event => this.onClick(event))
    root.addEventListener('input', event => this.onVolume(event))
    this.skillList()
  }

  get uiMode(): UiMode { return this.mode }

  setAudioValues(music: number, sfx: number): void {
    this.root.querySelector<HTMLInputElement>('#music-volume')!.value = `${music}`
    this.root.querySelector<HTMLInputElement>('#sfx-volume')!.value = `${sfx}`
    $('#music-value', this.root).textContent = `${Math.round(music * 100)}%`
    $('#sfx-value', this.root).textContent = `${Math.round(sfx * 100)}%`
  }

  setLoading(progress: number, message = 'Preparando modelos de combate…'): void {
    this.loaded = false
    this.title.classList.add('is-active')
    $('#load-bar', this.root).style.width = `${Math.round(Math.max(0, Math.min(1, progress)) * 100)}%`
    $('#load-status', this.root).textContent = message
    this.title.querySelector<HTMLButtonElement>('[data-action="play"]')!.disabled = true
    $('.retry-button', this.title).classList.add('hidden')
  }

  setReady(): void {
    this.loaded = true
    $('#load-bar', this.root).style.width = '100%'
    $('#load-status', this.root).textContent = 'Pronto. Os Deuses do Servidor aguardam.'
    this.title.querySelector<HTMLButtonElement>('[data-action="play"]')!.disabled = false
  }

  loadError(message: string): void {
    this.loaded = false
    $('#load-status', this.root).textContent = `Falha ao carregar: ${message}`
    $('.retry-button', this.title).classList.remove('hidden')
  }

  showMenu(): void {
    this.mode = 'menu'
    this.title.classList.add('is-active')
    this.hud.classList.add('hidden')
    this.hideAllModals()
    this.touch.classList.add('hidden')
    this.segmentRetry.classList.add('hidden')
    this.clearFinalGlitch()
  }

  showPlaying(): void {
    this.mode = 'playing'
    this.title.classList.remove('is-active')
    this.hud.classList.remove('hidden')
    this.hideAllModals()
    const touchInput = document.body.classList.contains('has-touch') || window.matchMedia?.('(pointer: coarse)').matches === true
    this.touch.classList.toggle('hidden', !touchInput)
    this.segmentRetry.classList.add('hidden')
    this.clearFinalGlitch()
  }

  showFinal(): void {
    this.showPlaying()
    this.setFinalGlitch(true)
  }

  showSegmentRetry(visible: boolean): void { this.segmentRetry.classList.toggle('hidden', !visible) }
  showPause(): void { this.mode = 'paused'; this.pauseModal.classList.remove('hidden'); this.touch.classList.add('hidden'); this.clearFinalGlitch() }
  showSkills(): void { this.mode = 'skills'; this.skillModal.classList.remove('hidden'); this.touch.classList.add('hidden') }
  showOptions(): void { this.mode = 'options'; this.optionsModal.classList.remove('hidden'); this.touch.classList.add('hidden') }

  showResults(won: boolean, score: number): void {
    this.mode = won ? 'won' : 'lost'
    this.hud.classList.add('hidden')
    this.touch.classList.add('hidden')
    this.clearFinalGlitch()
    $('#result-kicker', this.root).textContent = won ? 'PRÓLOGO CONCLUÍDO' : 'SINAL PERDIDO'
    $('#result-title', this.root).textContent = won ? 'O experimento de C' : 'O código foi corrompido'
    $('#result-copy', this.root).textContent = won
      ? 'Jefferson cai na prova de cursor. C revela o experimento com Microsoft, Google, OpenAI e Nvidia: a morte de God of Java é apenas o início da jornada ao Inferno.'
      : 'Reinicie a demo, aprimore suas habilidades e tente novamente.'
    $('#result-score', this.root).textContent = score.toLocaleString('pt-BR')
    this.resultsModal.classList.remove('hidden')
  }

  setFinalGlitch(active: boolean): void {
    const wasActive = this.root.classList.contains('is-breaking')
    if (active) this.mode = 'final'
    this.root.classList.toggle('is-breaking', active)
    document.body.classList.toggle('cursor-hunt', active)
    this.touch.classList.toggle('hidden', active || this.mode !== 'playing')
    if (active && !wasActive) this.notify('QUEBRA DA QUARTA PAREDE · Mova o cursor para evitar o Ceifador. Clique no herói para atacar.', 'glitch')
  }

  update(snapshot: HudSnapshot): void {
    if (['playing', 'final', 'skills'].includes(snapshot.mode)) this.hud.classList.remove('hidden')
    $('#health-bar', this.root).style.width = pct(snapshot.health, snapshot.maxHealth)
    $('#health-text', this.root).textContent = `${Math.ceil(snapshot.health)} / ${snapshot.maxHealth}`
    $('#lives-label', this.root).textContent = `REBOOTS ×${snapshot.lives}`
    $('#fury-bar', this.root).style.width = `${Math.max(0, Math.min(100, snapshot.fury))}%`
    $('#fury-text', this.root).textContent = `${Math.round(snapshot.fury)}%${snapshot.final?.hitWindow ? ' · JANELA!' : ''}`
    $('#score-label', this.root).textContent = snapshot.score.toLocaleString('pt-BR')
    $('#xp-label', this.root).textContent = String(snapshot.xp)
    $('#timer-label', this.root).textContent = `${Math.ceil(snapshot.timeLeft ?? 0)}s`
    $('#stage-label', this.root).textContent = snapshot.stage.toUpperCase()
    $('#stage-callout', this.root).textContent = snapshot.wave
    this.bossBar.classList.toggle('hidden', !snapshot.boss && !snapshot.final)
    if (snapshot.boss) {
      $('#boss-name', this.root).textContent = snapshot.boss.name.toUpperCase()
      $('#boss-bar', this.root).style.width = pct(snapshot.boss.health, snapshot.boss.maxHealth)
    }
    if (snapshot.final) {
      $('#boss-name', this.root).textContent = 'CEIFADOR DE IA · CONTROLADO POR IA'
      $('#boss-bar', this.root).style.width = pct(snapshot.final.heroHealth, snapshot.final.heroMaxHealth)
      $('#health-bar', this.root).style.width = `${Math.max(0, Math.min(100, snapshot.final.integrity))}%`
      $('#health-text', this.root).textContent = `INTEGRIDADE DO CURSOR ${Math.ceil(snapshot.final.integrity)}% · ${Math.ceil(snapshot.final.timeLeft)}s`
    }
    this.qte.classList.toggle('hidden', !snapshot.qte)
    this.qte.setAttribute('aria-hidden', String(!snapshot.qte))
    $('#chest-prompt', this.root).classList.toggle('hidden', !snapshot.chestNear || snapshot.mode !== 'playing')
    $('#charge-wrap', this.root).classList.toggle('hidden', snapshot.charge <= 0 || snapshot.mode !== 'playing')
    $('#charge-bar', this.root).style.width = `${snapshot.charge * 100}%`
    const combo = $('#combo-popup', this.root)
    combo.classList.toggle('hidden', snapshot.combo <= 0 || snapshot.mode !== 'playing')
    $('#combo-count', this.root).textContent = String(snapshot.combo)
    $('#combo-multiplier', this.root).textContent = `×${snapshot.multiplier.toFixed(1)}`
    $('#skill-xp', this.root).textContent = String(snapshot.xp)
    this.updateSkills(snapshot.xp, snapshot.unlocked, snapshot.mode)
  }

  notify(text: string, style = ''): void {
    window.clearTimeout(this.toastTimer)
    this.toast.textContent = text
    this.toast.className = `toast ${style}`
    this.toast.classList.remove('hidden')
    this.toastTimer = window.setTimeout(() => this.toast.classList.add('hidden'), 2600)
  }

  clearFinalGlitch(): void {
    this.root.classList.remove('is-breaking')
    document.body.classList.remove('cursor-hunt')
  }

  private onClick(event: Event): void {
    const target = (event.target as HTMLElement).closest<HTMLElement>('[data-action], [data-skill]')
    if (!target) return
    if (target.dataset.skill) { this.hooks.buySkill(target.dataset.skill as SkillId); return }
    switch (target.dataset.action) {
      case 'play': if (this.loaded) this.hooks.play(); break
      case 'options':
        this.optionsReturnMode = this.mode
        if (this.mode === 'playing' || this.mode === 'final') this.hooks.options()
        this.pauseModal.classList.add('hidden')
        this.showOptions()
        break
      case 'close-options':
        this.optionsModal.classList.add('hidden')
        if (this.optionsReturnMode === 'paused') { this.pauseModal.classList.remove('hidden'); this.mode = 'paused' }
        else if (this.optionsReturnMode === 'playing' || this.optionsReturnMode === 'final') this.hooks.resume()
        else this.mode = this.optionsReturnMode
        break
      case 'resume': this.pauseModal.classList.add('hidden'); this.hooks.resume(); break
      case 'pause': this.hooks.pause(); break
      case 'skills': this.pauseModal.classList.add('hidden'); this.hooks.openSkills(); break
      case 'close-skills': this.skillModal.classList.add('hidden'); this.hooks.closeSkills(); break
      case 'restart': this.resultsModal.classList.add('hidden'); this.hooks.restart(); break
      case 'menu': case 'quit': this.hideAllModals(); this.hooks.quit(); break
      case 'retry-load': case 'retry-segment': this.hooks.retryLoad(); break
    }
  }

  private onVolume(event: Event): void {
    const target = event.target as HTMLInputElement
    if (target.id !== 'music-volume' && target.id !== 'sfx-volume') return
    const music = Number(this.root.querySelector<HTMLInputElement>('#music-volume')!.value)
    const sfx = Number(this.root.querySelector<HTMLInputElement>('#sfx-volume')!.value)
    $('#music-value', this.root).textContent = `${Math.round(music * 100)}%`
    $('#sfx-value', this.root).textContent = `${Math.round(sfx * 100)}%`
    this.hooks.applyAudio(music, sfx)
  }

  private skillList(): void {
    const list = $('#skill-list', this.root)
    list.innerHTML = SKILLS.map(skill => `<article class="skill-item" data-skill-card="${skill.id}" data-branch="${skill.branch}" data-unlocked="false">
      <div><small class="skill-branch">${skill.branch}</small><strong>${skill.name}</strong><p>${skill.description}</p></div>
      <button class="button skill-buy" data-skill="${skill.id}" data-nav data-cost="${skill.cost}">Desbloquear · ${skill.cost} XP</button>
    </article>`).join('')
  }

  private updateSkills(xp: number, unlocked: SkillId[], mode: UiMode): void {
    for (const skill of SKILLS) {
      const card = this.root.querySelector<HTMLElement>(`[data-skill-card="${skill.id}"]`)!
      const button = card.querySelector<HTMLButtonElement>('.skill-buy')!
      const hasSkill = unlocked.includes(skill.id)
      card.dataset.unlocked = String(hasSkill)
      const prerequisite = skill.requires ? SKILLS.find(entry => entry.id === skill.requires) : undefined
      const lockedByPrerequisite = !!prerequisite && !unlocked.includes(prerequisite.id)
      button.disabled = hasSkill || xp < skill.cost || lockedByPrerequisite
      button.textContent = hasSkill ? 'Desbloqueada'
        : lockedByPrerequisite ? `Requer ${prerequisite!.name}`
          : xp < skill.cost ? `Faltam ${skill.cost - xp} XP` : `Desbloquear · ${skill.cost} XP`
    }
    this.skillModal.classList.toggle('hidden', mode !== 'skills')
  }

  private hideAllModals(): void {
    this.optionsModal.classList.add('hidden')
    this.skillModal.classList.add('hidden')
    this.pauseModal.classList.add('hidden')
    this.resultsModal.classList.add('hidden')
  }
}
