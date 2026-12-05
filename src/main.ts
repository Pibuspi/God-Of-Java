import './styles/main.css'
import { Audio as AudioMixer } from './engine/audio'
import { Assets } from './engine/assets'
import { Input } from './engine/input'
import { GameLoop } from './engine/loop'
import { SAVE_KEY, SaveStore } from './engine/save'
import { Renderer, suggestQuality } from './engine/renderer'
import { Game } from './game/game'
import { GAME_ASSETS } from './game/assets'
import { tuning } from './game/tuning'
import { TouchControls } from './ui/touch'
import { UIManager } from './ui/UIManager'

async function boot(): Promise<void> {
  document.documentElement.lang = 'pt-BR'
  const canvas = document.querySelector<HTMLCanvasElement>('#game')!
  const uiRoot = document.querySelector<HTMLElement>('#ui')!
  const firstRun = safeGet(SAVE_KEY) === null
  const save = new SaveStore()
  if (firstRun) save.update({ quality: suggestQuality() })

  const input = new Input(canvas)
  const audio = new AudioMixer()
  const assets = new Assets()
  const renderer = new Renderer(canvas, save.data.quality)
  let game: Game | undefined
  let loop: GameLoop | undefined
  let booting = false

  const ui = new UIManager(uiRoot, {
    play: () => { audio.unlock(); game?.start(); loop?.resetAccumulator() },
    pause: () => game?.pause(),
    options: () => game?.pause(),
    resume: () => { game?.resume(); loop?.resetAccumulator() },
    restart: () => { audio.unlock(); game?.start(); loop?.resetAccumulator() },
    quit: () => game?.toMenu(),
    openSkills: () => game?.openSkills(),
    closeSkills: () => game?.closeSkills(),
    buySkill: id => game?.buySkill(id),
    applyAudio: (music, sfx) => {
      save.update({ musicVolume: music, sfxVolume: sfx })
      audio.setVolumes(music, sfx, save.data.muted)
    },
    retryLoad: () => {
      if (game?.currentMode === 'loading') game.retryBossLoad()
      else void loadBaseModels()
    },
  })
  audio.setVolumes(save.data.musicVolume, save.data.sfxVolume, save.data.muted)
  ui.setAudioValues(save.data.musicVolume, save.data.sfxVolume)

  const onMode = (mode: string) => {
    switch (mode) {
      case 'attract': ui.showMenu(); break
      case 'playing': ui.showPlaying(); break
      case 'paused': ui.showPause(); break
      case 'skills': ui.showSkills(); break
      case 'final': ui.showFinal(); break
      // Segmento "loading" conserva o HUD atual, mas pausa a simulação até o modelo estar pronto.
      case 'loading': break
    }
  }

  const loadBaseModels = async () => {
    if (booting || game) return
    booting = true
    let unlisten: () => void = () => {}
    try {
      ui.setLoading(0.02, 'Carregando o Ceifador de IA e a primeira horda…')
      unlisten = assets.onProgress(progress => ui.setLoading(0.03 + progress * 0.94, `Preparando combatentes… ${Math.round(progress * 100)}%`))
      const [reaper, vibecoder] = await Promise.all([
        assets.gltf(GAME_ASSETS.models.reaper),
        assets.gltf(GAME_ASSETS.models.vibecoder),
      ])
      unlisten()
      game = new Game(renderer, input, audio, assets, { reaper, vibecoder }, {
        notify: (text, style) => ui.notify(text, style),
        modeChanged: onMode,
        finalWall: active => { if (!active) ui.clearFinalGlitch() },
        result: (won, score) => window.setTimeout(() => ui.showResults(won, score), 450),
        segment: (state, message) => {
          if (state === 'loading') { ui.showSegmentRetry(false); ui.notify(message, 'stage') }
          else if (state === 'ready') ui.showSegmentRetry(false)
          else { ui.showSegmentRetry(true); ui.notify(message, 'warning') }
        },
      })
      loop = new GameLoop({
        beforeFrame: frameSeconds => {
          input.update(frameSeconds)
          if (!input.consume('pause') || !game) return
          if (game.currentMode === 'playing' || game.currentMode === 'final') game.pause()
          else if (game.currentMode === 'paused') game.resume()
          else if (game.currentMode === 'skills') game.closeSkills()
        },
        step: dt => {
          game?.step(dt)
          // Keep press edges until at least one fixed simulation step has consumed them.
          input.endFrame()
        },
        render: (alpha, frameSeconds) => {
          if (!game) return
          loop!.paused = game.paused
          game.render(alpha, frameSeconds)
          ui.update(game.snapshot())
        },
      })
      ui.setReady()
      loop.start()
      const g = game
      // First frame presents an interactive title before optional boss-model transfers begin.
      requestAnimationFrame(() => { void g.preloadBossModels() })
      new TouchControls(uiRoot, input, () => game?.currentMode === 'playing' || game?.currentMode === 'final')
      document.addEventListener('visibilitychange', () => { if (document.hidden) game?.pause() })
      window.addEventListener('game:pause', () => game?.pause())
      window.addEventListener('pagehide', () => {
        loop?.stop()
        input.dispose()
        audio.stopMusic()
        void audio.ctx.close()
        renderer.gl.dispose()
      }, { once: true })
      ;(window as unknown as { __game: unknown }).__game = { game: g, ui, input, save }
      if (import.meta.env.DEV) {
        void import('../scripts/manus-tuning/adapter.js')
          .then(({ registerGameTuning }) => registerGameTuning(tuning))
          .catch(error => console.warn('A bridge de Preview Tweak não foi registrada.', error))
      }
    } catch (error) {
      unlisten()
      console.error(error)
      ui.loadError(error instanceof Error ? error.message : String(error))
    } finally {
      booting = false
    }
  }

  void document.fonts.ready
  await loadBaseModels()
}

function safeGet(key: string): string | null {
  try { return localStorage.getItem(key) } catch { return null }
}

boot().catch(error => {
  console.error(error)
  const root = document.getElementById('ui')
  if (root) root.innerHTML = `<div class="fatal">Falha ao iniciar: ${String((error as Error)?.message ?? error).replace(/[<>&]/g, '')}</div>`
})
