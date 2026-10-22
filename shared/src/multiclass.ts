import type { CatalogClass, CatalogSubclass } from './catalog5etools';
import type { Ability, ClassId, Skill } from './data';
import { TOOL_GROUP_KEYS, type GrantSet } from './proficiencies';
import type { SkillChoice } from './skillChoice';

// Multiclasse (PHB 2024): pré-requisito de atributo, proficiências que a nova
// classe dá e espaços de magia somando os níveis de conjurador.

// Atributo(s) principal(is): precisa de 13 em todos de um dos grupos.
export const MULTICLASS_ABILITIES: Record<ClassId, Ability[][]> = {
  barbarian: [['str']],
  bard: [['cha']],
  cleric: [['wis']],
  druid: [['wis']],
  fighter: [['str'], ['dex']],
  monk: [['dex', 'wis']],
  paladin: [['str', 'cha']],
  ranger: [['dex', 'wis']],
  rogue: [['dex']],
  sorcerer: [['cha']],
  warlock: [['cha']],
  wizard: [['int']],
  artificer: [['int']],
};

export function meetsMulticlass(classId: ClassId, abilities: Record<Ability, number>): boolean {
  return MULTICLASS_ABILITIES[classId].some((g) => g.every((a) => abilities[a] >= 13));
}

export interface MulticlassProficiencies {
  armor: ('light' | 'medium' | 'heavy' | 'shields')[];
  weapons: string;
  tools: GrantSet;
  skill?: 'any' | 'class'; // uma perícia: qualquer uma ou da lista da classe
}

export const MULTICLASS_PROFICIENCIES: Record<ClassId, MulticlassProficiencies> = {
  barbarian: { armor: ['shields'], weapons: 'Armas marciais', tools: { fixed: [], choices: [] } },
  bard: { armor: ['light'], weapons: '', tools: { fixed: [], choices: [{ from: TOOL_GROUP_KEYS.music, count: 1 }] }, skill: 'any' },
  cleric: { armor: ['light', 'medium', 'shields'], weapons: '', tools: { fixed: [], choices: [] } },
  druid: { armor: ['light', 'shields'], weapons: '', tools: { fixed: [], choices: [] } },
  fighter: { armor: ['light', 'medium', 'shields'], weapons: 'Armas marciais', tools: { fixed: [], choices: [] } },
  monk: { armor: [], weapons: '', tools: { fixed: [], choices: [] } },
  paladin: { armor: ['light', 'medium', 'shields'], weapons: 'Armas marciais', tools: { fixed: [], choices: [] } },
  ranger: { armor: ['light', 'medium', 'shields'], weapons: 'Armas marciais', tools: { fixed: [], choices: [] }, skill: 'class' },
  rogue: { armor: ['light'], weapons: '', tools: { fixed: ["tool:Thieves' Tools"], choices: [] }, skill: 'class' },
  sorcerer: { armor: [], weapons: '', tools: { fixed: [], choices: [] } },
  warlock: { armor: ['light'], weapons: '', tools: { fixed: [], choices: [] } },
  wizard: { armor: [], weapons: '', tools: { fixed: [], choices: [] } },
  artificer: { armor: ['light', 'medium', 'shields'], weapons: '', tools: { fixed: ["tool:Tinker's Tools"], choices: [] } },
};

export function multiclassSkillChoice(classId: ClassId, classList: SkillChoice, all: Skill[]): SkillChoice | undefined {
  const s = MULTICLASS_PROFICIENCIES[classId].skill;
  if (!s) return undefined;
  return { count: 1, from: s === 'any' ? all : classList.from };
}

// Tabela do conjurador multiclasse (igual à do conjurador completo).
const FULL_CASTER: number[][] = [
  [2],
  [3],
  [4, 2],
  [4, 3],
  [4, 3, 2],
  [4, 3, 3],
  [4, 3, 3, 1],
  [4, 3, 3, 2],
  [4, 3, 3, 3, 1],
  [4, 3, 3, 3, 2],
  [4, 3, 3, 3, 2, 1],
  [4, 3, 3, 3, 2, 1],
  [4, 3, 3, 3, 2, 1, 1],
  [4, 3, 3, 3, 2, 1, 1],
  [4, 3, 3, 3, 2, 1, 1, 1],
  [4, 3, 3, 3, 2, 1, 1, 1],
  [4, 3, 3, 3, 2, 1, 1, 1, 1],
  [4, 3, 3, 3, 3, 1, 1, 1, 1],
  [4, 3, 3, 3, 3, 2, 1, 1, 1],
  [4, 3, 3, 3, 3, 2, 2, 1, 1],
];

export interface ClassAtLevel {
  cls: CatalogClass;
  subclass?: CatalogSubclass;
  level: number;
}

// Nível de conjurador de uma classe: completo conta inteiro; meio conjurador
// (Paladino, Patrulheiro, Artífice) metade arredondada para cima; Cavaleiro
// Arcano e Trapaceiro Arcano um terço arredondado para baixo. Bruxo fica de fora
// (Magia de Pacto é à parte).
export function casterLevel({ cls, subclass, level }: ClassAtLevel): number {
  const p = (cls.spellcasting?.progression ? cls.spellcasting : subclass?.spellcasting)?.progression;
  if (p === 'full') return level;
  if (p === '1/2' || p === 'artificer') return Math.ceil(level / 2);
  if (p === '1/3') return Math.floor(level / 3);
  return 0;
}

// Espaços de magia de um personagem multiclasse (sem a Magia de Pacto).
export function multiclassSlots(classes: ClassAtLevel[]): number[] {
  const lvl = Math.min(20, classes.reduce((n, c) => n + casterLevel(c), 0));
  const row = lvl ? FULL_CASTER[lvl - 1] : [];
  return Array.from({ length: 9 }, (_, i) => row[i] ?? 0);
}
