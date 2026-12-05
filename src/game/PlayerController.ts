import * as THREE from 'three'
import type { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js'
import type { Input } from '../engine/input'
import { CONFIG } from './config'
import { ActorVisual, type AnimationState } from './ActorVisual'

function buildNullBlade(): THREE.Group {
  const weapon = new THREE.Group()
  const steel = new THREE.MeshStandardMaterial({ color: '#e8c27a', metalness: 0.82, roughness: 0.24, emissive: '#9c4b18', emissiveIntensity: 0.28 })
  const dark = new THREE.MeshStandardMaterial({ color: '#32212a', metalness: 0.72, roughness: 0.4 })
  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.72, 0.052), steel)
  blade.position.y = 0.47
  blade.castShadow = true
  weapon.add(blade)
  const point = new THREE.Mesh(new THREE.ConeGeometry(0.052, 0.18, 4), steel)
  point.position.y = 0.92
  point.castShadow = true
  weapon.add(point)
  const guard = new THREE.Mesh(new THREE.BoxGeometry(0.29, 0.07, 0.11), steel)
  guard.position.y = 0.075
  weapon.add(guard)
  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.045, 0.26, 8), dark)
  grip.position.y = -0.09
  weapon.add(grip)
  const pommel = new THREE.Mesh(new THREE.SphereGeometry(0.063, 8, 8), steel)
  pommel.position.y = -0.235
  weapon.add(pommel)
  return weapon
}

/** Converte WASD em intenção no plano do chão usando o forward real da câmera. */
export function cameraRelativeDirection(x: number, y: number, camera?: THREE.Camera): THREE.Vector3 {
  const forward = new THREE.Vector3(0, 0, -1)
  if (camera) camera.getWorldDirection(forward)
  forward.y = 0
  if (forward.lengthSq() < 1e-6) forward.set(0, 0, -1)
  forward.normalize()
  const right = new THREE.Vector3().crossVectors(forward, new THREE.Vector3(0, 1, 0)).normalize()
  return right.multiplyScalar(x).addScaledVector(forward, y)
}

/** Controller lógico do protagonista; o visual animado nunca controla a posição física do root. */
export class PlayerController {
  readonly root = new THREE.Group()
  readonly visual: ActorVisual
  readonly maxHealth = 100
  health = 100
  lives = CONFIG.run.lives
  invulnerable = 0
  dodgeTime = 0
  counterWindow = 0
  private dodgeCooldown = 0
  private dodgeVector = new THREE.Vector3(0, 0, 1)
  private readonly velocity = new THREE.Vector3()
  private verticalVelocity = 0
  private coyoteTime = 0
  private jumpBuffer = 0
  private overrideMotion?: AnimationState
  private overrideMotionTime = 0
  private motion: AnimationState = 'idle'
  private spawn = new THREE.Vector3(0, 0, 8)

  constructor(scene: THREE.Scene, model: GLTF) {
    this.visual = new ActorVisual(model, 2.35, 0)
    this.root.add(this.visual.root)
    const blade = buildNullBlade()
    blade.position.set(0, 0.02, 0)
    if (!this.visual.attachEquipment(blade, ['R_Hand', 'RightHand', 'hand_r'])) {
      // Degrada com clareza em rigs externos que não exponham o osso de mão do contrato.
      this.visual.root.add(blade)
      blade.position.set(0.42, 1.15, 0.08)
    }
    this.root.position.copy(this.spawn)
    this.root.rotation.y = Math.PI
    this.root.traverse(node => { const mesh = node as THREE.Mesh; if (mesh.isMesh) mesh.castShadow = true })
    scene.add(this.root)
  }

  get position(): THREE.Vector3 { return this.root.position }
  get isDodging(): boolean { return this.dodgeTime > 0 }
  get canBeHit(): boolean { return this.invulnerable <= 0 && !this.isDodging }
  get counterReady(): boolean { return this.counterWindow > 0 }

  /**
   * Inputs normais são WASD/analógico; em `autoTarget` o mesmo controller passa a ser pilotado
   * pelo BossAIPietro. Shift inicia roll, e o roll oferece iframe pelo intervalo definido no config.
   */
  update(dt: number, input: Input, enraged = false, autoTarget?: THREE.Vector3 | null, camera?: THREE.Camera, counterProtocol = false): void {
    const wasDodging = this.dodgeTime > 0
    this.invulnerable = Math.max(0, this.invulnerable - dt)
    this.dodgeCooldown = Math.max(0, this.dodgeCooldown - dt)
    this.dodgeTime = Math.max(0, this.dodgeTime - dt)
    if (wasDodging && this.dodgeTime <= 0) this.counterWindow = counterProtocol ? 0.95 : 0.42
    else this.counterWindow = Math.max(0, this.counterWindow - dt)
    this.overrideMotionTime = Math.max(0, this.overrideMotionTime - dt)
    if (this.overrideMotionTime <= 0) this.overrideMotion = undefined
    this.jumpBuffer = input.consume('jump') ? CONFIG.player.jumpBuffer : Math.max(0, this.jumpBuffer - dt)
    if (this.position.y <= 0.001) this.coyoteTime = CONFIG.player.coyoteTime
    else this.coyoteTime = Math.max(0, this.coyoteTime - dt)
    if (!autoTarget && this.jumpBuffer > 0 && this.coyoteTime > 0) {
      this.verticalVelocity = CONFIG.player.jumpSpeed
      this.jumpBuffer = 0
      this.coyoteTime = 0
    }

    let wish = cameraRelativeDirection(input.move.x, input.move.y, camera)
    if (autoTarget) wish.set(autoTarget.x - this.position.x, 0, autoTarget.z - this.position.z)
    const length = wish.length()
    if (length > 0.001) wish.normalize()

    if (!autoTarget && input.consume('dodge') && this.dodgeCooldown <= 0) {
      this.dodgeVector.copy(length > 0.15 ? wish : new THREE.Vector3(0, 0, 1))
      this.dodgeTime = CONFIG.player.dashTime + 0.18
      this.dodgeCooldown = 0.85
      this.motion = 'dodge'
      this.velocity.copy(this.dodgeVector).multiplyScalar(CONFIG.player.dashSpeed)
    }

    if (this.dodgeTime > 0) {
      this.position.addScaledVector(this.dodgeVector, CONFIG.player.dashSpeed * dt)
      this.turnToward(this.dodgeVector, dt)
      this.motion = 'dodge'
    } else {
      const moving = length > 0.06
      const speed = autoTarget ? CONFIG.player.sprintSpeed : (input.held('sprint') ? CONFIG.player.sprintSpeed : CONFIG.player.walkSpeed)
      const target = wish.multiplyScalar(speed * (enraged ? 1.28 : 1))
      const control = this.position.y > 0.001 ? CONFIG.player.airControl : 1
      this.velocity.x += (target.x - this.velocity.x) * (1 - Math.exp(-CONFIG.player.acceleration * control * dt / 8))
      this.velocity.z += (target.z - this.velocity.z) * (1 - Math.exp(-CONFIG.player.acceleration * control * dt / 8))
      this.position.x += this.velocity.x * dt
      this.position.z += this.velocity.z * dt
      if (moving) {
        this.turnToward(wish, dt)
        this.motion = input.held('sprint') || enraged || !!autoTarget ? 'run' : 'walk'
      } else {
        this.velocity.multiplyScalar(Math.exp(-10 * dt))
        this.motion = 'idle'
      }
    }

    // Limites invisíveis mantêm os atores na largura da arena e evitam abandonar a sequência linear.
    this.position.x = THREE.MathUtils.clamp(this.position.x, -8.3, 8.3)
    this.position.z = THREE.MathUtils.clamp(this.position.z, -79, 16)
    if (!autoTarget) {
      const gravity = input.held('jump') && this.verticalVelocity > 0 ? CONFIG.player.gravity : CONFIG.player.lowJumpGravity
      this.verticalVelocity = Math.max(CONFIG.player.maxFall, this.verticalVelocity + gravity * dt)
      this.position.y = Math.max(0, this.position.y + this.verticalVelocity * dt)
      if (this.position.y === 0) this.verticalVelocity = 0
    }
    if (this.overrideMotion) this.motion = this.overrideMotion
    this.root.position.y = this.position.y
    this.visual.update(dt, this.motion)
  }

  takeDamage(amount: number): boolean {
    if (!this.canBeHit) return false
    this.health = Math.max(0, this.health - amount)
    this.invulnerable = CONFIG.run.invulnerable
    this.overrideMotion = 'hurt'
    this.overrideMotionTime = 0.28
    this.motion = 'hurt'
    this.visual.play('hurt', true)
    if (this.health <= 0 && this.lives > 1) {
      this.lives -= 1
      this.health = this.maxHealth
      this.position.copy(this.spawn)
      this.velocity.set(0, 0, 0)
      this.verticalVelocity = 0
    } else if (this.health <= 0) {
      this.lives = 0
    }
    return true
  }

  heal(amount: number): void { this.health = Math.min(this.maxHealth, this.health + amount) }
  setCheckpoint(position: THREE.Vector3): void { this.spawn.copy(position); this.spawn.y = 0 }

  playAttack(heavy: boolean, chainStep = 0): void {
    this.motion = heavy ? 'heavy' : 'attack'
    this.overrideMotion = this.motion
    this.overrideMotionTime = heavy ? 0.56 : 0.36
    const lightRates = [1, 1.13, 0.88, 1.28]
    this.visual.play(this.motion, true, heavy ? 0.82 : lightRates[chainStep % lightRates.length])
  }

  consumeCounter(): void { this.counterWindow = 0 }

  /** Rotaciona o root lógico: corpo, esqueleto e espada passam a apontar juntos para o movimento. */
  private turnToward(direction: THREE.Vector3, dt: number): void {
    if (direction.lengthSq() < 1e-6) return
    const targetYaw = Math.atan2(direction.x, direction.z)
    const delta = Math.atan2(Math.sin(targetYaw - this.root.rotation.y), Math.cos(targetYaw - this.root.rotation.y))
    this.root.rotation.y += delta * (1 - Math.exp(-CONFIG.player.turnSpeed * dt))
  }

  reset(): void {
    this.health = this.maxHealth
    this.lives = CONFIG.run.lives
    this.invulnerable = 0
    this.dodgeTime = 0
    this.dodgeCooldown = 0
    this.counterWindow = 0
    this.verticalVelocity = 0
    this.jumpBuffer = 0
    this.coyoteTime = 0
    this.overrideMotion = undefined
    this.overrideMotionTime = 0
    this.velocity.set(0, 0, 0)
    this.position.copy(this.spawn)
    this.root.rotation.y = Math.PI
    this.motion = 'idle'
    this.visual.play('idle', true)
  }

  removeFrom(scene: THREE.Scene): void { scene.remove(this.root) }
}
