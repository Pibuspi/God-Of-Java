import * as THREE from 'three'
import type { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js'
import type { Input } from '../engine/input'
import type { Audio } from '../engine/audio'
import type { Assets } from '../engine/assets'
import type { Renderer } from '../engine/renderer'
import type { HudSnapshot, UiMode } from '../ui/UIManager'
import { GAME_ASSETS } from './assets'
import { Arena } from './Arena'
import { BossAIPietro } from './BossAIPietro'
import { ChestSystem } from './ChestSystem'
import { CombatSystem, type AttackResult } from './CombatSystem'
import { CONFIG } from './config'
import { Effects } from './fx'
import { EnemyController, type EnemyKind } from './EnemyController'
import { PlayerController } from './PlayerController'
import { SkillTree, SKILLS, type SkillId } from './SkillTree'
import { tuning } from './tuning'

type GameMode = 'attract' | 'loading' | 'playing' | 'paused' | 'skills' | 'final' | 'ended'
type BaseModels = { reaper: GLTF; vibecoder: GLTF }
type Encounter =
  | { kind: 'horde'; stage: string; title: string; count: number; z: number }
  | { kind: 'boss'; stage: string; title: string; boss: 'dodoi' | 'silvio'; z: number }

/** Encontros mantêm a progressão linear: duas hordas → Dodoi → horda → Silvio → horda → Pietro. */
const ENCOUNTERS: readonly Encounter[] = [
  { kind: 'horde', stage: 'PRÓLOGO · A LINHAGEM DO JAVA', title: 'JEFFERSON RIPER · OS DEUSES DO SERVIDOR AGUARDAM', count: 3, z: -7 },
  { kind: 'horde', stage: 'ARENA 01 · DEPENDÊNCIAS HOSTIS', title: 'PROMPTS AUTOGERADOS INVADINDO A ARENA', count: 4, z: -14 },
  { kind: 'boss', stage: 'CHEFE 01 · O BUG DE COMPILAÇÃO', title: 'DODOI, O GIGANTE', boss: 'dodoi', z: -24 },
  { kind: 'horde', stage: 'ARENA 02 · NUVEM CORROMPIDA', title: 'MAIS VIBECODERS · PROTEJA O ECOSSISTEMA', count: 4, z: -37 },
  { kind: 'boss', stage: 'CHEFE 02 · SHOW DE CAOS', title: 'SILVIO SANTOS ENTROU EM CENA', boss: 'silvio', z: -49 },
  { kind: 'horde', stage: 'ARENA 03 · SERVIDOR FINAL', title: 'ÚLTIMA HORDA · PORTÃO DO CRIADOR', count: 5, z: -61 },
]

export type SegmentState = 'loading' | 'ready' | 'error'
export type GameHooks = {
  notify: (text: string, style?: string) => void
  modeChanged: (mode: GameMode) => void
  finalWall: (active: boolean) => void
  result: (won: boolean, score: number) => void
  segment: (state: SegmentState, message: string) => void
}

/**
 * Orquestrador de jogo local. Input contém apenas intenção; movimento, golpes, recompensas e fases ficam
 * em seus módulos para que a UI HTML não controle colisões nem decisões da IA.
 */
export class Game {
  readonly arena = new Arena()
  readonly player: PlayerController
  readonly enemies: EnemyController
  readonly chests: ChestSystem
  readonly combat = new CombatSystem()
  readonly pietro = new BossAIPietro()
  readonly effects = new Effects()
  private skills = new SkillTree()
  private readonly modelSet: Record<EnemyKind, GLTF>
  private readonly loadedBosses = new Set<EnemyKind>()
  private mode: GameMode = 'attract'
  private skillsReturn: GameMode = 'playing'
  private pausedFrom: GameMode = 'playing'
  private encounterIndex = -1
  private intermission = 0
  private secondsLeft = CONFIG.run.seconds
  private simTime = 0
  private callout = 'OS DEUSES DO SERVIDOR AGUARDAM.'
  private pendingBoss: { kind: 'dodoi' | 'silvio'; index: number; z: number } | null = null
  private bossLoadFailed = false
  private resultSent = false

  constructor(
    readonly renderer: Renderer,
    private readonly input: Input,
    private readonly audio: Audio,
    private readonly assets: Assets,
    models: BaseModels,
    private readonly hooks: GameHooks,
  ) {
    this.modelSet = { vibecoder: models.vibecoder, dodoi: models.vibecoder, silvio: models.vibecoder }
    this.player = new PlayerController(this.arena.scene, models.reaper)
    this.enemies = new EnemyController(this.arena.scene, this.modelSet)
    this.chests = new ChestSystem(this.arena.scene)
    this.arena.scene.add(this.effects.mesh)
  }

  get currentMode(): GameMode { return this.mode }
  get paused(): boolean { return this.mode === 'paused' || this.mode === 'skills' || this.mode === 'loading' || this.mode === 'ended' }
  get score(): number { return this.combat.score + this.skills.score }
  get xp(): number { return this.skills.xp }

  /** Depois do primeiro quadro interativo, bosses são pré-buscados sem bloquear o menu ou a primeira arena. */
  async preloadBossModels(): Promise<void> {
    await Promise.all((['dodoi', 'silvio'] as const).map(async kind => {
      try {
        const model = await this.assets.gltf(GAME_ASSETS.models[kind])
        this.modelSet[kind] = model
        this.enemies.setModel(kind, model)
        this.loadedBosses.add(kind)
      } catch (error) {
        console.warn(`Pré-carregamento de ${kind} adiado; a entrada no chefe tentará novamente.`, error)
      }
    }))
  }

  start(): void {
    tuning.activate('run')
    this.enemies.reset()
    this.chests.reset([
      new THREE.Vector3(-4.8, 0, -9), new THREE.Vector3(4.7, 0, -20),
      new THREE.Vector3(-4.9, 0, -39), new THREE.Vector3(4.8, 0, -54),
      new THREE.Vector3(0, 0, -66),
    ])
    this.combat.reset()
    this.skills = new SkillTree()
    this.player.setCheckpoint(new THREE.Vector3(0, 0, 8))
    this.player.reset()
    this.pietro.active = false
    this.hooks.finalWall(false)
    this.input.clearEdges()
    this.encounterIndex = -1
    this.intermission = 0
    this.secondsLeft = CONFIG.run.seconds
    this.simTime = 0
    this.callout = 'JEFFERSON RIPER · GOD OF JAVA · UMA HOMENAGEM AO PROFESSOR.'
    this.resultSent = false
    this.bossLoadFailed = false
    this.pendingBoss = null
    this.setMode('playing')
    this.enterEncounter(0)
    this.audio.startMusic()
    this.audio.play('ui')
  }

  pause(): void {
    if (this.mode === 'playing' || this.mode === 'final') {
      this.pausedFrom = this.mode
      this.setMode('paused')
      this.input.clearEdges()
    }
  }

  resume(): void {
    if (this.mode === 'paused') {
      const nextMode = this.pausedFrom
      this.setMode(nextMode)
      if (nextMode === 'final') this.hooks.finalWall(true)
      this.input.clearEdges()
    }
  }

  openSkills(): void {
    if (this.mode !== 'playing' && this.mode !== 'paused') return
    this.skillsReturn = this.mode
    this.setMode('skills')
    this.input.clearEdges()
  }

  closeSkills(): void {
    if (this.mode !== 'skills') return
    this.setMode(this.skillsReturn)
    this.input.clearEdges()
  }

  buySkill(id: SkillId): boolean {
    const bought = this.skills.buy(id)
    if (bought) {
      this.audio.play('pickup')
      const name = SKILLS.find(skill => skill.id === id)?.name ?? id
      this.hooks.notify(`${name.toUpperCase()} DESBLOQUEADA!`, 'reward')
    } else this.hooks.notify('XP insuficiente, pré-requisito pendente ou habilidade já liberada.', 'warning')
    return bought
  }

  retryBossLoad(): void {
    if (!this.bossLoadFailed || !this.pendingBoss) return
    this.bossLoadFailed = false
    this.setMode('loading')
    this.loadPendingBoss()
  }

  toMenu(): void {
    this.enemies.reset()
    this.pietro.active = false
    this.hooks.finalWall(false)
    this.audio.stopMusic()
    this.setMode('attract')
  }

  step(dt: number): void {
    if (this.mode !== 'playing' && this.mode !== 'final') return
    this.simTime += dt

    if (this.mode === 'final') {
      this.updateFinal(dt)
      this.effects.update(dt)
      return
    }

    this.secondsLeft = Math.max(0, this.secondsLeft - dt)
    if (this.secondsLeft <= 0) { this.finish(false); return }

    // Tab abre a progressão; os outros mapeamentos estão concentrados em Input e CombatSystem.
    if (this.input.consume('skillTree')) { this.openSkills(); return }
    const counterProtocol = this.skills.has('counter-protocol')
    this.player.update(dt, this.input, this.combat.enraged, undefined, this.arena.camera, counterProtocol)

    if (this.input.consume('interact')) {
      const reward = this.chests.interactNearest(this.player.position)
      if (reward) this.applyReward(reward.kind, reward.amount, reward.position)
    }
    if (this.input.consume('skill')) {
      if (!this.skills.has('gc-fury')) this.hooks.notify('Desbloqueie Fúria do Garbage Collector na árvore de habilidades.', 'warning')
      else {
        const result = this.combat.castGarbageFury(this.player.position, this.enemies.living, this.chests, this.combat.enraged)
        if (result) this.onAttack(result)
      }
    }
    if (this.input.consume('rage') && this.combat.activateRage()) this.hooks.notify('FÚRIA DO SERVIDOR ATIVADA · DANO CRÍTICO E VELOCIDADE +28%', 'rage')
    if (this.input.consume('finisher')) this.finishQte()

    this.combat.update(dt, this.input, this.player.position, this.player.root.rotation.y, this.enemies.living, this.chests,
      new Set(this.skills.unlocks()), this.combat.enraged, result => {
        if (result.countered) this.player.consumeCounter()
        this.onAttack(result)
      }, counterProtocol && this.player.counterReady)
    // A barra completa ativa a fúria automaticamente; R também permite ativação manual quando cheia.
    if (this.combat.fury >= 100 && !this.combat.enraged && this.combat.activateRage()) {
      this.hooks.notify('FÚRIA DO SERVIDOR ATIVADA AUTOMATICAMENTE!', 'rage')
    }

    this.enemies.update(dt, this.player, (amount, kind, at) => this.onEnemyHit(amount, kind, at), text => this.enemyCallout(text), this.simTime)
    this.chests.update(dt, this.simTime)
    this.effects.update(dt)
    this.rewardDefeats()
    if (this.player.lives <= 0) { this.finish(false); return }

    if (this.enemies.living.length === 0) {
      this.intermission += dt
      if (this.intermission >= 1.8) {
        this.intermission = 0
        if (this.encounterIndex + 1 >= ENCOUNTERS.length) this.startPietro()
        else this.enterEncounter(this.encounterIndex + 1)
      }
    } else this.intermission = 0
  }

  render(_alpha: number, frameSeconds: number): void {
    const dt = Math.min(0.05, Math.max(0, frameSeconds))
    this.arena.update(dt, this.player.position, this.simTime + (this.mode === 'attract' ? performance.now() / 6000 : 0),
      this.player.root.rotation.y, this.enemies.boss?.root.position)
    if (this.mode === 'attract') {
      // A câmera respira no menu, sem alterar posição, progresso ou estado dos encontros.
      const target = this.player.position
      this.arena.camera.position.x = Math.sin(performance.now() / 5000) * 0.6
      this.arena.camera.lookAt(target.x, 1.25, target.z - 3.5)
    }
    this.renderer.render(this.arena.scene, this.arena.camera)
  }

  snapshot(): HudSnapshot {
    const mode: UiMode = this.mode === 'final' ? 'final' : this.mode === 'skills' ? 'skills'
      : this.mode === 'paused' ? 'paused' : this.mode === 'ended' ? 'lost' : this.mode === 'playing' || this.mode === 'loading' ? 'playing' : 'menu'
    const current = ENCOUNTERS[this.encounterIndex]
    return {
      mode,
      health: this.player.health,
      maxHealth: this.player.maxHealth,
      lives: this.player.lives,
      timeLeft: this.mode === 'final' ? this.pietro.timeLeft : this.secondsLeft,
      fury: this.combat.fury,
      xp: this.skills.xp,
      score: this.score,
      combo: this.combat.comboTimer > 0 ? this.combat.combo : 0,
      multiplier: this.combat.combo > 0 ? 1 + (this.combat.combo - 1) * 0.12 : 1,
      charge: this.combat.chargeProgress,
      stage: this.mode === 'final' ? 'BATALHA FINAL · QUEBRA DA QUARTA PAREDE' : current?.stage ?? 'ARENA DOS DEUSES DO SERVIDOR',
      wave: this.mode === 'final' ? 'CONTROLE O CURSOR · CLIQUE NO CEIFADOR DE IA PARA ATACAR' : this.callout,
      unlocked: this.skills.unlocks(),
      boss: this.enemies.boss ? { name: this.enemies.boss.displayName, health: this.enemies.boss.health, maxHealth: this.enemies.boss.maxHealth } : undefined,
      qte: this.enemies.qteTarget ? `PRESSIONE F PARA FINALIZAR ${this.enemies.qteTarget.displayName.toUpperCase()}` : undefined,
      chestNear: this.chests.isNear(this.player.position),
      final: this.mode === 'final' ? {
        heroHealth: this.pietro.heroHealth, heroMaxHealth: this.pietro.heroMaxHealth,
        integrity: this.pietro.integrity, timeLeft: this.pietro.timeLeft, hitWindow: this.pietro.snapshot().hitWindow,
      } : undefined,
    }
  }

  private enterEncounter(index: number): void {
    this.encounterIndex = index
    const encounter = ENCOUNTERS[index]
    if (!encounter) { this.startPietro(); return }
    this.player.setCheckpoint(this.player.position)
    this.callout = encounter.title
    this.hooks.notify(encounter.title, encounter.kind === 'boss' ? 'boss-intro' : 'stage')
    if (encounter.kind === 'horde') {
      this.enemies.spawnWave(encounter.count, encounter.z)
      return
    }
    this.pendingBoss = { kind: encounter.boss, index, z: encounter.z }
    if (this.loadedBosses.has(encounter.boss)) {
      this.enemies.spawnBoss(encounter.boss, encounter.z)
      return
    }
    this.setMode('loading')
    this.hooks.segment('loading', `Carregando ${encounter.title}…`)
    this.loadPendingBoss()
  }

  private async loadPendingBoss(): Promise<void> {
    const pending = this.pendingBoss
    if (!pending) return
    try {
      const model = await this.assets.gltf(GAME_ASSETS.models[pending.kind])
      if (this.pendingBoss !== pending || this.encounterIndex !== pending.index) return
      this.modelSet[pending.kind] = model
      this.enemies.setModel(pending.kind, model)
      this.loadedBosses.add(pending.kind)
      this.bossLoadFailed = false
      this.enemies.spawnBoss(pending.kind, pending.z)
      this.callout = pending.kind === 'dodoi' ? 'DODOI, O GIGANTE · QUEBRE O BUG DE COMPILAÇÃO' : 'SILVIO SANTOS · ATENÇÃO ÀS CARTAS E AOS AVIÕEZINHOS'
      this.hooks.segment('ready', '')
      this.setMode('playing')
    } catch (error) {
      if (this.pendingBoss !== pending) return
      this.bossLoadFailed = true
      this.hooks.segment('error', `Não foi possível carregar ${pending.kind === 'dodoi' ? 'Dodoi, o Gigante' : 'Silvio Santos'}: ${String(error)}`)
      this.hooks.notify('O chefe não carregou. Use “Tentar novamente” para repetir o download.', 'warning')
      // Mantém o encontro suspenso, sem criar um modelo substituto ou incompleto.
      this.setMode('loading')
    }
  }

  private onAttack(result: AttackResult): void {
    this.player.playAttack(result.kind === 'heavy', result.chainStep)
    this.audio.play(result.kind === 'heavy' ? 'dash' : 'ui')
    const facing = new THREE.Vector3(Math.sin(this.player.root.rotation.y), 0, Math.cos(this.player.root.rotation.y))
    const at = this.player.position.clone().add(new THREE.Vector3(0, 0.9, 0)).addScaledVector(facing, 0.8)
    const color = this.combat.enraged ? '#ffcf45' : result.kind === 'heavy' ? '#ec672e' : '#e9bd6b'
    this.effects.slash(at, this.player.root.rotation.y, color, result.chainStep)
    if (result.hits > 0) {
      this.effects.burst(at, color, 18, 5.5)
      this.hooks.notify(`${result.label} · ${result.damage} DANO · ×${result.multiplier.toFixed(1)}${result.countered ? ' · CONTRA-ATAQUE CRÍTICO' : ''} · +${result.score}`, this.combat.enraged || result.countered ? 'rage' : 'hit')
    }
    for (const reward of result.rewards) this.applyReward(reward.kind, reward.amount, reward.position)
  }

  private onEnemyHit(amount: number, kind: EnemyKind, at: THREE.Vector3): void {
    const mitigated = this.skills.has('heap-shield') ? Math.max(1, Math.ceil(amount * 0.75)) : amount
    if (!this.player.takeDamage(mitigated)) return
    this.combat.addFury(Math.max(6, Math.round(mitigated * 0.85)))
    this.effects.burst(at, '#b72e30', 15, 4.2)
    this.audio.play('hurt')
    const attacker = kind === 'dodoi' ? 'PANCADA DE DODOI' : kind === 'silvio' ? 'PROJÉTIL CORROMPIDO' : 'GOLPE DE VIBECODER'
    this.hooks.notify(`${attacker} · −${mitigated} INTEGRIDADE`, 'damage')
  }

  private applyReward(kind: 'vida' | 'xp' | 'fúria', amount: number, at: THREE.Vector3): void {
    if (kind === 'vida') {
      this.player.heal(amount)
      this.hooks.notify(`BAÚ ABERTO · +${amount} VIDA`, 'reward')
      this.effects.burst(at, '#53d99b', 26, 5.4)
    } else if (kind === 'xp') {
      this.skills.earn(amount)
      this.hooks.notify(`BAÚ ABERTO · +${amount} XP`, 'reward')
      this.effects.burst(at, '#5cd8ef', 26, 5.4)
    } else {
      this.combat.addFury(amount)
      this.hooks.notify(`BAÚ ABERTO · +${amount} ORBES DE FÚRIA`, 'reward')
      this.effects.burst(at, '#ffad38', 26, 5.4)
    }
    this.audio.play('pickup')
  }

  private rewardDefeats(): void {
    for (const enemy of this.enemies.collectNewDefeats()) {
      const xp = enemy.isBoss ? 180 : 28
      this.skills.earn(xp)
      this.combat.addFury(enemy.isBoss ? 22 : 8)
      this.effects.burst(enemy.root.position.clone().add(new THREE.Vector3(0, 1, 0)), enemy.isBoss ? '#ffbd4d' : '#75dff0', enemy.isBoss ? 50 : 22, enemy.isBoss ? 8 : 5)
      this.audio.play(enemy.isBoss ? 'win' : 'pickup')
      this.hooks.notify(`${enemy.displayName.toUpperCase()} DERROTADO · +${xp} XP`, 'reward')
    }
  }

  private finishQte(): void {
    const target = this.enemies.qteFinish()
    if (!target) return
    this.player.playAttack(true)
    this.effects.burst(target.root.position.clone().add(new THREE.Vector3(0, 1, 0)), '#ffbd4d', 34, 7)
    this.audio.play('win')
    this.hooks.notify(`FINALIZAÇÃO CONTEXTUAL · ${target.displayName} DESATIVADO`, 'reward')
  }

  private enemyCallout(text: string): void {
    this.callout = text
    this.hooks.notify(text, 'enemy-line')
    this.audio.play('ui')
  }

  private startPietro(): void {
    this.pietro.start()
    this.player.position.set(0, 0, -68)
    this.player.root.rotation.y = Math.PI
    this.callout = 'PIETRO, O CRIADOR DO JOGO · A INTERFACE FOI COMPROMETIDA'
    this.hooks.finalWall(true)
    this.setMode('final')
    this.audio.play('ui')
    this.hooks.notify('A INTERFACE QUEBROU · VOCÊ CONTROLA O CURSOR. DESVIE DO HERÓI E CLIQUE NELE PARA ATACAR.', 'glitch')
  }

  private updateFinal(dt: number): void {
    const snapshot = this.pietro.update(dt, this.player, this.input, this.arena.camera,
      { width: this.renderer.canvas.clientWidth || window.innerWidth, height: this.renderer.canvas.clientHeight || window.innerHeight },
      damage => {
        this.audio.play('ui')
        this.effects.burst(this.player.position.clone().add(new THREE.Vector3(0, 1, 0)), '#f3cf66', 16, 5)
        this.hooks.notify(`ACERTO NO CEIFADOR · −${damage} HP DO CHEFE`, 'hit')
      }, escaped => {
        if (escaped) this.hooks.notify('ESQUIVA DE CURSOR PERFEITA · O HERÓI ERROU O GOLPE!', 'reward')
        else this.hooks.notify('O CEIFADOR ACERTOU O CURSOR · INTEGRIDADE −22%', 'damage')
      })
    if (!snapshot.active) this.finish(snapshot.heroHealth <= 0 && snapshot.integrity > 0)
  }

  private finish(won: boolean): void {
    if (this.resultSent) return
    this.resultSent = true
    this.hooks.finalWall(false)
    this.audio.stopMusic()
    this.audio.play(won ? 'win' : 'lose')
    this.setMode('ended')
    this.hooks.result(won, this.score)
  }

  private setMode(mode: GameMode): void {
    this.mode = mode
    this.hooks.modeChanged(mode)
  }
}
