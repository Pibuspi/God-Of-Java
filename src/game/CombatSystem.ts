import * as THREE from 'three'
import type { Input } from '../engine/input'
import { CONFIG } from './config'
import type { ChestReward, ChestSystem } from './ChestSystem'
import type { SkillId } from './SkillTree'

export type AttackKind = 'light' | 'heavy'
export interface CombatTarget {
  root: THREE.Group
  health: number
  maxHealth: number
  alive: boolean
  isBoss: boolean
  kind: 'vibecoder' | 'dodoi' | 'silvio'
  qteReady?: boolean
  takeDamage(amount: number, impulse?: THREE.Vector3): void
  finish?: () => void
}
export type AttackResult = {
  kind: AttackKind
  label: string
  chainStep: number
  countered: boolean
  damage: number
  combo: number
  multiplier: number
  hits: number
  score: number
  rewards: ChestReward[]
}

type LightMove = { label: string; power: number; range: number; arc: number; offset: number; push: number }
const LIGHT_CHAIN: readonly LightMove[] = [
  { label: 'CORTE TIPADO', power: 1, range: 3.2, arc: 0.14, offset: 0, push: 0.75 },
  { label: 'RETORNO ENCADEADO', power: 1.12, range: 3.45, arc: -0.12, offset: 0.2, push: 1.05 },
  { label: 'ESTOCADA RECURSIVA', power: 1.38, range: 4.15, arc: 0.48, offset: -0.08, push: 1.55 },
  { label: 'COMMIT DE RUPTURA', power: 1.62, range: 3.8, arc: -0.45, offset: 0, push: 2.15 },
]

/** Resolve ataques, sequências, recursos e pontuação sem acoplar colisão ou dano à interface. */
export class CombatSystem {
  combo = 0
  comboTimer = 0
  score = 0
  fury = 0
  rageTime = 0
  private charge?: 'lightAttack' | 'heavyAttack'
  private chargeSeconds = 0
  private attackCooldown = 0

  update(dt: number, input: Input, player: THREE.Vector3, yaw: number, targets: CombatTarget[], chests: ChestSystem,
    skills: ReadonlySet<SkillId>, enraged: boolean, onAttack: (result: AttackResult) => void, counterReady = false): void {
    this.comboTimer = Math.max(0, this.comboTimer - dt)
    if (this.comboTimer === 0) this.combo = 0
    this.rageTime = Math.max(0, this.rageTime - dt)
    this.attackCooldown = Math.max(0, this.attackCooldown - dt)

    if (!this.charge) {
      const lightPressed = input.consume('lightAttack')
      const heavyPressed = input.consume('heavyAttack')
      if (this.attackCooldown > 0) return
      if (heavyPressed) { this.charge = 'heavyAttack'; this.chargeSeconds = 0 }
      else if (lightPressed) { this.charge = 'lightAttack'; this.chargeSeconds = 0 }
    }
    if (!this.charge) return

    const action = this.charge
    if (input.held(action)) this.chargeSeconds = Math.min(1.8, this.chargeSeconds + dt)
    if (!input.consumeReleased(action)) return

    // Clique esquerdo breve = leve; segurá-lo por 0,42 s carrega pesado; direito/K é pesado direto.
    const kind: AttackKind = action === 'heavyAttack' || this.chargeSeconds >= 0.42 ? 'heavy' : 'light'
    const result = this.attack(kind, this.chargeSeconds, player, yaw, targets, chests, skills, enraged, counterReady)
    this.attackCooldown = (kind === 'heavy' ? 0.48 : 0.23) * (skills.has('jit-overclock') ? 0.84 : 1)
    this.charge = undefined
    this.chargeSeconds = 0
    onAttack(result)
  }

  attack(kind: AttackKind, chargeSeconds: number, position: THREE.Vector3, yaw: number, targets: CombatTarget[],
    chests: ChestSystem, skills: ReadonlySet<SkillId>, enraged: boolean, counterReady = false): AttackResult {
    const maxCombo = skills.has('chain-extension') ? 7 : CONFIG.score.comboMax
    this.combo = this.comboTimer > 0 ? Math.min(maxCombo, this.combo + 1) : 1
    this.comboTimer = CONFIG.score.comboWindow
    const multiplier = 1 + (this.combo - 1) * 0.12
    const chainStep = kind === 'light' ? (this.combo - 1) % LIGHT_CHAIN.length : 4
    const move = kind === 'light' ? LIGHT_CHAIN[chainStep] : undefined
    const label = move?.label ?? (chargeSeconds >= 0.9 ? 'SLAM DE HEAP' : 'NULL STRIKE')
    const chargeBonus = kind === 'heavy' ? 1 + Math.min(0.48, chargeSeconds * 0.22) : 1
    const furyBonus = enraged ? 1.8 : 1
    const skillBonus = (kind === 'heavy' && skills.has('null-pointer') ? 1.55 : 1) * (skills.has('jit-overclock') ? 1.12 : 1)
    const counterBonus = counterReady && skills.has('counter-protocol') ? 1.65 : 1
    const base = kind === 'heavy' ? 31 : 14
    const power = move?.power ?? 1
    const damage = Math.round(base * power * chargeBonus * multiplier * furyBonus * skillBonus * counterBonus)
    const forward = new THREE.Vector3(Math.sin(yaw + (move?.offset ?? 0)), 0, Math.cos(yaw + (move?.offset ?? 0)))
    const range = move?.range ?? 4.45
    const arc = move?.arc ?? -0.24
    const knockback = move?.push ?? (kind === 'heavy' ? 2.25 : 1.1)
    let hits = 0
    let earnedScore = 0
    const rewards: ChestReward[] = []

    for (const target of targets) {
      if (!target.alive) continue
      const delta = target.root.position.clone().sub(position).setY(0)
      const distance = delta.length()
      if (distance > range || distance < 0.01) continue
      if (forward.dot(delta.normalize()) <= arc) continue
      const before = target.health
      const impact = target.root.position.clone().sub(position).setY(0).normalize().multiplyScalar(knockback * (target.isBoss ? 0.42 : 1))
      if (kind === 'heavy' && skills.has('null-pointer') && target.qteReady) target.finish?.()
      else target.takeDamage(damage, impact)
      if (target.health < before || !target.alive) {
        hits += 1
        earnedScore += (kind === 'heavy' ? 20 : 10 + chainStep * 3) * this.combo
      }
    }

    const chestReward = chests.damageNearest(position, kind === 'heavy' ? 2 : chainStep === 3 ? 2 : 1)
    if (chestReward) rewards.push(chestReward)
    if (hits > 0) this.fury = Math.min(100, this.fury + hits * (kind === 'heavy' ? 11 : 7 + chainStep))
    if (rewards.length) this.fury = Math.min(100, this.fury + 8)
    this.score += earnedScore
    return { kind, label, chainStep, countered: counterBonus > 1, damage, combo: this.combo, multiplier, hits, score: earnedScore, rewards }
  }

  castGarbageFury(position: THREE.Vector3, targets: CombatTarget[], chests: ChestSystem, enraged: boolean): AttackResult | null {
    if (this.fury < 35) return null
    this.fury -= 35
    this.combo = Math.min(CONFIG.score.comboMax, this.combo + 1)
    this.comboTimer = CONFIG.score.comboWindow
    const damage = 48 * (enraged ? 1.8 : 1)
    let hits = 0
    for (const target of targets) {
      if (!target.alive || target.root.position.distanceTo(position) > 6.2) continue
      const impulse = target.root.position.clone().sub(position).setY(0).normalize().multiplyScalar(target.isBoss ? 0.5 : 1.8)
      target.takeDamage(damage, impulse)
      hits += 1
    }
    const reward = chests.damageNearest(position, 3)
    const rewards = reward ? [reward] : []
    const score = hits * 30
    this.score += score
    this.fury = Math.min(100, this.fury + hits * 4)
    return { kind: 'heavy', label: 'FÚRIA DO GARBAGE COLLECTOR', chainStep: 5, countered: false, damage, combo: this.combo, multiplier: 1.5, hits, score, rewards }
  }

  addFury(amount: number): void { this.fury = Math.min(100, this.fury + amount) }
  activateRage(): boolean {
    if (this.fury < 100 || this.rageTime > 0) return false
    this.fury = 0
    this.rageTime = 8
    return true
  }
  get enraged(): boolean { return this.rageTime > 0 }
  get chargeProgress(): number { return Math.min(1, this.chargeSeconds / 0.9) }
  reset(): void { this.combo = 0; this.comboTimer = 0; this.score = 0; this.fury = 0; this.rageTime = 0; this.charge = undefined; this.chargeSeconds = 0; this.attackCooldown = 0 }
}
