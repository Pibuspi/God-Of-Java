import * as THREE from 'three'
import { CONFIG } from './config'

const RAIN_COUNT = 240

/** Ruínas lineares de pedra: a rota segue legível, mas cada combate ocorre num pátio monumental. */
export class Arena {
  readonly scene = new THREE.Scene()
  readonly camera = new THREE.PerspectiveCamera(58, 1, 0.1, 190)
  private readonly torches: THREE.Group[] = []
  private readonly rain: THREE.LineSegments
  private readonly rainSpeed = new Float32Array(RAIN_COUNT)
  private readonly lightning: THREE.PointLight
  private lightningUntil = 0
  private nextLightningAt = 7
  private lightningIndex = 0
  private readonly lookTarget = new THREE.Vector3()
  private cameraReady = false

  constructor() {
    this.scene.background = new THREE.Color('#303835')
    this.scene.fog = new THREE.FogExp2('#303835', 0.017)
    this.camera.fov = CONFIG.camera.fov
    this.camera.updateProjectionMatrix()

    const sky = new THREE.HemisphereLight('#c5d0c6', '#111716', 1.45)
    this.scene.add(sky)
    const moon = new THREE.DirectionalLight('#b6c9c9', 2.7)
    moon.position.set(-10, 19, 8)
    moon.castShadow = true
    moon.shadow.mapSize.set(1536, 1536)
    moon.shadow.camera.left = -20
    moon.shadow.camera.right = 20
    moon.shadow.camera.top = 38
    moon.shadow.camera.bottom = -82
    moon.shadow.bias = -0.0003
    this.scene.add(moon)

    // Um único ponto de luz frio dá o clarão dos relâmpagos; não cria uma fonte por gota.
    this.lightning = new THREE.PointLight('#c8ece5', 0, 62, 1.35)
    this.lightning.position.set(0, 14, -27)
    this.scene.add(this.lightning)

    this.buildFloor()
    this.buildArchitecture()
    this.buildGates()
    this.rain = this.buildRain()
    this.scene.add(this.rain)
  }

  private buildFloor(): void {
    const wetBasalt = new THREE.MeshStandardMaterial({ color: '#272e2c', roughness: 0.28, metalness: 0.22 })
    const slab = new THREE.Mesh(new THREE.BoxGeometry(27, 0.8, 104), new THREE.MeshStandardMaterial({ color: '#1d2422', roughness: 0.8 }))
    slab.position.set(0, -0.43, -34)
    slab.receiveShadow = true
    this.scene.add(slab)

    // Lajes modulares criam escala e textura; o slab inferior mantém a superfície jogável contínua.
    const columns = 12
    const rows = 46
    const pavers = new THREE.InstancedMesh(new THREE.BoxGeometry(1.43, 0.055, 2.02), wetBasalt, columns * rows)
    const dummy = new THREE.Object3D()
    let instance = 0
    for (let row = 0; row < rows; row += 1) {
      for (let column = 0; column < columns; column += 1) {
        const seed = (row * 73 + column * 37) % 29
        dummy.position.set(-7.85 + column * 1.43, 0.004 + (seed % 3) * 0.002, 8.3 - row * 1.98)
        dummy.rotation.y = ((seed % 5) - 2) * 0.008
        dummy.scale.set(0.96 + (seed % 4) * 0.01, 1, 0.94 + (seed % 3) * 0.02)
        dummy.updateMatrix()
        pavers.setMatrixAt(instance++, dummy.matrix)
      }
    }
    pavers.receiveShadow = true
    pavers.castShadow = true
    this.scene.add(pavers)

    // Poças rasas e foscas apanham a luz sem virarem manchas luminosas sobre os inimigos.
    const puddleMaterial = new THREE.MeshStandardMaterial({ color: '#43504c', roughness: 0.19, metalness: 0.48, transparent: true, opacity: 0.58 })
    for (const [x, z, sx, sz] of [[-5.7, 3, 2.4, 1.05], [5.1, -12, 2.1, 0.85], [-3.4, -29, 2.8, 0.9], [4.8, -46, 2.3, 1], [-5.5, -61, 2.1, 0.85], [1.5, -72, 3, 1.1]] as const) {
      const puddle = new THREE.Mesh(new THREE.CircleGeometry(1, 28), puddleMaterial)
      puddle.rotation.x = -Math.PI / 2
      puddle.position.set(x, 0.038, z)
      puddle.scale.set(sx, sz, 1)
      this.scene.add(puddle)
    }

    // Runas antigas quase apagadas marcam as arenas; a luz azulada contrasta com a chama quente.
    for (const z of [-7, -19, -34, -49, -65]) {
      const ring = new THREE.Mesh(new THREE.RingGeometry(3.45, 3.51, 64), new THREE.MeshBasicMaterial({ color: '#748d83', transparent: true, opacity: 0.21, side: THREE.DoubleSide }))
      ring.rotation.x = -Math.PI / 2
      ring.position.set(0, 0.043, z)
      this.scene.add(ring)
      for (let i = 0; i < 8; i += 1) {
        const angle = (i / 8) * Math.PI * 2
        const mark = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.018, 0.44), new THREE.MeshBasicMaterial({ color: '#9a8e70', transparent: true, opacity: 0.4 }))
        mark.position.set(Math.sin(angle) * 3.12, 0.048, z + Math.cos(angle) * 3.12)
        mark.rotation.y = -angle
        this.scene.add(mark)
      }
    }
  }

  private buildArchitecture(): void {
    const stone = new THREE.MeshStandardMaterial({ color: '#39413d', roughness: 0.88, metalness: 0.08 })
    const darkStone = new THREE.MeshStandardMaterial({ color: '#252d2b', roughness: 0.96, metalness: 0.05 })
    const wornBronze = new THREE.MeshStandardMaterial({ color: '#776749', roughness: 0.46, metalness: 0.74, emissive: '#241c0e', emissiveIntensity: 0.16 })

    for (const z of [4, -12, -27, -43, -58, -73]) {
      for (const side of [-1, 1]) {
        const x = side * 11.25
        const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 1.02, 7.4, 9), stone)
        shaft.position.set(x, 3.4, z)
        shaft.rotation.z = side * ((Math.abs(z) % 4) * 0.008)
        shaft.castShadow = true
        shaft.receiveShadow = true
        this.scene.add(shaft)

        const base = new THREE.Mesh(new THREE.BoxGeometry(2.25, 0.64, 2.25), darkStone)
        base.position.set(x, 0.36, z)
        base.castShadow = true
        base.receiveShadow = true
        this.scene.add(base)
        const capital = new THREE.Mesh(new THREE.BoxGeometry(2.08, 0.72, 2.08), wornBronze)
        capital.position.set(x, 7.12, z)
        capital.castShadow = true
        this.scene.add(capital)

        // Um contraforte inclinado quebra a repetição de corredor e sugere ruínas colossais.
        const buttress = new THREE.Mesh(new THREE.BoxGeometry(0.7, 5.4, 1.55), darkStone)
        buttress.position.set(x - side * 0.68, 2.65, z + 0.22)
        buttress.rotation.z = side * 0.16
        buttress.castShadow = true
        this.scene.add(buttress)

        const torch = this.buildTorch(side * 8.65, 4.15, z - 1.5)
        this.scene.add(torch)
        this.torches.push(torch)
      }
    }

    // Paredes baixas de pedra escura delimitam arena sem tapar a silhueta dos encontros.
    for (const side of [-1, 1]) {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(0.85, 2.4, 91), darkStone)
      wall.position.set(side * 12.85, 0.84, -35)
      wall.receiveShadow = true
      wall.castShadow = true
      this.scene.add(wall)
    }

    // Entulho angular, repetido só nas bordas fora do espaço de luta.
    const rubble = new THREE.BoxGeometry(1, 1, 1)
    for (let i = 0; i < 28; i += 1) {
      const side = i % 2 === 0 ? -1 : 1
      const z = 2 - Math.floor(i / 2) * 5.8
      const block = new THREE.Mesh(rubble, darkStone)
      block.position.set(side * (9.5 + (i % 3) * 0.55), 0.28 + (i % 4) * 0.12, z)
      block.scale.set(0.9 + (i % 4) * 0.22, 0.5 + (i % 3) * 0.3, 0.85 + (i % 5) * 0.2)
      block.rotation.set((i % 3) * 0.11, i * 0.42, (i % 4 - 1.5) * 0.09)
      block.castShadow = true
      block.receiveShadow = true
      this.scene.add(block)
    }

    // Uma muralha distante fecha a perspectiva e faz a rota parecer parte de um complexo maior.
    for (const [x, y, z, w, h] of [[0, 6, -83, 31, 12], [-18, 9, -88, 10, 18], [17, 8, -89, 13, 16]] as const) {
      const silhouette = new THREE.Mesh(new THREE.BoxGeometry(w, h, 1.8), darkStone)
      silhouette.position.set(x, y, z)
      silhouette.castShadow = true
      this.scene.add(silhouette)
    }
  }

  private buildGates(): void {
    const stone = new THREE.MeshStandardMaterial({ color: '#343b37', roughness: 0.84, metalness: 0.12 })
    const trim = new THREE.MeshStandardMaterial({ color: '#625944', roughness: 0.48, metalness: 0.68 })
    for (const z of [-21, -44, -66]) {
      const arch = new THREE.Group()
      for (const x of [-8.4, 8.4]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(1.15, 6.1, 1.35), stone)
        post.position.set(x, 3.05, z)
        post.castShadow = true
        post.receiveShadow = true
        arch.add(post)
        const cap = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.42, 1.8), trim)
        cap.position.set(x, 6.25, z)
        arch.add(cap)
      }
      const lintel = new THREE.Mesh(new THREE.BoxGeometry(18, 0.9, 1.55), stone)
      lintel.position.set(0, 6, z)
      lintel.castShadow = true
      arch.add(lintel)
      this.scene.add(arch)
    }
  }

  private buildTorch(x: number, y: number, z: number): THREE.Group {
    const group = new THREE.Group()
    group.position.set(x, y, z)
    const metal = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.18, 0.82, 8), new THREE.MeshStandardMaterial({ color: '#403d33', metalness: 0.72, roughness: 0.36 }))
    metal.position.y = -0.2
    group.add(metal)
    const flame = new THREE.Mesh(new THREE.IcosahedronGeometry(0.25, 1), new THREE.MeshBasicMaterial({ color: '#e9a34a' }))
    flame.position.y = 0.38
    flame.scale.set(0.72, 1.45, 0.72)
    group.add(flame)
    const light = new THREE.PointLight('#ff9742', 9, 9, 2)
    light.position.y = 0.45
    group.add(light)
    return group
  }

  private buildRain(): THREE.LineSegments {
    const positions = new Float32Array(RAIN_COUNT * 6)
    const geometry = new THREE.BufferGeometry()
    for (let i = 0; i < RAIN_COUNT; i += 1) {
      const u = ((i * 193 + 37) % 997) / 997
      const v = ((i * 389 + 17) % 991) / 991
      const x = (u - 0.5) * 27
      const y = 1 + ((i * 97) % 150) / 10
      const z = (v - 0.5) * 28
      const index = i * 6
      positions[index] = x
      positions[index + 1] = y
      positions[index + 2] = z
      positions[index + 3] = x + 0.1
      positions[index + 4] = y - 0.52
      positions[index + 5] = z
      this.rainSpeed[i] = 13 + ((i * 29) % 70) / 10
    }
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    const material = new THREE.LineBasicMaterial({ color: '#aabbb8', transparent: true, opacity: 0.34, depthWrite: false })
    const drops = new THREE.LineSegments(geometry, material)
    drops.frustumCulled = false
    drops.renderOrder = 2
    return drops
  }

  update(dt: number, target: THREE.Vector3, time: number, heading = Math.PI, bossTarget?: THREE.Vector3 | null): void {
    if (this.camera.fov !== CONFIG.camera.fov) {
      this.camera.fov = CONFIG.camera.fov
      this.camera.updateProjectionMatrix()
    }

    for (let i = 0; i < this.torches.length; i += 1) {
      const torch = this.torches[i]
      const flame = torch.children[1]
      flame.scale.y = 1.38 + Math.sin(time * 8 + i * 2.7) * 0.18
      const light = torch.children[2] as THREE.PointLight
      light.intensity = 8.5 + Math.sin(time * 10 + i) * 1.3
    }

    this.updateRain(dt, target)
    if (time >= this.nextLightningAt) {
      this.lightningUntil = time + 0.18
      this.lightningIndex += 1
      this.nextLightningAt = time + 8 + ((this.lightningIndex * 7) % 8)
    }
    this.lightning.intensity = time < this.lightningUntil ? 12 * Math.sin(Math.PI * (this.lightningUntil - time) / 0.18) : 0
    this.lightning.position.set(target.x - 8, 13, target.z - 18)

    // Câmera de perseguição amortecida: fica atrás do rumo do herói, mas mantém o chefe em quadro.
    const forward = new THREE.Vector3(Math.sin(heading), 0, Math.cos(heading)).normalize()
    const right = new THREE.Vector3(Math.cos(heading), 0, -Math.sin(heading)).normalize()
    const distance = CONFIG.camera.distance + (bossTarget ? 1.25 : 0)
    const desired = target.clone().addScaledVector(forward, -distance).addScaledVector(right, -0.34)
    desired.y += CONFIG.camera.height
    desired.x = THREE.MathUtils.clamp(desired.x, -11.2, 11.2)
    desired.z = THREE.MathUtils.clamp(desired.z, -91, 23)

    const look = target.clone().add(new THREE.Vector3(0, 1.25, 0)).addScaledVector(forward, 2.25)
    if (bossTarget) look.lerp(bossTarget.clone().add(new THREE.Vector3(0, 1.3, 0)), 0.42)
    if (!this.cameraReady) {
      this.camera.position.copy(desired)
      this.lookTarget.copy(look)
      this.cameraReady = true
    } else {
      const cameraBlend = 1 - Math.exp(-CONFIG.camera.follow * dt)
      this.camera.position.lerp(desired, cameraBlend)
      this.lookTarget.lerp(look, 1 - Math.exp(-CONFIG.camera.follow * 1.4 * dt))
    }
    this.camera.lookAt(this.lookTarget)
  }

  private updateRain(dt: number, target: THREE.Vector3): void {
    this.rain.position.set(target.x, 0, target.z)
    const positions = this.rain.geometry.getAttribute('position') as THREE.BufferAttribute
    const values = positions.array as Float32Array
    for (let i = 0; i < RAIN_COUNT; i += 1) {
      const index = i * 6
      let y = values[index + 1] - this.rainSpeed[i] * dt
      if (y < 0.15) {
        const u = ((i * 193 + Math.floor(target.z * 7) + 1009) % 997) / 997
        const v = ((i * 389 + Math.floor(target.x * 5) + 991) % 991) / 991
        values[index] = (u - 0.5) * 27
        values[index + 2] = (v - 0.5) * 28
        y = 13 + (i % 40) / 10
      }
      values[index + 1] = y
      values[index + 3] = values[index] + 0.1
      values[index + 4] = y - 0.52
      values[index + 5] = values[index + 2]
    }
    positions.needsUpdate = true
  }
}
