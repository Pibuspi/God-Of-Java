import * as THREE from 'three'
import type { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { clone as cloneSkeleton } from 'three/examples/jsm/utils/SkeletonUtils.js'

export type AnimationState = 'idle' | 'walk' | 'run' | 'attack' | 'heavy' | 'hurt' | 'stumble' | 'dodge' | 'defeat'

const CLIP_WORDS: Record<AnimationState, string[]> = {
  idle: ['idle', 'standing', 'stand', 'relax'],
  walk: ['walk', 'locomotion'],
  run: ['run', 'walk', 'locomotion'],
  attack: ['slash', 'attack', 'punch', 'swing', 'shoot'],
  heavy: ['slash', 'attack', 'fall'],
  hurt: ['hurt', 'hit', 'stagger'],
  stumble: ['hurt', 'fall', 'stagger'],
  dodge: ['dive', 'run', 'turn'],
  defeat: ['fall', 'hurt'],
}

/** Mantém as poses articulares, mas remove deslocamento global que faria o mesh escapar do collider. */
function makeInPlace(clip: THREE.AnimationClip): THREE.AnimationClip {
  const copy = clip.clone()
  const looping = /^(idle|walk|run)$/i.test(copy.name)
  for (const track of copy.tracks) {
    const lower = track.name.toLowerCase()
    const property = lower.slice(lower.lastIndexOf('.') + 1)
    const rootBone = /(^|[.:|\[])root([.:|\]]|$)/.test(lower)
    const hipBone = /(^|[.:|\[])(hip|hips|pelvis)([.:|\]]|$)/.test(lower)
    const removeTravel = (rootBone && (property === 'position' || property === 'quaternion'))
      || (hipBone && property === 'position')
    if (!removeTravel) continue
    const size = track.getValueSize()
    const firstPose = track.values.slice(0, size)
    for (let i = size; i < track.values.length; i += size) track.values.set(firstPose, i)
  }
  if (looping) {
    for (const track of copy.tracks) {
      const size = track.getValueSize()
      const count = track.values.length / size
      if (count < 3) continue
      const first = track.values.slice(0, size)
      const second = track.values.slice(size, size * 2)
      const previous = track.values.slice((count - 2) * size, (count - 1) * size)
      const last = track.values.slice((count - 1) * size)
      const distance = (a: typeof first, b: typeof first) => {
        const quaternion = track.name.toLowerCase().endsWith('.quaternion') && size === 4
        if (quaternion) {
          const dot = Math.abs(a.reduce((sum, value, index) => sum + value * b[index], 0))
          return 2 * Math.acos(Math.max(-1, Math.min(1, dot)))
        }
        return Math.hypot(...a.map((value, index) => value - b[index]))
      }
      const wrap = distance(last, first)
      const adjacent = Math.max(distance(first, second), distance(previous, last))
      // Clipes idle gerados tinham só ~0,001 rad de resíduo na clavícula; fecha a cópia sem alisar a pose.
      if (wrap > adjacent + 1e-6 && wrap < 0.01) track.values.set(first, (count - 1) * size)
    }
  }
  return copy
}

/**
 * Um visual independente sobre um GLB rigado. SkeletonUtils.clone mantém os ossos isolados entre
 * instâncias; o root lógico continua pertencendo ao gameplay, nunca ao root motion do clipe.
 */
export class ActorVisual {
  readonly root = new THREE.Group()
  private readonly model: THREE.Object3D
  private readonly mixer: THREE.AnimationMixer
  private readonly actions = new Map<string, THREE.AnimationAction>()
  private currentAction?: THREE.AnimationAction
  private currentState: AnimationState = 'idle'
  private time = 0
  private stateClock = 0
  private readonly baseModelY: number

  constructor(asset: GLTF, targetHeight: number, facingCorrection = 0) {
    this.model = cloneSkeleton(asset.scene)
    this.model.rotation.y = facingCorrection
    this.model.traverse(object => {
      const mesh = object as THREE.Mesh
      if (mesh.isMesh) {
        mesh.castShadow = true
        mesh.receiveShadow = true
        if (Array.isArray(mesh.material)) mesh.material.forEach(material => { material.needsUpdate = true })
        else if (mesh.material) mesh.material.needsUpdate = true
      }
    })

    // Ajusta cada arte de geração a uma altura de gameplay previsível sem alterar o root de colisão.
    const bounds = new THREE.Box3().setFromObject(this.model)
    const size = bounds.getSize(new THREE.Vector3())
    const scale = targetHeight / Math.max(size.y, 0.01)
    this.model.scale.setScalar(scale)
    this.baseModelY = -bounds.min.y * scale
    this.model.position.y = this.baseModelY
    this.root.add(this.model)

    this.mixer = new THREE.AnimationMixer(this.model)
    for (const source of asset.animations) {
      const clip = makeInPlace(source)
      this.actions.set(clip.name.toLowerCase(), this.mixer.clipAction(clip))
    }
    this.play('idle', true)
  }

  /** Liga o estado de gameplay ao clipe mais próximo existente; estados ausentes usam movimento procedural. */
  play(state: AnimationState, force = false, playbackRate = 1): void {
    if (!force && state === this.currentState) return
    const words = CLIP_WORDS[state]
    const clip = [...this.actions.keys()].find(name => words.some(word => name.includes(word)))
    this.currentState = state
    this.stateClock = 0
    if (!clip) {
      this.currentAction?.fadeOut(0.12)
      this.currentAction = undefined
      return
    }

    const next = this.actions.get(clip)!
    const oneShot = ['attack', 'heavy', 'hurt', 'stumble', 'dodge', 'defeat'].includes(state)
    next.reset()
    next.enabled = true
    next.timeScale = playbackRate
    next.setLoop(oneShot ? THREE.LoopOnce : THREE.LoopRepeat, oneShot ? 1 : Infinity)
    next.clampWhenFinished = oneShot
    next.fadeIn(0.12).play()
    if (this.currentAction && this.currentAction !== next) this.currentAction.fadeOut(0.12)
    this.currentAction = next
  }

  /** Liga equipamento rígido ao osso existente e alinha a pose de repouso à vertical do mundo. */
  attachEquipment(equipment: THREE.Object3D, boneNames: string[]): boolean {
    this.model.updateMatrixWorld(true)
    const names = new Set(boneNames.map(name => name.toLowerCase()))
    let bone: THREE.Object3D | undefined
    this.model.traverse(object => { if (!bone && names.has(object.name.toLowerCase())) bone = object })
    if (!bone) return false
    const worldRotation = new THREE.Quaternion()
    bone.getWorldQuaternion(worldRotation)
    bone.add(equipment)
    // A compensação afeta só a pose bind; ataques continuam animando arma e mão como um conjunto.
    equipment.quaternion.copy(worldRotation.invert())
    return true
  }

  update(dt: number, state?: AnimationState): void {
    this.time += dt
    this.stateClock += dt
    if (state) this.play(state)
    this.mixer.update(dt)

    // Um leve balanço cobre estados sem clipe e mantém o personagem vivo no idle.
    const animated = !!this.currentAction
    const bob = animated ? 0 : Math.sin(this.time * (this.currentState === 'walk' ? 10 : 2.2)) * (this.currentState === 'walk' ? 0.035 : 0.012)
    this.model.position.y = this.baseModelY + bob
    if (this.currentState === 'attack' && this.stateClock > 0.42) this.play('idle', true)
    if (this.currentState === 'heavy' && this.stateClock > 0.62) this.play('idle', true)
    if (this.currentState === 'hurt' && this.stateClock > 0.32) this.play('idle', true)
    if (this.currentState === 'stumble' && this.stateClock > 0.72) this.play('idle', true)
    if (this.currentState === 'dodge' && this.stateClock > 0.32) this.play('idle', true)
  }
}
