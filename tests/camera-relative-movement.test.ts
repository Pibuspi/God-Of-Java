import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { cameraRelativeDirection } from '../src/game/PlayerController'

describe('movimento relativo à câmera', () => {
  it('mantém W alinhado ao forward da câmera mesmo após ela girar', () => {
    const camera = new THREE.PerspectiveCamera(58, 16 / 9, 0.1, 100)
    camera.rotation.y = 0.72
    camera.updateMatrixWorld(true)
    const forward = new THREE.Vector3()
    camera.getWorldDirection(forward)
    forward.y = 0
    forward.normalize()
    const move = cameraRelativeDirection(0, 1, camera)
    expect(move.dot(forward)).toBeCloseTo(1)
  })

  it('transforma A/D em strafe perpendicular e deixa a direção no root como vetor de movimento', () => {
    const camera = new THREE.PerspectiveCamera(58, 16 / 9, 0.1, 100)
    camera.rotation.y = -0.55
    camera.updateMatrixWorld(true)
    const forward = cameraRelativeDirection(0, 1, camera)
    const right = cameraRelativeDirection(1, 0, camera)
    const left = cameraRelativeDirection(-1, 0, camera)
    expect(Math.abs(forward.dot(right))).toBeLessThan(1e-6)
    expect(right.dot(left)).toBeCloseTo(-1)
    expect(right.length()).toBeCloseTo(1)
  })
})
