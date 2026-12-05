import * as THREE from 'three'
import type { Input } from '../engine/input'
import type { PlayerController } from './PlayerController'

export type PietroSnapshot = { active: boolean; heroHealth: number; heroMaxHealth: number; integrity: number; timeLeft: number; hitWindow: boolean }

/**
 * Fase de quebra da quarta parede: PlayerController continua sendo o Ceifador, mas recebe apenas
 * um alvo de navegação calculado pela IA; ataques vêm do cursor físico, não das teclas do herói.
 */
export class BossAIPietro {
  active = false
  heroHealth = 150
  readonly heroMaxHealth = 150
  integrity = 100
  timeLeft = 34
  private elapsed = 0
  private nextStrike = 1.4
  private weakWindow = 0
  private lastHit = 0

  start(): void {
    this.active = true
    this.heroHealth = this.heroMaxHealth
    this.integrity = 100
    this.timeLeft = 34
    this.elapsed = 0
    this.nextStrike = 1.2
    this.weakWindow = 0
  }

  update(dt: number, hero: PlayerController, input: Input, camera: THREE.Camera, viewport: { width: number; height: number },
    onHit: (damage: number) => void, onStrike: (escaped: boolean) => void): PietroSnapshot {
    if (!this.active) return this.snapshot()
    this.elapsed += dt
    this.timeLeft = Math.max(0, this.timeLeft - dt)
    this.nextStrike -= dt
    this.weakWindow = Math.max(0, this.weakWindow - dt)

    // A IA percorre uma rota curta e irregular; o jogador não pode mais dirigir o herói com WASD.
    const target = new THREE.Vector3(Math.sin(this.elapsed * 1.65) * 5.5, 0, -55 + Math.sin(this.elapsed * 0.82) * 3.2)
    hero.update(dt, input, false, target)
    if (this.nextStrike <= 0) {
      this.nextStrike = 2.1 + (Math.sin(this.elapsed * 2) + 1) * 0.38
      this.weakWindow = 0.92
      const screen = hero.position.clone().add(new THREE.Vector3(0, 1.25, 0)).project(camera)
      const cx = (screen.x + 1) * 0.5 * viewport.width
      const cy = (1 - screen.y) * 0.5 * viewport.height
      const nearCursor = Math.hypot(input.cursor.clientX - cx, input.cursor.clientY - cy) < 145
      if (nearCursor) {
        this.integrity = Math.max(0, this.integrity - 22)
        onStrike(false)
      } else onStrike(true)
    }

    const clicked = input.consumeReleased('lightAttack') || input.consumeReleased('heavyAttack')
    if (clicked) {
      const screen = hero.position.clone().add(new THREE.Vector3(0, 1.25, 0)).project(camera)
      const cx = (screen.x + 1) * 0.5 * viewport.width
      const cy = (1 - screen.y) * 0.5 * viewport.height
      const aimDistance = Math.hypot(input.cursor.clientX - cx, input.cursor.clientY - cy)
      if (aimDistance < 138) {
        const bonus = this.weakWindow > 0 ? 34 : 19
        this.heroHealth = Math.max(0, this.heroHealth - bonus)
        this.weakWindow = 0
        this.lastHit = bonus
        onHit(bonus)
      }
    }

    if (this.heroHealth <= 0 || this.integrity <= 0 || this.timeLeft <= 0) this.active = false
    return this.snapshot()
  }

  lastDamage(): number { return this.lastHit }
  snapshot(): PietroSnapshot { return { active: this.active, heroHealth: this.heroHealth, heroMaxHealth: this.heroMaxHealth, integrity: this.integrity, timeLeft: this.timeLeft, hitWindow: this.weakWindow > 0 } }
}
