import * as THREE from 'three'

export type ChestReward = { kind: 'vida' | 'xp' | 'fúria'; amount: number; position: THREE.Vector3 }
type Chest = { root: THREE.Group; position: THREE.Vector3; health: number; reward: ChestReward['kind']; opened: boolean; phase: number }

/** Baús aceitam tanto uma interação próxima (E) quanto dano colateral de ataques e habilidades. */
export class ChestSystem {
  private readonly chests: Chest[] = []
  private readonly wood = new THREE.MeshStandardMaterial({ color: '#59321f', roughness: 0.76, metalness: 0.16 })
  private readonly bronze = new THREE.MeshStandardMaterial({ color: '#b77c32', roughness: 0.34, metalness: 0.76, emissive: '#50250c', emissiveIntensity: 0.45 })

  constructor(private readonly scene: THREE.Scene) {}

  reset(positions: THREE.Vector3[]): void {
    this.clear()
    const rewards: ChestReward['kind'][] = ['vida', 'xp', 'fúria', 'xp']
    positions.forEach((position, index) => {
      const root = this.createChest()
      root.position.copy(position)
      this.scene.add(root)
      this.chests.push({ root, position: position.clone(), health: 2, reward: rewards[index % rewards.length], opened: false, phase: index * 1.7 })
    })
  }

  update(dt: number, time: number): void {
    for (const chest of this.chests) {
      if (chest.opened) {
        chest.root.scale.multiplyScalar(Math.max(0, 1 - dt * 3))
        if (chest.root.scale.x < 0.04) chest.root.visible = false
      } else {
        chest.root.position.y = Math.sin(time * 2 + chest.phase) * 0.035
      }
    }
  }

  damageNearest(at: THREE.Vector3, amount: number): ChestReward | null {
    const chest = this.nearest(at, 3.2)
    if (!chest) return null
    chest.health -= Math.max(1, amount)
    chest.root.rotation.z = (chest.health % 2 ? -1 : 1) * 0.08
    if (chest.health > 0) return null
    return this.open(chest)
  }

  interactNearest(at: THREE.Vector3): ChestReward | null {
    const chest = this.nearest(at, 2.15)
    if (!chest) return null
    chest.health = 0
    return this.open(chest)
  }

  isNear(at: THREE.Vector3): boolean { return !!this.nearest(at, 2.4) }

  clear(): void {
    for (const chest of this.chests) this.scene.remove(chest.root)
    this.chests.length = 0
  }

  private nearest(at: THREE.Vector3, range: number): Chest | undefined {
    return this.chests.filter(chest => !chest.opened)
      .map(chest => ({ chest, distance: new THREE.Vector2(at.x, at.z).distanceTo(new THREE.Vector2(chest.position.x, chest.position.z)) }))
      .filter(entry => entry.distance <= range)
      .sort((a, b) => a.distance - b.distance)[0]?.chest
  }

  private open(chest: Chest): ChestReward | null {
    if (chest.opened) return null
    chest.opened = true
    chest.root.traverse(node => {
      const mesh = node as THREE.Mesh
      if (mesh.isMesh && mesh.material instanceof THREE.MeshStandardMaterial) {
        mesh.material.emissive.set('#efa62d')
        mesh.material.emissiveIntensity = 1.5
      }
    })
    return { kind: chest.reward, amount: chest.reward === 'vida' ? 30 : chest.reward === 'xp' ? 35 : 36, position: chest.position.clone() }
  }

  private createChest(): THREE.Group {
    const root = new THREE.Group()
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.82, 0.92), this.wood)
    base.position.y = 0.42
    base.castShadow = true
    base.receiveShadow = true
    root.add(base)
    const lidPivot = new THREE.Group()
    lidPivot.position.set(0, 0.82, -0.43)
    const lid = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.32, 1), this.wood)
    lid.position.set(0, 0.1, 0.43)
    lid.castShadow = true
    lidPivot.add(lid)
    root.add(lidPivot)
    for (const x of [-0.48, 0, 0.48]) {
      const band = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.88, 0.99), this.bronze)
      band.position.set(x, 0.43, 0)
      root.add(band)
    }
    const latch = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.28, 0.06), this.bronze)
    latch.position.set(0, 0.45, 0.49)
    root.add(latch)
    return root
  }
}
