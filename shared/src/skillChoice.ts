import { SKILL_KEYS, type ClassId, type Skill } from './data';

// Perícias na criação de personagem (PHB 2024): o antecedente dá duas perícias
// fixas, a classe dá N à escolha de uma lista e algumas espécies dão uma fixa ou à
// escolha. Cada perícia pertence a uma só fonte: as do antecedente ficam travadas e
// não podem ser escolhidas de novo na classe ou na espécie. Se duas fontes dão a
// mesma perícia fixa, a repetida vira uma escolha livre ("se ganhar a mesma
// proficiência de duas fontes, escolha outra do mesmo tipo").
//
// Customização completa (regra opcional do mestre): o total de perícias continua o
// mesmo, mas qualquer perícia pode ser escolhida, sem listas nem travas.

export interface SkillChoice {
  from: Skill[];
  count: number;
}

// 'background', 'species', 'class', 'multi:<classe>' (multiclasse) e 'extra'
// (substitutas das repetidas).
export type SkillSourceId = string;

export interface SkillSource {
  id: SkillSourceId;
  label: string; // ex.: "Bruxo", "Andarilho"
  fixed: Skill[];
  choice?: SkillChoice;
}

export type SkillPicks = Partial<Record<SkillSourceId, Skill[]>>;

export interface ResolvedSkillSource {
  id: SkillSourceId;
  label: string;
  fixed: Skill[]; // fixas que valem (sem as repetidas)
  repeated: Skill[]; // fixas que já vinham de outra fonte
  choice?: SkillChoice;
  chosen: Skill[];
  missing: number;
}

export interface SkillAllocation {
  custom: boolean;
  sources: ResolvedSkillSource[];
  owner: Partial<Record<Skill, SkillSourceId | 'custom'>>;
  skills: Skill[];
  total: number; // perícias que o personagem deve ter
  missing: number;
}

// Ordem de prioridade: antecedente, espécie, classe e depois multiclasse.
const PRIORITY: Record<string, number> = { background: 0, species: 1, class: 2 };
const priority = (id: string) => PRIORITY[id] ?? 3;

export function allocateSkills(input: SkillSource[], picks: SkillPicks, custom = false): SkillAllocation {
  const sources = [...input].sort((a, b) => priority(a.id) - priority(b.id));
  const total = sources.reduce((n, s) => n + new Set(s.fixed).size + (s.choice?.count ?? 0), 0);

  if (custom) {
    const chosen = [...new Set(picks.custom ?? [])].filter((s) => SKILL_KEYS.includes(s)).slice(0, total);
    return {
      custom,
      sources: [],
      owner: Object.fromEntries(chosen.map((s) => [s, 'custom'])),
      skills: chosen,
      total,
      missing: total - chosen.length,
    };
  }

  const owner: SkillAllocation['owner'] = {};
  const resolved: ResolvedSkillSource[] = [];
  let repeats = 0;
  for (const s of sources) {
    const fixed: Skill[] = [];
    const repeated: Skill[] = [];
    for (const k of new Set(s.fixed)) {
      if (owner[k]) repeated.push(k);
      else {
        owner[k] = s.id;
        fixed.push(k);
      }
    }
    repeats += repeated.length;
    resolved.push({ id: s.id, label: s.label, fixed, repeated, choice: s.choice, chosen: [], missing: 0 });
  }
  if (repeats) resolved.push({ id: 'extra', label: 'Perícia repetida', fixed: [], repeated: [], choice: { from: [...SKILL_KEYS], count: repeats }, chosen: [], missing: 0 });

  // Escolhas: só da lista da fonte, sem repetir uma perícia que já tem dono.
  for (const r of resolved) {
    if (!r.choice) continue;
    for (const k of picks[r.id] ?? []) {
      if (r.chosen.length >= r.choice.count) break;
      if (owner[k] || !r.choice.from.includes(k)) continue;
      owner[k] = r.id;
      r.chosen.push(k);
    }
    r.missing = r.choice.count - r.chosen.length;
  }
  const skills = SKILL_KEYS.filter((k) => owner[k]);
  return { custom, sources: resolved, owner, skills, total, missing: resolved.reduce((n, r) => n + r.missing, 0) };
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
