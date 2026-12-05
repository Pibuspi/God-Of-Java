import type { Action, Input } from '../engine/input'

/** Controles de tela: analógico à esquerda e botões de combate à direita em telas touch. */
export class TouchControls {
  private stickId: number | null = null
  private readonly stick: HTMLElement
  private readonly knob: HTMLElement
  private origin = { x: 0, y: 0 }

  constructor(root: HTMLElement, private readonly input: Input, private readonly active: () => boolean) {
    const layer = root.querySelector<HTMLElement>('.touch')!
    this.stick = layer.querySelector('.touch-stick')!
    this.knob = this.stick.querySelector('i')!
    const radius = 56
    const enable = () => {
      document.body.classList.add('has-touch')
      if (this.active()) layer.classList.remove('hidden')
    }
    if (matchMedia('(pointer: coarse)').matches) enable()
    window.addEventListener('touchstart', enable, { once: true, passive: true })
    window.addEventListener('pointerdown', event => {
      if (event.pointerType === 'touch') this.input.method = 'touch'
    }, { capture: true })

    const canvas = document.querySelector<HTMLCanvasElement>('#game')!
    canvas.addEventListener('pointerdown', event => {
      if (event.pointerType !== 'touch' || !this.active()) return
      if (event.clientX < window.innerWidth * 0.45 && this.stickId === null) {
        this.stickId = event.pointerId
        this.origin = { x: event.clientX, y: event.clientY }
        this.stick.style.left = `${event.clientX}px`
        this.stick.style.top = `${event.clientY}px`
        this.stick.classList.add('is-active')
      }
    })
    window.addEventListener('pointermove', event => {
      if (event.pointerId !== this.stickId) return
      let dx = event.clientX - this.origin.x
      let dy = event.clientY - this.origin.y
      const length = Math.hypot(dx, dy)
      if (length > radius) { dx = dx / length * radius; dy = dy / length * radius }
      this.knob.style.transform = `translate(${dx}px, ${dy}px)`
      this.input.setTouchMove(dx / radius, -dy / radius)
    })
    const end = (event: PointerEvent) => {
      if (event.pointerId !== this.stickId) return
      this.stickId = null
      this.knob.style.transform = ''
      this.stick.classList.remove('is-active')
      this.input.setTouchMove(0, 0)
    }
    window.addEventListener('pointerup', end)
    window.addEventListener('pointercancel', end)

    for (const button of layer.querySelectorAll<HTMLElement>('[data-touch]')) {
      const action = button.dataset.touch as Action
      button.addEventListener('pointerdown', event => {
        event.preventDefault()
        button.setPointerCapture(event.pointerId)
        button.classList.add('is-down')
        this.input.setTouchButton(action, true)
      })
      const release = () => {
        button.classList.remove('is-down')
        this.input.setTouchButton(action, false)
      }
      button.addEventListener('pointerup', release)
      button.addEventListener('pointercancel', release)
      button.addEventListener('lostpointercapture', release)
    }
  }
}
