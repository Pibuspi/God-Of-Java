import * as THREE from 'three'
import type { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { ActorVisual, type AnimationState } from './ActorVisual'
import type { CombatTarget } from './CombatSystem'
import type { PlayerController } from './PlayerController'

export type EnemyKind = 'vibecoder' | 'dodoi' | 'silvio'
export type EnemyModelSet = Record<EnemyKind, GLTF>
export type VibeRole = 'aggressor' | 'tactician' | 'bulwark'
type ProjectileKind = 'paper-plane' | 'card' | 'prompt'

const SPECS: Record<EnemyKind, { name: string; hp: number; speed: number; boss: boolean; height: number }> = {
  vibecoder: { name: 'VibeCoder Genérico', hp: 42, speed: 2.5, boss: false, height: 1.82 },
  dodoi: { name: 'Dodoi, o Gigante', hp: 430, speed: 1.3, boss: true, height: 3.8 },
  silvio: { name: 'Silvio Santos', hp: 365, speed: 3.25, boss: true, height: 2.25 },
}
const ROLE_NAME: Record<VibeRole, string> = {
  aggressor: 'VibeCoder · ENXAME', tactician: 'VibeCoder · PROMPT', bulwark: 'VibeCoder · BUILD QUEBRADA',
}

export class Enemy implements CombatTarget {
  readonly root = new THREE.Group()
  readonly visual: ActorVisual
  readonly maxHealth: number
  readonly isBoss: boolean
  readonly kind: EnemyKind
  readonly role: VibeRole
  readonly displayName: string
  health: number
  alive = true
  qteReady = false
  qteTime = 0
  rewarded = false
  state: AnimationState = 'idle'
  private attackTimer = 0.65
  private windup = 0
  private stagger = 0
  private aoe?: THREE.Mesh
  private deathTimer = 0
  private phaseTwo = false

  constructor(scene: THREE.Scene, kind: EnemyKind, model: GLTF, position: THREE.Vector3, role: VibeRole = 'aggressor') {
    this.kind = kind
    this.role = role
    const spec = SPECS[kind]
    this.displayName = kind === 'vibecoder' ? ROLE_NAME[role] : spec.name
    const roleHealth = role === 'bulwark' ? 76 : role === 'tactician' ? 38 : 42
    this.maxHealth = this.health = kind === 'vibecoder' ? roleHealth : spec.hp
    this.isBoss = spec.boss
    this.visual = new ActorVisual(model, spec.height, 0)
    this.root.add(this.visual.root)
    this.root.position.copy(position)
    scene.add(this.root)
    if (kind === 'dodoi') {
      this.aoe = new THREE.Mesh(new THREE.RingGeometry(0.5, 4.3, 56), new THREE.MeshBasicMaterial({ color: '#df5346', transparent: true, opacity: 0.52, side: THREE.DoubleSide }))
      this.aoe.rotation.x = -Math.PI / 2
      this.aoe.position.y = 0.09
      this.aoe.visible = false
      scene.add(this.aoe)
    }
  }

  takeDamage(amount: number, impulse?: THREE.Vector3): void {
    if (!this.alive || this.state === 'defeat') return
    this.health = Math.max(0, this.health - amount)
    if (impulse) {
      // Minions recuam de verdade; a massa dos chefes impede que golpes leves os desloquem.
      const resistance = this.isBoss ? 0.16 : this.role === 'bulwark' ? 0.3 : 0.56
      this.root.position.addScaledVector(impulse, resistance)
      this.root.position.x = THREE.MathUtils.clamp(this.root.position.x, -8.3, 8.3)
      this.root.position.z = THREE.MathUtils.clamp(this.root.position.z, -79, 14)
    }
    if (this.health <= 0) {
      this.alive = false
      this.state = 'defeat'
      this.deathTimer = 1.2
      this.visual.play('defeat', true)
      if (this.aoe) this.aoe.visible = false
      return
    }
    this.stagger = this.isBoss ? 0.075 : this.role === 'bulwark' ? 0.12 : 0.24
    if (!this.isBoss && this.health <= this.maxHealth * 0.42 && !this.qteReady && this.qteTime <= 0) {
      this.qteReady = true
      this.qteTime = 2.8
      this.state = 'stumble'
      this.visual.play('stumble', true)
    } else {
      this.state = 'hurt'
      this.visual.play('hurt', true)
    }
  }

  finish(): void {
    if (!this.alive || !this.qteReady) return
    this.qteReady = false
    this.takeDamage(this.health + 1)
  }

  update(dt: number, player: PlayerController, onHit: (amount: number, kind: EnemyKind, at: THREE.Vector3) => void,
    onCallout: (text: string) => void, onThrow: (from: THREE.Vector3, target: THREE.Vector3, projectile: ProjectileKind, source: EnemyKind) => void, time: number): void {
    if (!this.alive) {
      this.deathTimer -= dt
      if (this.deathTimer < 0.55) this.root.visible = false
      this.visual.update(dt, this.state)
      return
    }
    if (this.qteReady) {
      this.qteTime -= dt
      if (this.qteTime <= 0) { this.qteReady = false; this.state = 'idle' }
      this.visual.update(dt, this.state)
      return
    }
    if (this.stagger > 0) {
      this.stagger = Math.max(0, this.stagger - dt)
      this.visual.update(dt, this.state)
      return
    }

    this.attackTimer = Math.max(0, this.attackTimer - dt)
    const delta = player.position.clone().sub(this.root.position).setY(0)
    const distance = delta.length()
    if (distance > 0.01) this.root.rotation.y = Math.atan2(delta.x, delta.z)
    const phaseThreshold = this.kind === 'dodoi' ? 0.58 : 0.52
    if (this.isBoss && !this.phaseTwo && this.health / this.maxHealth <= phaseThreshold) {
      this.phaseTwo = true
      onCallout(this.kind === 'dodoi' ? 'DODOI · FASE 2: ERRO DE COMPILAÇÃO CRÍTICO!' : 'SILVIO SANTOS · FASE 2: PRÊMIO EM DOBRO!')
    }

    if (this.windup > 0) {
      this.windup -= dt
      this.state = 'heavy'
      if (this.aoe) {
        this.aoe.position.x = this.root.position.x
        this.aoe.position.z = this.root.position.z
        const material = this.aoe.material as THREE.MeshBasicMaterial
        material.opacity = 0.24 + 0.32 * (1 + Math.sin(time * (this.phaseTwo ? 24 : 18)))
        material.color.set(this.phaseTwo ? '#ff8a3e' : '#df5346')
      }
      if (this.windup <= 0) {
        if (this.aoe) this.aoe.visible = false
        if (this.kind === 'silvio') {
          const from = this.root.position.clone()
          const paperPlane = Math.floor(time * (this.phaseTwo ? 1.25 : 0.5)) % 2 === 1
          onThrow(from, player.position.clone(), paperPlane ? 'paper-plane' : 'card', 'silvio')
          if (this.phaseTwo) onThrow(from, player.position.clone(), paperPlane ? 'card' : 'paper-plane', 'silvio')
        } else if (this.kind === 'vibecoder' && this.role === 'tactician') {
          onThrow(this.root.position.clone(), player.position.clone(), 'prompt', 'vibecoder')
        } else if (distance < (this.kind === 'dodoi' ? 4.8 : this.role === 'bulwark' ? 3.2 : 2.35)) {
          const damage = this.kind === 'dodoi' ? (this.phaseTwo ? 39 : 34)
            : this.role === 'bulwark' ? 18 : this.role === 'tactician' ? 10 : 12
          onHit(damage, this.kind, this.root.position.clone())
        }
        this.attackTimer = this.kind === 'dodoi' ? (this.phaseTwo ? 2.0 : 2.65)
          : this.kind === 'silvio' ? (this.phaseTwo ? 0.7 : 1.0)
            : this.role === 'aggressor' ? 1.1 : this.role === 'bulwark' ? 2.1 : 1.7
        this.state = 'idle'
      }
      this.visual.update(dt, this.state)
      return
    }

    const chaseRange = this.kind === 'dodoi' ? 4.4 : this.kind === 'silvio' ? 7.5
      : this.role === 'bulwark' ? 2.75 : this.role === 'tactician' ? 5.6 : 2.15
    if (distance > chaseRange) {
      const baseSpeed = SPECS[this.kind].speed
      const speed = this.kind === 'vibecoder' ? baseSpeed * (this.role === 'aggressor' ? 1.2 : this.role === 'bulwark' ? 0.72 : 0.88)
        : baseSpeed * (this.phaseTwo ? 1.28 : 1)
      const step = Math.min(distance - chaseRange * 0.72, speed * dt)
      this.root.position.addScaledVector(delta.normalize(), step)
      this.state = 'walk'
    } else if (this.attackTimer <= 0) {
      this.windup = this.kind === 'dodoi' ? (this.phaseTwo ? 0.82 : 1.12)
        : this.kind === 'silvio' ? (this.phaseTwo ? 0.34 : 0.5)
          : this.role === 'bulwark' ? 0.92 : this.role === 'aggressor' ? 0.4 : 0.68
      this.state = this.kind === 'dodoi' || this.role === 'bulwark' ? 'heavy' : 'attack'
      if (this.aoe) this.aoe.visible = true
      if (this.kind === 'vibecoder') onCallout(this.role === 'aggressor' ? 'PROMPT AUTOGERADO · ENXAME EM APROXIMAÇÃO!' : this.role === 'bulwark' ? 'BUILD QUEBRADA · ATAQUE DE IMPACTO À FRENTE!' : 'PROMPT TÁTICO · PREPARE-SE PARA DESVIAR!')
      if (this.kind === 'dodoi') onCallout(this.phaseTwo ? 'DODOI · PANCADA DE COMPILAÇÃO CRÍTICA!' : 'ERRO DE COMPILAÇÃO · PREPARE-SE PARA A PANCADA!')
      if (this.kind === 'silvio') onCallout(time % 2 < 1 ? '“Ma ôe! Atenção às cartas!”' : '“Quem quer dinheiro? Desvie!”')
    } else {
      this.state = 'idle'
    }
    this.visual.update(dt, this.state)
  }

  dispose(scene: THREE.Scene): void {
    scene.remove(this.root)
    if (this.aoe) scene.remove(this.aoe)
  }
}

/** Contêiner dos combatentes da arena; cada onda alterna agressor, tático e bulwark. */
export class EnemyController {
  readonly enemies: Enemy[] = []
  private readonly projectiles: Array<{ mesh: THREE.Mesh; velocity: THREE.Vector3; life: number; damage: number; source: EnemyKind }> = []
  constructor(private readonly scene: THREE.Scene, private readonly models: EnemyModelSet) {}

  spawn(kind: EnemyKind, position: THREE.Vector3, role: VibeRole = 'aggressor'): Enemy {
    const enemy = new Enemy(this.scene, kind, this.models[kind], position, role)
    this.enemies.push(enemy)
    return enemy
  }

  /** Segmentos só substituem o fallback após o GLB completo terminar de carregar. */
  setModel(kind: EnemyKind, model: GLTF): void { this.models[kind] = model }

  spawnWave(count: number, z: number): void {
    const roles: VibeRole[] = ['aggressor', 'tactician', 'bulwark']
    for (let i = 0; i < count; i += 1) {
      const lane = ((i % 4) - 1.5) * 2.2
      const role = roles[i % roles.length]
      const flank = role === 'aggressor' ? (i % 2 === 0 ? -0.55 : 0.55) : 0
      this.spawn('vibecoder', new THREE.Vector3(lane + flank, 0, z - Math.floor(i / 4) * 2.6), role)
    }
  }

  spawnBoss(kind: 'dodoi' | 'silvio', z: number): Enemy { return this.spawn(kind, new THREE.Vector3(0, 0, z)) }
  get living(): Enemy[] { return this.enemies.filter(enemy => enemy.alive) }
  get qteTarget(): Enemy | undefined { return this.enemies.find(enemy => enemy.alive && enemy.qteReady) }
  get boss(): Enemy | undefined { return this.enemies.find(enemy => enemy.alive && enemy.isBoss) }

  /** Marca mortes uma vez para o Game entregar XP/score sem duplicar recompensa. */
  collectNewDefeats(): Enemy[] {
    const found = this.enemies.filter(enemy => !enemy.alive && !enemy.rewarded)
    found.forEach(enemy => { enemy.rewarded = true })
    return found
  }

  update(dt: number, player: PlayerController, onHit: (amount: number, kind: EnemyKind, at: THREE.Vector3) => void,
    onCallout: (text: string) => void, time: number): void {
    for (const enemy of this.enemies) enemy.update(dt, player, onHit, onCallout,
      (from, target, projectile, source) => this.throwProjectile(from, target, projectile, source), time)
    this.updateProjectiles(dt, player, onHit)
  }

  qteFinish(): Enemy | undefined {
    const target = this.qteTarget
    target?.finish()
    return target
  }

  reset(): void {
    for (const enemy of this.enemies) enemy.dispose(this.scene)
    this.enemies.length = 0
    for (const shot of this.projectiles) this.scene.remove(shot.mesh)
    this.projectiles.length = 0
  }

  private updateProjectiles(dt: number, player: PlayerController, onHit: (amount: number, kind: EnemyKind, at: THREE.Vector3) => void): void {
    for (let i = this.projectiles.length - 1; i >= 0; i -= 1) {
      const shot = this.projectiles[i]
      shot.mesh.position.addScaledVector(shot.velocity, dt)
      shot.mesh.rotation.z += dt * (shot.source === 'silvio' ? 5 : 2.4)
      shot.life -= dt
      if (shot.mesh.position.distanceTo(player.position.clone().add(new THREE.Vector3(0, 0.9, 0))) < 0.8) {
        onHit(shot.damage, shot.source, shot.mesh.position.clone())
        this.scene.remove(shot.mesh)
        this.projectiles.splice(i, 1)
      } else if (shot.life <= 0) {
        this.scene.remove(shot.mesh)
        this.projectiles.splice(i, 1)
      }
    }
  }

  /** Cartas/aviõezinhos de Silvio e prompts táticos usam o mesmo pool de projéteis. */
  throwProjectile(from: THREE.Vector3, target: THREE.Vector3, projectile: ProjectileKind, source: EnemyKind): void {
    const paperPlane = projectile === 'paper-plane'
    const prompt = projectile === 'prompt'
    const color = prompt ? '#65d5de' : paperPlane ? '#d9b866' : '#adb8b1'
    const material = new THREE.MeshStandardMaterial({ color, emissive: prompt ? '#14535c' : paperPlane ? '#57401b' : '#23332e', emissiveIntensity: 0.34, metalness: 0.28, roughness: 0.48 })
    const geometry = prompt ? new THREE.OctahedronGeometry(0.34, 0) : paperPlane ? new THREE.ConeGeometry(0.38, 0.8, 3) : new THREE.BoxGeometry(0.55, 0.08, 0.78)
    const mesh = new THREE.Mesh(geometry, material)
    mesh.position.copy(from).add(new THREE.Vector3(0, 1.6, 0))
    mesh.castShadow = true
    const velocity = target.clone().add(new THREE.Vector3(0, 0.8, 0)).sub(mesh.position).normalize().multiplyScalar(10)
    mesh.lookAt(mesh.position.clone().add(velocity))
    this.scene.add(mesh)
    this.projectiles.push({ mesh, velocity, life: 2.4, damage: prompt ? 14 : paperPlane ? 17 : 13, source })
  }
}
