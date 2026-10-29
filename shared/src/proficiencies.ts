import { SKILL_KEYS, type Ability, type ClassId, type Skill } from './data';

// Proficiências da criação de personagem (perícias, ferramentas e idiomas) num
// modelo só: cada fonte (antecedente, espécie, classe, multiclasse, talento,
// característica de classe) dá umas fixas e/ou N à escolha de uma lista. As chaves
// levam o tipo na frente: "skill:arcana", "tool:Thieves' Tools", "lang:Elvish".
//
// Cada proficiência pertence a uma só fonte: as fixas ficam travadas e não podem ser
// escolhidas de novo em outra área. Se duas fontes dão a mesma fixa, a repetida vira
// uma escolha livre do mesmo tipo (PHB 2024). Na customização completa (regra
// opcional do mestre) o total continua o mesmo, mas qualquer uma pode ser escolhida.

export type ProfKind = 'skill' | 'tool' | 'lang';
export const profKey = (kind: ProfKind, value: string) => `${kind}:${value}`;
export const profKind = (key: string) => key.slice(0, key.indexOf(':')) as ProfKind;
export const profValue = (key: string) => key.slice(key.indexOf(':') + 1);

export const ARTISAN_TOOLS = [
  "Alchemist's Supplies",
  "Brewer's Supplies",
  "Calligrapher's Supplies",
  "Carpenter's Tools",
  "Cartographer's Tools",
  "Cobbler's Tools",
  "Cook's Utensils",
  "Glassblower's Tools",
  "Jeweler's Tools",
  "Leatherworker's Tools",
  "Mason's Tools",
  "Painter's Supplies",
  "Potter's Tools",
  "Smith's Tools",
  "Tinker's Tools",
  "Weaver's Tools",
  "Woodcarver's Tools",
];
export const GAMING_SETS = ['Dice Set', 'Dragonchess Set', 'Playing Cards', 'Three-Dragon Ante Set'];
export const MUSICAL_INSTRUMENTS = ['Bagpipes', 'Drum', 'Dulcimer', 'Flute', 'Horn', 'Lute', 'Lyre', 'Pan Flute', 'Shawm', 'Viol'];
export const OTHER_TOOLS = ['Disguise Kit', 'Forgery Kit', 'Herbalism Kit', "Navigator's Tools", "Poisoner's Kit", "Thieves' Tools"];
export const ALL_TOOLS = [...ARTISAN_TOOLS, ...GAMING_SETS, ...MUSICAL_INSTRUMENTS, ...OTHER_TOOLS];

export const STANDARD_LANGUAGES = [
  'Common',
  'Common Sign Language',
  'Draconic',
  'Dwarvish',
  'Elvish',
  'Giant',
  'Gnomish',
  'Goblin',
  'Halfling',
  'Orc',
];
export const RARE_LANGUAGES = [
  'Abyssal',
  'Celestial',
  'Deep Speech',
  'Druidic',
  'Infernal',
  'Primal',
  'Primordial',
  'Sylvan',
  "Thieves' Cant",
  'Undercommon',
];
export const ALL_LANGUAGES_LIST = [...STANDARD_LANGUAGES, ...RARE_LANGUAGES];
// Idiomas secretos de classe não entram em "qualquer idioma".
const SECRET_LANGUAGES = ['Druidic', "Thieves' Cant"];

const keys = (kind: ProfKind, values: readonly string[]) => values.map((v) => profKey(kind, v));
export const ALL_SKILL_KEYS = keys('skill', SKILL_KEYS);
export const ALL_TOOL_KEYS = keys('tool', ALL_TOOLS);
export const STANDARD_LANGUAGE_KEYS = keys('lang', STANDARD_LANGUAGES);
export const ANY_LANGUAGE_KEYS = keys('lang', [...STANDARD_LANGUAGES, ...RARE_LANGUAGES.filter((l) => !SECRET_LANGUAGES.includes(l))]);
export const ALL_LANGUAGE_KEYS = keys('lang', [...STANDARD_LANGUAGES, ...RARE_LANGUAGES]);
export const ALL_KEYS: Record<ProfKind, string[]> = { skill: ALL_SKILL_KEYS, tool: ALL_TOOL_KEYS, lang: ALL_LANGUAGE_KEYS };
export const TOOL_GROUP_KEYS = {
  artisan: keys('tool', ARTISAN_TOOLS),
  gaming: keys('tool', GAMING_SETS),
  music: keys('tool', MUSICAL_INSTRUMENTS),
};

export interface GrantChoice {
  from: string[];
  count: number;
}

export interface GrantSet {
  fixed: string[];
  choices: GrantChoice[];
}

export const NO_GRANTS: GrantSet = { fixed: [], choices: [] };

export const isEmptyGrant = (g?: GrantSet) => !g || (!g.fixed.length && !g.choices.length);

// ---- Distribuição ----

export interface ProfSource {
  id: string;
  label: string; // ex.: "Classe: Bruxo", "Talento: Skilled"
  fixed: string[];
  choice?: GrantChoice;
}

// Uma fonte vira uma área por tipo (perícias, ferramentas, idiomas: "<id>",
// "<id>@tool"…) e cada escolha a mais vira outra área ("<id>#1").
const choiceKind = (c: GrantChoice): ProfKind => {
  const kinds = new Set(c.from.map(profKind));
  return kinds.has('skill') ? 'skill' : kinds.has('tool') ? 'tool' : 'lang';
};
export function grantSources(id: string, label: string, g: GrantSet | undefined): ProfSource[] {
  if (!g || isEmptyGrant(g)) return [];
  const out: ProfSource[] = [];
  for (const kind of ['skill', 'tool', 'lang'] as ProfKind[]) {
    const fixed = g.fixed.filter((k) => profKind(k) === kind);
    const choices = g.choices.filter((c) => choiceKind(c) === kind);
    if (!fixed.length && !choices.length) continue;
    const base = out.length ? `${id}@${kind}` : id;
    out.push({ id: base, label, fixed, choice: choices[0] });
    choices.slice(1).forEach((choice, i) => out.push({ id: `${base}#${i + 1}`, label, fixed: [], choice }));
  }
  return out;
}

export type ProfPicks = Partial<Record<string, string[]>>;

export interface ResolvedProfSource {
  id: string;
  label: string;
  fixed: string[]; // fixas que valem
  repeated: string[]; // fixas que já vinham de outra fonte
  choice?: GrantChoice;
  chosen: string[];
  missing: number;
}

export interface ProfAllocation {
  custom: boolean;
  sources: ResolvedProfSource[];
  owner: Partial<Record<string, string>>; // chave → id da fonte
  keys: string[];
  total: Record<ProfKind, number>;
  missing: number;
}

// Prioridade das fixas: antecedente, espécie, classe, o resto na ordem dada.
const PRIORITY: Record<string, number> = { background: 0, species: 1, class: 2 };
const priority = (id: string) => PRIORITY[id.split(/[#@]/)[0]] ?? 3;

const kindsOf = (s: Pick<ProfSource, 'fixed' | 'choice'>) => new Set([...s.fixed, ...(s.choice?.from ?? [])].map(profKind));

export function allocate(input: ProfSource[], picks: ProfPicks, custom = false): ProfAllocation {
  const sources = input.map((s, i) => ({ s, i })).sort((a, b) => priority(a.s.id) - priority(b.s.id) || a.i - b.i).map((x) => x.s);
  // Total por tipo: a escolha mista (ex.: Skilled, perícia ou ferramenta) conta como perícia.
  const total: Record<ProfKind, number> = { skill: 0, tool: 0, lang: 0 };
  for (const s of sources) {
    for (const k of new Set(s.fixed)) total[profKind(k)]++;
    if (s.choice) {
      const kinds = kindsOf({ fixed: [], choice: s.choice });
      const kind: ProfKind = kinds.has('skill') ? 'skill' : kinds.has('tool') ? 'tool' : 'lang';
      total[kind] += s.choice.count;
    }
  }

  if (custom) {
    const chosen: string[] = [];
    const count: Record<ProfKind, number> = { skill: 0, tool: 0, lang: 0 };
    for (const k of new Set(picks.custom ?? [])) {
      const kind = profKind(k);
      if (!ALL_KEYS[kind]?.includes(k) || count[kind] >= total[kind]) continue;
      count[kind]++;
      chosen.push(k);
    }
    const missing = (Object.keys(total) as ProfKind[]).reduce((n, k) => n + total[k] - count[k], 0);
    return { custom, sources: [], owner: Object.fromEntries(chosen.map((k) => [k, 'custom'])), keys: chosen, total, missing };
  }

  const owner: ProfAllocation['owner'] = {};
  const resolved: ResolvedProfSource[] = [];
  const repeats: Record<ProfKind, number> = { skill: 0, tool: 0, lang: 0 };
  for (const s of sources) {
    const fixed: string[] = [];
    const repeated: string[] = [];
    for (const k of new Set(s.fixed)) {
      if (owner[k]) {
        repeated.push(k);
        repeats[profKind(k)]++;
      } else {
        owner[k] = s.id;
        fixed.push(k);
      }
    }
    resolved.push({ id: s.id, label: s.label, fixed, repeated, choice: s.choice, chosen: [], missing: 0 });
  }
  for (const kind of Object.keys(repeats) as ProfKind[])
    if (repeats[kind])
      resolved.push({
        id: `extra:${kind}`,
        label: 'Repetida',
        fixed: [],
        repeated: [],
        choice: { from: kind === 'lang' ? ANY_LANGUAGE_KEYS : ALL_KEYS[kind], count: repeats[kind] },
        chosen: [],
        missing: 0,
      });

  // Escolhas: só da lista da fonte, sem repetir uma que já tem dono.
  for (const r of resolved) {
    if (!r.choice) continue;
    for (const k of picks[r.id] ?? []) {
      if (r.chosen.length >= r.choice.count) break;
      if (owner[k] || !r.choice.from.includes(k)) continue;
      owner[k] = r.id;
      r.chosen.push(k);
    }
    // Lista menor que a escolha (tudo já tomado): não cobra o que não dá para escolher.
    const free = r.choice.from.filter((k) => !owner[k]).length;
    r.missing = Math.min(r.choice.count - r.chosen.length, free);
  }
  const all = [...ALL_SKILL_KEYS, ...ALL_TOOL_KEYS, ...ALL_LANGUAGE_KEYS];
  const keysOut = [...all.filter((k) => owner[k]), ...Object.keys(owner).filter((k) => !all.includes(k))];
  return { custom, sources: resolved, owner, keys: keysOut, total, missing: resolved.reduce((n, r) => n + r.missing, 0) };
}

export const skillsOf = (keysIn: string[]) => keysIn.filter((k) => profKind(k) === 'skill').map(profValue) as Skill[];
export const valuesOf = (keysIn: string[], kind: ProfKind) => keysIn.filter((k) => profKind(k) === kind).map(profValue);

// ---- Especialização (Expertise) ----

export interface ExpertiseSource {
  id: string;
  label: string;
  count: number;
  from?: Skill[]; // sem lista: qualquer perícia em que for proficiente
}

export interface ResolvedExpertise extends ExpertiseSource {
  options: Skill[];
  chosen: Skill[];
  missing: number;
}

export function allocateExpertise(sources: ExpertiseSource[], picks: ProfPicks, proficient: Skill[]) {
  const taken = new Set<Skill>();
  const resolved: ResolvedExpertise[] = sources.map((s) => {
    const options = (s.from ?? SKILL_KEYS).filter((k) => proficient.includes(k));
    const chosen: Skill[] = [];
    for (const k of (picks[s.id] ?? []) as Skill[]) {
      if (chosen.length >= s.count) break;
      if (taken.has(k) || !options.includes(k)) continue;
      taken.add(k);
      chosen.push(k);
    }
    return { ...s, options, chosen, missing: 0 };
  });
  // Recalcula o que falta depois de todas as escolhas.
  for (const r of resolved) r.missing = Math.min(r.count - r.chosen.length, r.options.filter((k) => !taken.has(k)).length);
  return { sources: resolved, skills: [...taken], missing: resolved.reduce((n, r) => n + r.missing, 0) };
}

// ---- Características de classe e subclasse que dão proficiências (PHB 2024 e 2014) ----

export type ArmorKey = 'light' | 'medium' | 'heavy' | 'shields';

export interface FeatureGrant {
  level: number;
  label: string;
  grants?: GrantSet;
  expertise?: number;
  expertiseFrom?: Skill[];
  weapons?: string[]; // texto do campo Armas da ficha ("Armas marciais", "Cimitarra"…)
  armor?: ArmorKey[];
  saves?: Ability[];
}

const fixedGrants = (...fixed: string[]): GrantSet => ({ fixed, choices: [] });
const skillChoice = (count: number, ...skills: Skill[]): GrantChoice => ({ from: keys('skill', skills), count });
const ALL_SAVES: Ability[] = ['str', 'dex', 'con', 'int', 'wis', 'cha'];
const MARTIAL = 'Armas marciais';

// Novas entradas sempre no fim da lista de cada classe/subclasse: o índice entra no
// id das escolhas guardadas (feature:<classe>:<i>).
export const CLASS_FEATURE_GRANTS: Partial<Record<ClassId, FeatureGrant[]>> = {
  barbarian: [
    {
      level: 3,
      label: 'Primal Knowledge',
      grants: { fixed: [], choices: [skillChoice(1, 'animalHandling', 'athletics', 'intimidation', 'nature', 'perception', 'survival')] },
    },
  ],
  bard: [
    { level: 2, label: 'Expertise', expertise: 2 },
    { level: 9, label: 'Expertise', expertise: 2 },
  ],
  druid: [{ level: 1, label: 'Druidic', grants: { fixed: ['lang:Druidic'], choices: [] } }],
  monk: [{ level: 14, label: 'Disciplined Survivor', saves: ALL_SAVES }],
  ranger: [
    { level: 2, label: 'Deft Explorer', expertise: 1, grants: { fixed: [], choices: [{ from: ANY_LANGUAGE_KEYS, count: 2 }] } },
    { level: 9, label: 'Expertise', expertise: 2 },
  ],
  rogue: [
    { level: 1, label: 'Expertise', expertise: 2 },
    { level: 1, label: "Thieves' Cant", grants: { fixed: ["lang:Thieves' Cant"], choices: [{ from: ANY_LANGUAGE_KEYS, count: 1 }] } },
    { level: 6, label: 'Expertise', expertise: 2 },
    { level: 15, label: 'Slippery Mind', saves: ['wis', 'cha'] },
  ],
  wizard: [
    {
      level: 2,
      label: 'Scholar',
      expertise: 1,
      expertiseFrom: ['arcana', 'history', 'investigation', 'medicine', 'nature', 'religion'],
    },
  ],
};

// Ordem Divina (Clérigo) e Ordem Primal (Druida) do PHB 2024: escolha no nível 1.
// Só o Protetor e o Guardião mudam o treinamento; as outras ficam como opção sem efeito aqui.
export interface ClassOrder {
  label: string;
  options: { name: string; grant?: FeatureGrant }[];
}
export const CLASS_ORDERS: Partial<Record<ClassId, ClassOrder>> = {
  cleric: {
    label: 'Divine Order',
    options: [
      { name: 'Protector', grant: { level: 1, label: 'Protector', weapons: [MARTIAL], armor: ['heavy'] } },
      { name: 'Thaumaturge' },
    ],
  },
  druid: {
    label: 'Primal Order',
    options: [
      { name: 'Magician' },
      { name: 'Warden', grant: { level: 1, label: 'Warden', weapons: [MARTIAL], armor: ['medium'] } },
    ],
  },
};

const KNOWLEDGE_SKILLS: Skill[] = ['arcana', 'history', 'nature', 'religion'];
const CLERIC_SKILLS: Skill[] = ['history', 'insight', 'medicine', 'persuasion', 'religion'];

// Por "Nome|LIVRO" da subclasse. O nível é o do livro; subclasse pré-5.5 adaptada ao
// modo compatível só entra no nível da subclasse da classe 5.5 (veja subclassGrants).
export const SUBCLASS_FEATURE_GRANTS: Record<string, FeatureGrant[]> = {
  // ---- PHB 2024 e livros 5.5 ----
  'College of Lore|XPHB': [{ level: 3, label: 'Bonus Proficiencies', grants: { fixed: [], choices: [{ from: ALL_SKILL_KEYS, count: 3 }] } }],
  'College of Valor|XPHB': [{ level: 3, label: 'Martial Training', weapons: [MARTIAL], armor: ['medium', 'shields'] }],
  'College of the Moon|FRHoF': [
    {
      level: 3,
      label: 'Primal Lore',
      grants: { fixed: ['lang:Druidic'], choices: [skillChoice(1, 'animalHandling', 'insight', 'medicine', 'nature', 'perception', 'survival')] },
    },
  ],
  'College of Spirits|RHW': [{ level: 3, label: 'Channeler', grants: fixedGrants('tool:Playing Cards') }],
  'Battle Master|XPHB': [
    {
      level: 3,
      label: 'Student of War',
      grants: {
        fixed: [],
        choices: [
          { from: TOOL_GROUP_KEYS.artisan, count: 1 },
          {
            from: keys('skill', ['acrobatics', 'animalHandling', 'athletics', 'history', 'insight', 'intimidation', 'perception', 'persuasion', 'survival']),
            count: 1,
          },
        ],
      },
    },
  ],
  'Arcane Archer|AU': [{ level: 3, label: 'Arcane Archer Lore', grants: fixedGrants('skill:arcana', 'skill:nature') }],
  'Banneret|FRHoF': [
    {
      level: 3,
      label: 'Knightly Envoy',
      grants: { fixed: [], choices: [{ from: ANY_LANGUAGE_KEYS, count: 1 }, skillChoice(1, 'insight', 'intimidation', 'persuasion', 'performance')] },
    },
  ],
  'Arcana Domain|AU': [{ level: 3, label: 'Student of Arcana', grants: { fixed: [], choices: [skillChoice(1, 'arcana', ...CLERIC_SKILLS)] } }],
  'Knowledge Domain|FRHoF': [
    {
      level: 3,
      label: 'Blessings of Knowledge',
      grants: { fixed: [], choices: [{ from: TOOL_GROUP_KEYS.artisan, count: 1 }, skillChoice(2, ...KNOWLEDGE_SKILLS)] },
      expertise: 2,
      expertiseFrom: KNOWLEDGE_SKILLS,
    },
    { level: 6, label: 'Unfettered Mind', saves: ['int'] },
  ],
  'Warrior of Mercy|XPHB': [{ level: 3, label: 'Implements of Mercy', grants: fixedGrants('skill:insight', 'skill:medicine', 'tool:Herbalism Kit') }],
  'Oath of the Noble Genies|FRHoF': [
    { level: 3, label: "Genie's Splendor", grants: { fixed: [], choices: [skillChoice(1, 'acrobatics', 'intimidation', 'performance', 'persuasion')] } },
  ],
  'Fey Wanderer|XPHB': [
    { level: 3, label: 'Otherworldly Glamour', grants: { fixed: [], choices: [skillChoice(1, 'deception', 'performance', 'persuasion')] } },
  ],
  'Gloom Stalker|XPHB': [{ level: 7, label: 'Iron Mind', saves: ['wis'] }],
  'Assassin|XPHB': [{ level: 3, label: "Assassin's Tools", grants: fixedGrants('tool:Disguise Kit', "tool:Poisoner's Kit") }],
  'Enchanter|AU': [
    { level: 3, label: 'Enchanting Conversationalist', grants: { fixed: [], choices: [skillChoice(1, 'deception', 'intimidation', 'persuasion')] } },
  ],
  'Bladesinger|FRHoF': [
    {
      level: 3,
      label: 'Training in War and Song',
      weapons: ['Armas marciais corpo a corpo sem Duas Mãos nem Pesada'],
      grants: { fixed: [], choices: [skillChoice(1, 'acrobatics', 'athletics', 'performance', 'persuasion')] },
    },
  ],
  'Alchemist|EFA': [{ level: 3, label: 'Tools of the Trade', grants: fixedGrants("tool:Alchemist's Supplies", 'tool:Herbalism Kit') }],
  'Armorer|EFA': [{ level: 3, label: 'Tools of the Trade', armor: ['heavy'], grants: fixedGrants("tool:Smith's Tools") }],
  'Artillerist|EFA': [
    { level: 3, label: 'Tools of the Trade', weapons: ['Armas marciais à distância'], grants: fixedGrants("tool:Woodcarver's Tools") },
  ],
  'Battle Smith|EFA': [{ level: 3, label: 'Battle Ready', weapons: [MARTIAL], grants: fixedGrants("tool:Smith's Tools") }],
  'Cartographer|EFA': [{ level: 3, label: 'Tools of the Trade', grants: fixedGrants("tool:Calligrapher's Supplies", "tool:Cartographer's Tools") }],
  'Reanimator|RHW': [{ level: 3, label: "Reanimator's Skill Set", grants: fixedGrants("tool:Alchemist's Supplies") }],

  // ---- PHB 2014 e livros antigos (também valem adaptadas no modo compatível) ----
  'College of Lore|PHB': [{ level: 3, label: 'Bonus Proficiencies', grants: { fixed: [], choices: [{ from: ALL_SKILL_KEYS, count: 3 }] } }],
  'College of Valor|PHB': [{ level: 3, label: 'Bonus Proficiencies', weapons: [MARTIAL], armor: ['medium', 'shields'] }],
  'College of Swords|XGE': [{ level: 3, label: 'Bonus Proficiencies', weapons: ['Cimitarra'], armor: ['medium'] }],
  'Battle Master|PHB': [{ level: 3, label: 'Student of War', grants: { fixed: [], choices: [{ from: TOOL_GROUP_KEYS.artisan, count: 1 }] } }],
  'Arcane Archer|XGE': [{ level: 3, label: 'Arcane Archer Lore', grants: { fixed: [], choices: [skillChoice(1, 'arcana', 'nature')] } }],
  // Cavaleiro e Samurai: uma perícia da lista ou um idioma.
  'Cavalier|XGE': [
    {
      level: 3,
      label: 'Bonus Proficiency',
      grants: { fixed: [], choices: [{ from: [...keys('skill', ['animalHandling', 'history', 'insight', 'performance', 'persuasion']), ...ANY_LANGUAGE_KEYS], count: 1 }] },
    },
  ],
  'Samurai|XGE': [
    {
      level: 3,
      label: 'Bonus Proficiency',
      grants: { fixed: [], choices: [{ from: [...keys('skill', ['history', 'insight', 'performance', 'persuasion']), ...ANY_LANGUAGE_KEYS], count: 1 }] },
    },
    { level: 7, label: 'Elegant Courtier', saves: ['wis'] },
  ],
  'Purple Dragon Knight (Banneret)|SCAG': [{ level: 7, label: 'Royal Envoy', grants: fixedGrants('skill:persuasion'), expertise: 1, expertiseFrom: ['persuasion'] }],
  'Rune Knight|TCE': [{ level: 3, label: 'Bonus Proficiencies', grants: fixedGrants("tool:Smith's Tools", 'lang:Giant') }],
  'Assassin|PHB': [{ level: 3, label: 'Bonus Proficiencies', grants: { fixed: ['tool:Disguise Kit', "tool:Poisoner's Kit"], choices: [] } }],
  'Mastermind|XGE': [
    {
      level: 3,
      label: 'Master of Intrigue',
      grants: { fixed: ['tool:Disguise Kit', 'tool:Forgery Kit'], choices: [{ from: TOOL_GROUP_KEYS.gaming, count: 1 }, { from: ANY_LANGUAGE_KEYS, count: 2 }] },
    },
  ],
  'Scout|XGE': [{ level: 3, label: 'Survivalist', grants: fixedGrants('skill:nature', 'skill:survival'), expertise: 2, expertiseFrom: ['nature', 'survival'] }],
  'Knowledge Domain|PHB': [
    {
      level: 1,
      label: 'Blessings of Knowledge',
      grants: { fixed: [], choices: [{ from: ANY_LANGUAGE_KEYS, count: 2 }, { from: keys('skill', KNOWLEDGE_SKILLS), count: 2 }] },
      expertise: 2,
      expertiseFrom: KNOWLEDGE_SKILLS,
    },
  ],
  // Homebrew (homebrew.ts): Ferramentas de Pedreiro; se já tiver, a repetida vira escolha livre.
  'Caravaneer|PoTavern': [{ level: 3, label: 'Tool Proficiency', grants: { fixed: ["tool:Mason's Tools"], choices: [] } }],
  'Nature Domain|PHB': [
    { level: 1, label: 'Acolyte of Nature', grants: { fixed: [], choices: [{ from: keys('skill', ['animalHandling', 'nature', 'survival']), count: 1 }] } },
    { level: 1, label: 'Bonus Proficiency', armor: ['heavy'] },
  ],
  'Life Domain|PHB': [{ level: 1, label: 'Bonus Proficiency', armor: ['heavy'] }],
  'Tempest Domain|PHB': [{ level: 1, label: 'Bonus Proficiencies', weapons: [MARTIAL], armor: ['heavy'] }],
  'War Domain|PHB': [{ level: 1, label: 'Bonus Proficiencies', weapons: [MARTIAL], armor: ['heavy'] }],
  'Death Domain|DMG': [{ level: 1, label: 'Bonus Proficiency', weapons: [MARTIAL] }],
  'Arcana Domain|SCAG': [{ level: 1, label: 'Arcane Initiate', grants: fixedGrants('skill:arcana') }],
  'Forge Domain|XGE': [{ level: 1, label: 'Bonus Proficiency', armor: ['heavy'], grants: fixedGrants("tool:Smith's Tools") }],
  'Order Domain|TCE': [
    { level: 1, label: 'Bonus Proficiencies', armor: ['heavy'], grants: { fixed: [], choices: [skillChoice(1, 'intimidation', 'persuasion')] } },
  ],
  'Peace Domain|TCE': [{ level: 1, label: 'Implement of Peace', grants: { fixed: [], choices: [skillChoice(1, 'insight', 'performance', 'persuasion')] } }],
  'Twilight Domain|TCE': [{ level: 1, label: 'Bonus Proficiencies', weapons: [MARTIAL], armor: ['heavy'] }],
  'Solidarity Domain (PSA)|PSA': [{ level: 1, label: 'Bonus Proficiency', armor: ['heavy'] }],
  'Strength Domain (PSA)|PSA': [
    {
      level: 1,
      label: 'Acolyte of Strength',
      armor: ['heavy'],
      grants: { fixed: [], choices: [skillChoice(1, 'animalHandling', 'athletics', 'nature', 'survival')] },
    },
  ],
  'Zeal Domain (PSA)|PSA': [{ level: 1, label: 'Bonus Proficiencies', weapons: [MARTIAL], armor: ['heavy'] }],
  'Circle of the Shepherd|XGE': [{ level: 2, label: 'Speech of the Woods', grants: fixedGrants('lang:Sylvan') }],
  'Path of the Giant|BGG': [{ level: 3, label: 'Giant Power', grants: fixedGrants('lang:Giant') }],
  'Way of Mercy|TCE': [{ level: 3, label: 'Implements of Mercy', grants: fixedGrants('skill:insight', 'skill:medicine', 'tool:Herbalism Kit') }],
  'Way of the Drunken Master|XGE': [{ level: 3, label: 'Bonus Proficiencies', grants: fixedGrants('skill:performance', "tool:Brewer's Supplies") }],
  'Way of the Kensei|XGE': [
    {
      level: 3,
      label: 'Path of the Kensei',
      weapons: ['Armas kensei à escolha (uma corpo a corpo e uma à distância)'],
      grants: { fixed: [], choices: [{ from: ["tool:Calligrapher's Supplies", "tool:Painter's Supplies"], count: 1 }] },
    },
  ],
  'Way of the Ascendant Dragon|FTD': [{ level: 3, label: 'Draconic Disciple', grants: fixedGrants('lang:Draconic') }],
  'Drakewarden|FTD': [{ level: 3, label: 'Draconic Gift', grants: fixedGrants('lang:Draconic') }],
  'Fey Wanderer|TCE': [
    { level: 3, label: 'Otherworldly Glamour', grants: { fixed: [], choices: [skillChoice(1, 'deception', 'performance', 'persuasion')] } },
  ],
  'Gloom Stalker|XGE': [{ level: 7, label: 'Iron Mind', saves: ['wis'] }],
  'Draconic Bloodline|PHB': [{ level: 1, label: 'Dragon Ancestor', grants: fixedGrants('lang:Draconic') }],
  'Storm Sorcery|XGE': [{ level: 1, label: 'Wind Speaker', grants: fixedGrants('lang:Primordial') }],
  'The Hexblade|XGE': [{ level: 1, label: 'Hex Warrior', weapons: [MARTIAL], armor: ['medium', 'shields'] }],
  'Bladesinging|TCE': [
    {
      level: 2,
      label: 'Training in War and Song',
      weapons: ['Uma arma corpo a corpo de uma mão à escolha'],
      armor: ['light'],
      grants: fixedGrants('skill:performance'),
    },
  ],
  'Alchemist|TCE': [{ level: 3, label: 'Tool Proficiency', grants: fixedGrants("tool:Alchemist's Supplies") }],
  'Armorer|TCE': [{ level: 3, label: 'Tools of the Trade', armor: ['heavy'], grants: fixedGrants("tool:Smith's Tools") }],
  'Artillerist|TCE': [{ level: 3, label: 'Tool Proficiency', grants: fixedGrants("tool:Woodcarver's Tools") }],
  'Battle Smith|TCE': [{ level: 3, label: 'Battle Ready', weapons: [MARTIAL], grants: fixedGrants("tool:Smith's Tools") }],
};

// Nível em que a característica da subclasse entra: no modo compatível, a subclasse
// pré-5.5 só começa no nível de subclasse da classe 5.5 (Lâmina Maldita no 3, não no 1).
export function subclassGrants(sub: string | undefined, subclassLevel: number): FeatureGrant[] {
  return ((sub && SUBCLASS_FEATURE_GRANTS[sub]) || []).map((f) => ({ ...f, level: Math.max(f.level, subclassLevel) }));
}

// PHB 2014: Especialização do Bardo nos níveis 3 e 10, Gíria de Ladrão sem idioma extra,
// Inimigo Favorito com um idioma a cada inimigo (níveis 1, 6 e 14) e sem Erudito.
export const CLASS_FEATURE_GRANTS_2014: Partial<Record<ClassId, FeatureGrant[]>> = {
  bard: [
    { level: 3, label: 'Expertise', expertise: 2 },
    { level: 10, label: 'Expertise', expertise: 2 },
  ],
  druid: [{ level: 1, label: 'Druidic', grants: { fixed: ['lang:Druidic'], choices: [] } }],
  monk: [{ level: 14, label: 'Diamond Soul', saves: ALL_SAVES }],
  ranger: [1, 6, 14].map((level) => ({ level, label: 'Favored Enemy', grants: { fixed: [], choices: [{ from: ANY_LANGUAGE_KEYS, count: 1 }] } })),
  rogue: [
    { level: 1, label: 'Expertise', expertise: 2 },
    { level: 1, label: "Thieves' Cant", grants: { fixed: ["lang:Thieves' Cant"], choices: [] } },
    { level: 6, label: 'Expertise', expertise: 2 },
    { level: 15, label: 'Slippery Mind', saves: ['wis'] },
  ],
};

// ---- Modo sem catálogo (listas do PHB 2024) ----

const g = (fixed: string[], ...choices: GrantChoice[]): GrantSet => ({ fixed, choices });
export const CLASS_TOOL_GRANTS: Partial<Record<ClassId, GrantSet>> = {
  bard: g([], { from: TOOL_GROUP_KEYS.music, count: 3 }),
  druid: g(['tool:Herbalism Kit']),
  monk: g([], { from: [...TOOL_GROUP_KEYS.artisan, ...TOOL_GROUP_KEYS.music], count: 1 }),
  rogue: g(["tool:Thieves' Tools"]),
  artificer: g(["tool:Thieves' Tools", "tool:Tinker's Tools"], { from: TOOL_GROUP_KEYS.artisan, count: 1 }),
};

// Antecedentes do PHB 2024 pelo nome em português: ferramenta e talento de origem.
export const BACKGROUND_ORIGIN: Record<string, { tools: GrantSet; feat: string }> = {
  Acólito: { tools: g(["tool:Calligrapher's Supplies"]), feat: 'Magic Initiate (Cleric)' },
  Artesão: { tools: g([], { from: TOOL_GROUP_KEYS.artisan, count: 1 }), feat: 'Crafter' },
  Charlatão: { tools: g(['tool:Forgery Kit']), feat: 'Skilled' },
  Criminoso: { tools: g(["tool:Thieves' Tools"]), feat: 'Alert' },
  Animador: { tools: g([], { from: TOOL_GROUP_KEYS.music, count: 1 }), feat: 'Musician' },
  Fazendeiro: { tools: g(["tool:Carpenter's Tools"]), feat: 'Tough' },
  Guarda: { tools: g([], { from: TOOL_GROUP_KEYS.gaming, count: 1 }), feat: 'Alert' },
  Guia: { tools: g(["tool:Cartographer's Tools"]), feat: 'Magic Initiate (Druid)' },
  Eremita: { tools: g(['tool:Herbalism Kit']), feat: 'Healer' },
  Mercador: { tools: g(["tool:Navigator's Tools"]), feat: 'Lucky' },
  Nobre: { tools: g([], { from: TOOL_GROUP_KEYS.gaming, count: 1 }), feat: 'Skilled' },
  Sábio: { tools: g(["tool:Calligrapher's Supplies"]), feat: 'Magic Initiate (Wizard)' },
  Marinheiro: { tools: g(["tool:Navigator's Tools"]), feat: 'Tavern Brawler' },
  Escriba: { tools: g(["tool:Calligrapher's Supplies"]), feat: 'Skilled' },
  Soldado: { tools: g([], { from: TOOL_GROUP_KEYS.gaming, count: 1 }), feat: 'Savage Attacker' },
  Andarilho: { tools: g(["tool:Thieves' Tools"]), feat: 'Lucky' },
};

// Todo personagem 5.5 sabe Comum e mais dois idiomas padrão.
export const ORIGIN_LANGUAGES: GrantSet = g(['lang:Common'], { from: STANDARD_LANGUAGE_KEYS.filter((k) => k !== 'lang:Common'), count: 2 });

// Treinamento de armas e armaduras das classes (PHB 2024), para o modo sem catálogo.
type Armor = { light: boolean; medium: boolean; heavy: boolean; shields: boolean };
const armor = (light: boolean, medium: boolean, heavy: boolean, shields: boolean): Armor => ({ light, medium, heavy, shields });
export const CLASS_TRAINING: Record<ClassId, { weapons: string; armor: Armor }> = {
  barbarian: { weapons: 'Armas simples, Armas marciais', armor: armor(true, true, false, true) },
  bard: { weapons: 'Armas simples', armor: armor(true, false, false, false) },
  cleric: { weapons: 'Armas simples', armor: armor(true, true, false, true) },
  druid: { weapons: 'Armas simples', armor: armor(true, false, false, true) },
  fighter: { weapons: 'Armas simples, Armas marciais', armor: armor(true, true, true, true) },
  monk: { weapons: 'Armas simples, Armas marciais com a propriedade Leve', armor: armor(false, false, false, false) },
  paladin: { weapons: 'Armas simples, Armas marciais', armor: armor(true, true, true, true) },
  ranger: { weapons: 'Armas simples, Armas marciais', armor: armor(true, true, false, true) },
  rogue: { weapons: 'Armas simples, Armas marciais com a propriedade Acuidade ou Leve', armor: armor(true, false, false, false) },
  sorcerer: { weapons: 'Armas simples', armor: armor(false, false, false, false) },
  warlock: { weapons: 'Armas simples', armor: armor(true, false, false, false) },
  wizard: { weapons: 'Armas simples', armor: armor(false, false, false, false) },
  artificer: { weapons: 'Armas simples', armor: armor(true, true, false, true) },
};
