import { SKILL_KEYS, type ClassId, type Skill } from './data';

// Listas de perícias do PHB 2024 (classes, antecedentes e espécies), usadas sem o
// catálogo do 5etools. A distribuição fica em proficiencies.ts.

export interface SkillChoice {
  from: Skill[];
  count: number;
}

// ---- Dados do PHB 2024 para o modo sem catálogo (listas do SRD) ----

export const CLASS_SKILL_CHOICES: Record<ClassId, SkillChoice> = {
  barbarian: { count: 2, from: ['animalHandling', 'athletics', 'intimidation', 'nature', 'perception', 'survival'] },
  bard: { count: 3, from: [...SKILL_KEYS] },
  cleric: { count: 2, from: ['history', 'insight', 'medicine', 'persuasion', 'religion'] },
  druid: {
    count: 2,
    from: ['arcana', 'animalHandling', 'insight', 'medicine', 'nature', 'perception', 'religion', 'survival'],
  },
  fighter: {
    count: 2,
    from: ['acrobatics', 'animalHandling', 'athletics', 'history', 'insight', 'intimidation', 'perception', 'persuasion', 'survival'],
  },
  monk: { count: 2, from: ['acrobatics', 'athletics', 'history', 'insight', 'religion', 'stealth'] },
  paladin: { count: 2, from: ['athletics', 'insight', 'intimidation', 'medicine', 'persuasion', 'religion'] },
  ranger: {
    count: 3,
    from: ['animalHandling', 'athletics', 'insight', 'investigation', 'nature', 'perception', 'stealth', 'survival'],
  },
  rogue: {
    count: 4,
    from: [
      'acrobatics',
      'athletics',
      'deception',
      'insight',
      'intimidation',
      'investigation',
      'perception',
      'persuasion',
      'sleightOfHand',
      'stealth',
    ],
  },
  sorcerer: { count: 2, from: ['arcana', 'deception', 'insight', 'intimidation', 'persuasion', 'religion'] },
  warlock: { count: 2, from: ['arcana', 'deception', 'history', 'intimidation', 'investigation', 'nature', 'religion'] },
  wizard: { count: 2, from: ['arcana', 'history', 'insight', 'investigation', 'medicine', 'nature', 'religion'] },
  artificer: { count: 2, from: ['arcana', 'history', 'investigation', 'medicine', 'nature', 'perception', 'sleightOfHand'] },
};

// Pelo nome em português usado em BACKGROUNDS.
export const BACKGROUND_SKILLS: Record<string, Skill[]> = {
  Acólito: ['insight', 'religion'],
  Artesão: ['investigation', 'persuasion'],
  Charlatão: ['deception', 'sleightOfHand'],
  Criminoso: ['sleightOfHand', 'stealth'],
  Animador: ['acrobatics', 'performance'],
  Fazendeiro: ['animalHandling', 'nature'],
  Guarda: ['athletics', 'perception'],
  Guia: ['stealth', 'survival'],
  Eremita: ['medicine', 'religion'],
  Mercador: ['animalHandling', 'persuasion'],
  Nobre: ['history', 'persuasion'],
  Sábio: ['arcana', 'history'],
  Marinheiro: ['acrobatics', 'perception'],
  Escriba: ['investigation', 'perception'],
  Soldado: ['athletics', 'intimidation'],
  Andarilho: ['insight', 'stealth'],
};

// Pelo nome em português usado em SPECIES: Elfo (Sentidos Aguçados) e Humano (Habilidoso).
export const SPECIES_SKILL_CHOICES: Record<string, SkillChoice> = {
  Elfo: { count: 1, from: ['insight', 'perception', 'survival'] },
  Humano: { count: 1, from: [...SKILL_KEYS] },
};

// Filtro de antecedentes por perícias: o antecedente serve se der todas as perícias
// pedidas, fixas ou numa escolha restrita (ex.: "1 entre Arcanismo e História").
// Escolhas livres ("qualquer perícia") não contam, senão o filtro casaria com tudo.
export function grantsAllSkills(bg: { skills: readonly Skill[]; skillChoice?: SkillChoice }, wanted: readonly Skill[]) {
  const missing = wanted.filter((s) => !bg.skills.includes(s));
  if (!missing.length) return true;
  const c = bg.skillChoice;
  if (!c || c.from.length >= SKILL_KEYS.length) return false;
  return missing.length <= c.count && missing.every((s) => c.from.includes(s));
}
