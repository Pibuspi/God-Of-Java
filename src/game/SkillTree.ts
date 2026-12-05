export type SkillId = 'gc-fury' | 'null-pointer' | 'chain-extension' | 'jit-overclock' | 'heap-shield' | 'counter-protocol'
export type SkillBranch = 'FÚRIA' | 'LÂMINA' | 'DEFESA'
export type SkillDefinition = { id: SkillId; name: string; description: string; cost: number; branch: SkillBranch; requires?: SkillId }

/** Ramos com escolhas curtas para a demo; custo, requisito e efeito permanecem visíveis na interface. */
export const SKILLS: readonly SkillDefinition[] = [
  { id: 'gc-fury', name: 'Fúria do Garbage Collector', description: 'Q: descarrega uma varredura em área; atinge inimigos e baús próximos.', cost: 35, branch: 'FÚRIA' },
  { id: 'jit-overclock', name: 'JIT: Hot Path', description: 'Ataques causam 12% mais dano e a recuperação dos golpes fica mais curta.', cost: 80, branch: 'FÚRIA', requires: 'gc-fury' },
  { id: 'null-pointer', name: 'NullPointerException Blade', description: 'Golpes pesados causam dano crítico extra e finalizam VibeCoders cambaleantes.', cost: 55, branch: 'LÂMINA' },
  { id: 'chain-extension', name: 'Recursão de Combate', description: 'Amplia a cadeia de 5 para 7 golpes; o multiplicador continua aumentando.', cost: 65, branch: 'LÂMINA', requires: 'null-pointer' },
  { id: 'heap-shield', name: 'Heap Imutável', description: 'Reduz em 25% o dano recebido, arredondado para cima.', cost: 45, branch: 'DEFESA' },
  { id: 'counter-protocol', name: 'Protocolo de Contra-ataque', description: 'Após uma esquiva perfeita, a janela de contra-ataque dura mais e o próximo golpe causa crítico.', cost: 75, branch: 'DEFESA', requires: 'heap-shield' },
]

/** XP e desbloqueios pertencem à tentativa atual; opções de áudio continuam no save local existente. */
export class SkillTree {
  xp = 0
  score = 0
  private readonly unlocked = new Set<SkillId>()

  has(id: SkillId): boolean { return this.unlocked.has(id) }
  isUnlocked(id: SkillId): boolean { return this.has(id) }
  unlocks(): SkillId[] { return [...this.unlocked] }

  canBuy(id: SkillId): boolean {
    if (this.has(id)) return false
    const skill = SKILLS.find(entry => entry.id === id)
    return !!skill && this.xp >= skill.cost && (!skill.requires || this.has(skill.requires))
  }

  earn(amount: number): void {
    const value = Math.max(0, Math.floor(amount))
    this.xp += value
    this.score += value * 10
  }

  buy(id: SkillId): boolean {
    if (!this.canBuy(id)) return false
    const skill = SKILLS.find(entry => entry.id === id)!
    this.xp -= skill.cost
    this.unlocked.add(id)
    return true
  }
}
