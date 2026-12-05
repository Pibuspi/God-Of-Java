import * as THREE from 'three'
import { describe, expect, it, vi } from 'vitest'
import type { Input } from '../src/engine/input'
import type { PlayerController } from '../src/game/PlayerController'
import { BossAIPietro } from '../src/game/BossAIPietro'

function sceneTarget(elapsed: number): THREE.Vector3 {
  return new THREE.Vector3(Math.sin(elapsed * 1.65) * 5.5, 0, -55 + Math.sin(elapsed * 0.82) * 3.2)
}
function aimCamera(target: THREE.Vector3): THREE.PerspectiveCamera {
  const camera = new THREE.PerspectiveCamera(48, 1280 / 720, 0.1, 160)
  camera.position.set(target.x, 10, target.z + 18)
  camera.lookAt(target.x, 1.25, target.z)
  camera.updateMatrixWorld(true)
  return camera
}
function fakeHero(): PlayerController {
  const hero = { position: new THREE.Vector3(), update: vi.fn((_dt: number, _input: Input, _rage: boolean, target?: THREE.Vector3 | null) => {
    if (target) hero.position.copy(target)
  }) }
  return hero as unknown as PlayerController
}
function fakeInput(clientX = 640, clientY = 360, clicked = false): Input {
  return { move: { x: 1, y: 1 }, cursor: { x: 0.5, y: 0.5, clientX, clientY }, consumeReleased: vi.fn(() => clicked) } as unknown as Input
}

describe('BossAIPietro · quebra da quarta parede', () => {
  it('tira o controle direto do herói e permite que o cursor o ataque', () => {
    const boss = new BossAIPietro()
    boss.start()
    const hero = fakeHero()
    const input = fakeInput(640, 360, true)
    const at = sceneTarget(0.5)
    const hit = vi.fn()
    const strike = vi.fn()
    const snapshot = boss.update(0.5, hero, input, aimCamera(at), { width: 1280, height: 720 }, hit, strike)
    expect(hero.update).toHaveBeenCalledWith(0.5, input, false, expect.any(THREE.Vector3))
    expect(hero.position.distanceTo(at)).toBeLessThan(1e-6)
    expect(snapshot.heroHealth).toBe(131)
    expect(hit).toHaveBeenCalledExactlyOnceWith(19)
    expect(snapshot.integrity).toBe(100)
  })

  it('avisa a janela de ataque e reduz a integridade se o cursor ficar sobre o herói', () => {
    const boss = new BossAIPietro()
    boss.start()
    const hero = fakeHero()
    const input = fakeInput()
    const at = sceneTarget(1.21)
    const hit = vi.fn()
    const strike = vi.fn()
    const snapshot = boss.update(1.21, hero, input, aimCamera(at), { width: 1280, height: 720 }, hit, strike)
    expect(snapshot.hitWindow).toBe(true)
    expect(snapshot.integrity).toBe(78)
    expect(strike).toHaveBeenCalledExactlyOnceWith(false)
  })
})
