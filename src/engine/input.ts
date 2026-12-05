/**
 * Entrada unificada: teclado, mouse, gamepad e toque alimentam ações nomeadas do gameplay.
 * Clique esquerdo rápido = ataque leve; segurá-lo por tempo suficiente = pesado. Botão direito/K
 * segura o pesado diretamente. O cursor nunca é capturado, pois é parte da mecânica do chefe final.
 */
export type Action = 'jump' | 'sprint' | 'dash' | 'pause' | 'confirm' | 'back' | 'interact' |
  'lightAttack' | 'heavyAttack' | 'dodge' | 'finisher' | 'skill' | 'rage' | 'skillTree'
export type InputMethod = 'keyboard' | 'gamepad' | 'touch'

const KEY_BINDINGS: Record<Action, string[]> = {
  jump: ['Space'], sprint: ['ControlLeft', 'ControlRight'], dash: ['KeyX'], pause: ['Escape', 'KeyP'],
  confirm: ['Enter', 'NumpadEnter'], back: [], interact: ['KeyE'],
  lightAttack: ['KeyJ'], heavyAttack: ['KeyK'], dodge: ['ShiftLeft', 'ShiftRight'],
  finisher: ['KeyF'], skill: ['KeyQ'], rage: ['KeyR'], skillTree: ['Tab'],
}
const MOVE_KEYS = { up: ['KeyW', 'ArrowUp'], down: ['KeyS', 'ArrowDown'], left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'] }
const PAD_BINDINGS: Record<Action, number[]> = {
  jump: [0], sprint: [4], dash: [5, 2], pause: [9], confirm: [0], back: [1], interact: [3],
  lightAttack: [2], heavyAttack: [7], dodge: [5], finisher: [1], skill: [10], rage: [6], skillTree: [8],
}
const ATTACK_ACTIONS: Action[] = ['lightAttack', 'heavyAttack']

export class Input {
  /** Movimento em [-1, 1]: x = strafe; y = avanço (W é positivo). */
  readonly move = { x: 0, y: 0 }
  readonly look = { x: 0, y: 0 }
  /** Coordenadas reais do cursor para a fase de mira; valores normalizados independentes. */
  readonly cursor = { x: 0.5, y: 0.5, clientX: 0, clientY: 0 }
  method: InputMethod = 'keyboard'
  sensitivity = 1
  invertY = false

  private keys = new Set<string>()
  private held_ = new Set<Action>()
  private previousHeld = new Set<Action>()
  private pressed_ = new Set<Action>()
  private released_ = new Set<Action>()
  private mouseButtons = new Set<Action>()
  private touchMove = { x: 0, y: 0 }
  private touchButtons = new Set<Action>()
  private padPrev: boolean[] = []
  private padIndex = -1
  private padId = ''
  private listeners: Array<() => void> = []

  constructor(private readonly canvas: HTMLCanvasElement) {
    const listen = (target: EventTarget, type: string, fn: EventListener, options?: AddEventListenerOptions) => {
      target.addEventListener(type, fn, options)
      this.listeners.push(() => target.removeEventListener(type, fn, options))
    }

    listen(window, 'keydown', event => {
      const e = event as KeyboardEvent
      if (e.repeat) return
      this.keys.add(e.code)
      this.method = 'keyboard'
      for (const [action, codes] of Object.entries(KEY_BINDINGS) as [Action, string[]][]) if (codes.includes(e.code)) this.pressed_.add(action)
      const typing = (e.target as HTMLElement | null)?.matches?.('input, textarea, select')
      if (!typing && (e.code === 'Space' || e.code.startsWith('Arrow'))) e.preventDefault()
    })
    listen(window, 'keyup', event => {
      const e = event as KeyboardEvent
      this.keys.delete(e.code)
      for (const action of ATTACK_ACTIONS) if (KEY_BINDINGS[action].includes(e.code)) this.released_.add(action)
    })
    listen(window, 'blur', () => {
      this.keys.clear()
      this.mouseButtons.clear()
      this.touchButtons.clear()
      this.previousHeld.clear()
    })
    listen(window, 'mousemove', event => {
      const e = event as MouseEvent
      this.cursor.clientX = e.clientX
      this.cursor.clientY = e.clientY
      this.cursor.x = window.innerWidth ? e.clientX / window.innerWidth : 0.5
      this.cursor.y = window.innerHeight ? e.clientY / window.innerHeight : 0.5
      if (document.pointerLockElement === this.canvas) {
        this.look.x += e.movementX * 0.0022
        this.look.y += e.movementY * 0.0022
      }
    })
    listen(window, 'pointermove', event => {
      const e = event as PointerEvent
      if (e.pointerType !== 'touch') return
      this.method = 'touch'
      this.cursor.clientX = e.clientX
      this.cursor.clientY = e.clientY
      this.cursor.x = window.innerWidth ? e.clientX / window.innerWidth : 0.5
      this.cursor.y = window.innerHeight ? e.clientY / window.innerHeight : 0.5
    })
    listen(window, 'pointerdown', event => {
      const e = event as PointerEvent
      if (e.pointerType !== 'touch' || e.target !== this.canvas) return
      this.method = 'touch'
      this.cursor.clientX = e.clientX
      this.cursor.clientY = e.clientY
      if (!this.touchButtons.has('lightAttack')) this.pressed_.add('lightAttack')
      this.touchButtons.add('lightAttack')
    })
    listen(window, 'pointerup', event => {
      const e = event as PointerEvent
      if (e.pointerType !== 'touch' || !this.touchButtons.has('lightAttack')) return
      this.touchButtons.delete('lightAttack')
      this.released_.add('lightAttack')
    })
    listen(window, 'mousedown', event => {
      const e = event as MouseEvent
      if (e.target !== this.canvas) return
      const action = e.button === 0 ? 'lightAttack' : e.button === 2 ? 'heavyAttack' : undefined
      if (!action) return
      e.preventDefault()
      this.method = 'keyboard'
      this.mouseButtons.add(action)
      this.pressed_.add(action)
    })
    listen(window, 'mouseup', event => {
      const e = event as MouseEvent
      const action = e.button === 0 ? 'lightAttack' : e.button === 2 ? 'heavyAttack' : undefined
      if (!action) return
      if (!this.mouseButtons.has(action)) return
      this.mouseButtons.delete(action)
      this.released_.add(action)
    })
    if (typeof this.canvas.addEventListener === 'function') {
      listen(this.canvas, 'contextmenu', event => event.preventDefault())
    }
    listen(window, 'gamepaddisconnected', event => {
      const e = event as GamepadEvent
      if (e.gamepad.index === this.padIndex) this.resetPad()
    })
  }

  /** Captura opcional mantida por compatibilidade com o starter; God of Java não a usa no combate. */
  lockPointer(): void {
    if (this.method !== 'touch' && document.pointerLockElement !== this.canvas) {
      this.canvas.requestPointerLock?.()?.catch?.(() => undefined)
    }
  }
  unlockPointer(): void { if (document.pointerLockElement) document.exitPointerLock() }

  setTouchMove(x: number, y: number): void { this.method = 'touch'; this.touchMove.x = x; this.touchMove.y = y }
  addTouchLook(dx: number, dy: number): void { this.method = 'touch'; this.look.x += dx * 0.006; this.look.y += dy * 0.006 }
  setTouchButton(action: Action, down: boolean): void {
    this.method = 'touch'
    if (down && !this.touchButtons.has(action)) this.pressed_.add(action)
    if (down) this.touchButtons.add(action)
    else {
      const wasHeld = this.touchButtons.delete(action)
      if (wasHeld && ATTACK_ACTIONS.includes(action)) this.released_.add(action)
    }
  }

  update(frameSeconds = 1 / 60): void {
    const down = (codes: string[]) => codes.some(code => this.keys.has(code))
    let x = (down(MOVE_KEYS.right) ? 1 : 0) - (down(MOVE_KEYS.left) ? 1 : 0)
    let y = (down(MOVE_KEYS.up) ? 1 : 0) - (down(MOVE_KEYS.down) ? 1 : 0)
    this.held_.clear()
    for (const [action, codes] of Object.entries(KEY_BINDINGS) as [Action, string[]][]) if (down(codes)) this.held_.add(action)
    for (const action of this.mouseButtons) this.held_.add(action)
    for (const action of this.touchButtons) this.held_.add(action)
    if (this.touchMove.x !== 0 || this.touchMove.y !== 0) { x = this.touchMove.x; y = this.touchMove.y }

    const pad = navigator.getGamepads?.().find(p => p && p.connected)
    if (pad) {
      if (pad.index !== this.padIndex || pad.id !== this.padId) this.padPrev = []
      this.padIndex = pad.index
      this.padId = pad.id
      const dead = (v: number) => Math.abs(v) < 0.18 ? 0 : v
      const lx = dead(pad.axes[0] ?? 0)
      const ly = dead(pad.axes[1] ?? 0)
      const rx = dead(pad.axes[2] ?? 0)
      const ry = dead(pad.axes[3] ?? 0)
      if (lx || ly || pad.buttons.some(button => button.pressed)) this.method = 'gamepad'
      const dx = (pad.buttons[15]?.pressed ? 1 : 0) - (pad.buttons[14]?.pressed ? 1 : 0)
      const dy = (pad.buttons[12]?.pressed ? 1 : 0) - (pad.buttons[13]?.pressed ? 1 : 0)
      if (lx || ly || dx || dy) { x = dx || lx; y = dy || -ly }
      this.look.x += rx * 2.7 * frameSeconds
      this.look.y += ry * 2.7 * frameSeconds
      for (const [action, buttons] of Object.entries(PAD_BINDINGS) as [Action, number[]][]) {
        if (buttons.some(index => pad.buttons[index]?.pressed)) this.held_.add(action)
        if (buttons.some(index => pad.buttons[index]?.pressed && !this.padPrev[index])) this.pressed_.add(action)
        if (ATTACK_ACTIONS.includes(action) && buttons.some(index => !pad.buttons[index]?.pressed && this.padPrev[index])) this.released_.add(action)
      }
      this.padPrev = pad.buttons.map(button => button.pressed)
    } else this.resetPad()

    for (const action of ATTACK_ACTIONS) if (this.previousHeld.has(action) && !this.held_.has(action)) this.released_.add(action)
    this.previousHeld = new Set(this.held_)
    const length = Math.hypot(x, y)
    this.move.x = length > 1 ? x / length : x
    this.move.y = length > 1 ? y / length : y
  }

  held(action: Action): boolean { return this.held_.has(action) }
  pressed(action: Action): boolean { return this.pressed_.has(action) }
  consume(action: Action): boolean { return this.pressed_.delete(action) }
  consumeReleased(action: Action): boolean { return this.released_.delete(action) }
  takeLook(): { x: number; y: number } {
    const out = { x: this.look.x * this.sensitivity, y: this.look.y * this.sensitivity * (this.invertY ? -1 : 1) }
    this.look.x = 0; this.look.y = 0
    return out
  }
  endFrame(): void { this.pressed_.clear() }
  clearEdges(): void { this.pressed_.clear(); this.released_.clear() }
  dispose(): void { for (const off of this.listeners) off(); this.listeners = [] }
  private resetPad(): void { this.padPrev = []; this.padIndex = -1; this.padId = '' }
}
