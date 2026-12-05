import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import type { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { CombatSystem, type CombatTarget } from '../src/game/CombatSystem'
import { ChestSystem } from '../src/game/ChestSystem'
import { EnemyController } from '../src/game/EnemyController'
import { SkillTree } from '../src/game/SkillTree'

function target(qteReady = false): CombatTarget {
  const enemy: CombatTarget = {
    root: new THREE.Group(), health: 100, maxHealth: 100, alive: true, isBoss: false,
    kind: 'vibecoder', qteReady,
    takeDamage(amount) { this.health = Math.max(0, this.health - amount); this.alive = this.health > 0 },
    finish() { this.qteReady = false; this.takeDamage(this.health + 1) },
  }
  enemy.root.position.set(0, 0, 2)
  return enemy
}

function emptyModel(): GLTF {
  return { scene: new THREE.Group(), animations: [] } as unknown as GLTF
}

describe('combate e progressão God of Java', () => {
  it('encadeia golpes, atualiza multiplicador, pontuação e fúria', () => {
    const combat = new CombatSystem()
    const chests = new ChestSystem(new THREE.Scene())
    const enemy = target()
    const first = combat.attack('light', 0, new THREE.Vector3(), 0, [enemy], chests, new Set(), false)
    const second = combat.attack('light', 0, new THREE.Vector3(), 0, [enemy], chests, new Set(), false)
    expect(first.hits).toBe(1)
    expect(second.combo).toBe(2)
    expect(second.multiplier).toBeCloseTo(1.12)
    expect(combat.score).toBe(36)
    expect(combat.fury).toBe(15)
    expect(first.label).not.toBe(second.label)
    expect(second.damage).toBeGreaterThan(first.damage)
  })

  it('gasta XP para liberar os golpes pedidos e não duplica compras', () => {
    const skills = new SkillTree()
    skills.earn(100)
    expect(skills.buy('gc-fury')).toBe(true)
    expect(skills.has('gc-fury')).toBe(true)
    expect(skills.buy('gc-fury')).toBe(false)
    expect(skills.buy('null-pointer')).toBe(true)
    expect(skills.xp).toBe(10)
    expect(skills.unlocks()).toEqual(['gc-fury', 'null-pointer'])
  })

  it('abre os ramos avançados somente após seus pré-requisitos', () => {
    const skills = new SkillTree()
    skills.earn(300)
    expect(skills.canBuy('chain-extension')).toBe(false)
    expect(skills.canBuy('jit-overclock')).toBe(false)
    expect(skills.buy('null-pointer')).toBe(true)
    expect(skills.canBuy('chain-extension')).toBe(true)
    expect(skills.buy('chain-extension')).toBe(true)
    expect(skills.buy('heap-shield')).toBe(true)
    expect(skills.canBuy('counter-protocol')).toBe(true)
    expect(skills.buy('counter-protocol')).toBe(true)
  })

  it('usa NullPointerException Blade para finalizar um inimigo cambaleante', () => {
    const combat = new CombatSystem()
    const enemy = target(true)
    const result = combat.attack('heavy', 1, new THREE.Vector3(), 0, [enemy], new ChestSystem(new THREE.Scene()), new Set(['null-pointer']), false)
    expect(result.kind).toBe('heavy')
    expect(result.hits).toBe(1)
    expect(enemy.alive).toBe(false)
    expect(enemy.health).toBe(0)
  })

  it('ativa a Fúria do Servidor quando a barra chega a 100%', () => {
    const combat = new CombatSystem()
    combat.addFury(100)
    expect(combat.activateRage()).toBe(true)
    expect(combat.enraged).toBe(true)
    expect(combat.fury).toBe(0)
  })

  it('abre baú após golpes e retorna a recompensa correspondente', () => {
    const chests = new ChestSystem(new THREE.Scene())
    const origin = new THREE.Vector3()
    chests.reset([new THREE.Vector3(0, 0, 2)])
    expect(chests.damageNearest(origin, 1)).toBeNull()
    const reward = chests.damageNearest(origin, 1)
    expect(reward?.kind).toBe('vida')
    expect(reward?.amount).toBe(30)
  })

  it('permite a finalização QTE do VibeCoder Genérico', () => {
    const controller = new EnemyController(new THREE.Scene(), { vibecoder: emptyModel(), dodoi: emptyModel(), silvio: emptyModel() })
    const enemy = controller.spawn('vibecoder', new THREE.Vector3(0, 0, 2))
    enemy.takeDamage(25)
    expect(enemy.qteReady).toBe(true)
    expect(controller.qteTarget).toBe(enemy)
    expect(controller.qteFinish()).toBe(enemy)
    expect(enemy.alive).toBe(false)
    controller.reset()
  })
})
