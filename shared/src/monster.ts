import { z } from 'zod';
import { ABILITIES, EDITION_KEYS, SKILL_KEYS, type Ability, type Edition, type Skill } from './data';
import { abilityModifier } from './rules';

// Ficha de monstro (statblock 5.5e) como documento JSON versionado, no mesmo
// estilo da ficha de personagem. Guardamos o que o statblock mostra; valores
// derivados (modificadores, bônus de proficiência, XP) vêm de deriveMonster.

export const SIZES = ['T', 'S', 'M', 'L', 'H', 'G'] as const;
export type Size = (typeof SIZES)[number];
export const SIZE_NAMES: Record<Size, string> = {
  T: 'Miúdo',
  S: 'Pequeno',
  M: 'Médio',
  L: 'Grande',
  H: 'Enorme',
  G: 'Imenso',
};

export const CR_VALUES = ['0', '1/8', '1/4', '1/2', ...Array.from({ length: 30 }, (_, i) => String(i + 1))] as const;

// XP por Nível de Desafio (mesma tabela no Monster Manual 2024).
const CR_XP: Record<string, number> = {
  '0': 10, '1/8': 25, '1/4': 50, '1/2': 100, '1': 200, '2': 450, '3': 700, '4': 1100, '5': 1800,
  '6': 2300, '7': 2900, '8': 3900, '9': 5000, '10': 5900, '11': 7200, '12': 8400, '13': 10000,
  '14': 11500, '15': 13000, '16': 15000, '17': 18000, '18': 20000, '19': 22000, '20': 25000,
  '21': 33000, '22': 41000, '23': 50000, '24': 62000, '25': 75000, '26': 90000, '27': 105000,
  '28': 120000, '29': 135000, '30': 155000,
};

export const crToNumber = (cr: string) => (cr.includes('/') ? 1 / Number(cr.split('/')[1]) : Number(cr));
export const crXp = (cr: string) => CR_XP[cr] ?? 0;
// ND 0-4: +2, 5-8: +3 ... 29-30: +9.
export const crProficiencyBonus = (cr: string) => 2 + Math.floor((Math.max(1, Math.ceil(crToNumber(cr))) - 1) / 4);

const abilityScores = z.object(
  Object.fromEntries(ABILITIES.map((a) => [a, z.number().int().min(1).max(30)])) as Record<Ability, z.ZodNumber>,
);

// Traço, ação, reação... O texto pode conter "+5" de ataque e dados ("2d6 + 3"), que a tela torna roláveis.
export const monsterEntrySchema = z.object({
  id: z.string(),
  name: z.string().max(200),
  text: z.string().max(20000).default(''),
});
export type MonsterEntry = z.infer<typeof monsterEntrySchema>;

const speedValue = z.number().int().min(0).max(1000).default(0);
const bonus = z.number().int().min(-20).max(50);

export const monsterSchema = z.object({
  schemaVersion: z.literal(1),
  // Edição da mesa em que o monstro é usado (não a do livro: um monstro do MM 2014
  // ajustado para a 5.5 é '55'). Monstros antigos são 5.5.
  edition: z.enum(EDITION_KEYS as [Edition, ...Edition[]]).default('55'),
  name: z.string().min(1).max(120),
  size: z.array(z.enum(SIZES)).min(1).max(6).default(['M']), // alguns são "Médio ou Pequeno"
  type: z.string().max(200).default('Humanoide'),
  alignment: z.string().max(120).default(''),
  ac: z.number().int().min(0).max(50),
  acNote: z.string().max(300).default(''), // "armadura natural", "18 com escudo"...
  hp: z.object({
    average: z.number().int().min(0).max(10000),
    formula: z.string().max(300).default(''), // "12d8 + 12"
  }),
  speed: z
    .object({
      walk: speedValue,
      fly: speedValue,
      swim: speedValue,
      climb: speedValue,
      burrow: speedValue,
      hover: z.boolean().default(false),
      note: z.string().max(300).default(''),
    })
    .default({ walk: 30, fly: 0, swim: 0, climb: 0, burrow: 0, hover: false, note: '' }),
  // Sobrescreve a iniciativa (padrão: mod. DES). No MM 2024 alguns somam a proficiência.
  initiativeBonus: bonus.optional(),
  abilities: abilityScores,
  // Bônus totais como aparecem no statblock (só os que diferem do modificador).
  saves: z.partialRecord(z.enum(ABILITIES), bonus).default({}),
  skills: z.partialRecord(z.enum(SKILL_KEYS as [Skill, ...Skill[]]), bonus).default({}),
  vulnerabilities: z.string().max(500).default(''),
  resistances: z.string().max(500).default(''),
  immunities: z.string().max(500).default(''), // dano e condições, como no statblock 2024
  senses: z.string().max(500).default(''),
  passivePerception: z.number().int().min(0).max(60).optional(), // padrão: 10 + Percepção
  languages: z.string().max(500).default(''),
  gear: z.string().max(500).default(''),
  cr: z.enum(CR_VALUES).default('1'),
  crNote: z.string().max(200).default(''), // "XP 20.000 no covil"
  traits: z.array(monsterEntrySchema).max(100).default([]),
  actions: z.array(monsterEntrySchema).max(100).default([]),
  bonusActions: z.array(monsterEntrySchema).max(100).default([]),
  reactions: z.array(monsterEntrySchema).max(100).default([]),
  legendaryActions: z.array(monsterEntrySchema).max(100).default([]),
  legendaryUses: z.number().int().min(0).max(20).default(3),
  legendaryIntro: z.string().max(2000).default(''),
  notes: z.string().max(10000).default(''),
  // Retrato (URL http/https). Sem o campo, monstros do 5etools usam o token do livro;
  // vazio desliga a imagem.
  image: z
    .string()
    .max(500)
    .regex(/^(https?:\/\/\S+)?$/, 'A imagem precisa ser um endereço http ou https.')
    .optional(),
  // De onde veio: criado no app ou importado (ex.: 5etools, livro XMM, p. 142).
  origin: z
    .object({
      kind: z.enum(['custom', '5etools']),
      source: z.string().max(40).default(''),
      page: z.number().int().optional(),
    })
    .default({ kind: 'custom', source: '' }),
});

export type Monster = z.infer<typeof monsterSchema>;

// Imagens do 5etools: o espelho do repositório de imagens, servido pelo jsDelivr. Os
// tokens seguem o nome do monstro em ASCII e sem aspas (Parser.nameToTokenName do 5etools):
// "Môrgæn" → AI/Morgaen.webp. As imagens são arte da WotC e outras editoras; o app só
// aponta para elas, como os dados do 5etools.
export const FIVETOOLS_IMG_URL = 'https://cdn.jsdelivr.net/gh/5etools-mirror-3/5etools-img@main';

const tokenName = (name: string) =>
  name
    .replace(/[æÆœŒß]/g, (c) => ({ æ: 'ae', Æ: 'AE', œ: 'oe', Œ: 'OE', ß: 'ss' })[c]!)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/"/g, '');

export const fivetoolsTokenUrl = (name: string, source: string) =>
  `${FIVETOOLS_IMG_URL}/bestiary/tokens/${encodeURIComponent(source)}/${encodeURIComponent(tokenName(name))}.webp`;

// Imagem a mostrar ('' = nenhuma). Monstros importados antes do campo existir usam o
// token pelo nome; se ele foi renomeado, a imagem não carrega e o app mostra a inicial.
export function monsterImage(m: Pick<Monster, 'name' | 'image' | 'origin'>): string {
  if (m.image !== undefined) return m.image;
  return m.origin.kind === '5etools' && m.origin.source ? fivetoolsTokenUrl(m.name, m.origin.source) : '';
}

export const MONSTER_SECTIONS = [
  ['traits', 'Traços'],
  ['actions', 'Ações'],
  ['bonusActions', 'Ações bônus'],
  ['reactions', 'Reações'],
  ['legendaryActions', 'Ações lendárias'],
] as const;

export function newMonster(name = 'Novo monstro', edition: Edition = '55'): Monster {
  return monsterSchema.parse({
    schemaVersion: 1,
    edition,
    name,
    ac: 12,
    hp: { average: 9, formula: '2d8' },
    abilities: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 },
    cr: '1/4',
  });
}

export interface DerivedMonster {
  proficiencyBonus: number;
  xp: number;
  modifiers: Record<Ability, number>;
  saves: Record<Ability, { bonus: number; proficient: boolean }>;
  skills: { skill: Skill; bonus: number }[];
  initiative: number;
  initiativeScore: number; // 2024: "Iniciativa +2 (12)"
  passivePerception: number;
}

// Mesma ideia de deriveStats: a iniciativa e o combate vão usar estes valores.
export function deriveMonster(m: Monster): DerivedMonster {
  const modifiers = Object.fromEntries(ABILITIES.map((a) => [a, abilityModifier(m.abilities[a])])) as Record<
    Ability,
    number
  >;
  const saves = Object.fromEntries(
    ABILITIES.map((a) => {
      const b = m.saves[a];
      return [a, { bonus: b ?? modifiers[a], proficient: b !== undefined }];
    }),
  ) as DerivedMonster['saves'];
  const initiative = m.initiativeBonus ?? modifiers.dex;
  return {
    proficiencyBonus: crProficiencyBonus(m.cr),
    xp: crXp(m.cr),
    modifiers,
    saves,
    skills: SKILL_KEYS.filter((s) => m.skills[s] !== undefined).map((s) => ({ skill: s, bonus: m.skills[s]! })),
    initiative,
    initiativeScore: 10 + initiative,
    passivePerception: m.passivePerception ?? 10 + (m.skills.perception ?? modifiers.wis),
  };
}

const formatSpeed = (n: number) => `${n} pés`;

export function speedLabel(m: Monster): string {
  const s = m.speed;
  const parts = [formatSpeed(s.walk)];
  if (s.burrow) parts.push(`escavação ${formatSpeed(s.burrow)}`);
  if (s.climb) parts.push(`escalada ${formatSpeed(s.climb)}`);
  if (s.fly) parts.push(`voo ${formatSpeed(s.fly)}${s.hover ? ' (pairar)' : ''}`);
  if (s.swim) parts.push(`natação ${formatSpeed(s.swim)}`);
  if (s.note) parts.push(s.note);
  return parts.join(', ');
}

export const sizeLabel = (m: Pick<Monster, 'size'>) => m.size.map((s) => SIZE_NAMES[s]).join(' ou ');

// ---- Dados ----

// Rola fórmulas como "2d6 + 1d4 + 3". Retorna null se o texto não for uma fórmula.
export interface DiceRoll {
  total: number;
  detail: string; // "2d6 (3, 5) + 3"
}

const DICE_TERM = /^(\d*)d(\d+)$/i;

export function rollDice(formula: string, rng: () => number = Math.random): DiceRoll | null {
  const terms = formula.replace(/[−–]/g, '-').replace(/\s+/g, '').match(/[+-]?[^+-]+/g);
  if (!terms) return null;
  let total = 0;
  const detail: string[] = [];
  for (const raw of terms) {
    const sign = raw.startsWith('-') ? -1 : 1;
    const term = raw.replace(/^[+-]/, '');
    const dice = DICE_TERM.exec(term);
    const op = detail.length ? (sign < 0 ? ' - ' : ' + ') : sign < 0 ? '-' : '';
    if (dice) {
      const count = Number(dice[1] || 1);
      const sides = Number(dice[2]);
      if (count > 100 || sides < 1 || sides > 1000) return null;
      const rolls = Array.from({ length: count }, () => 1 + Math.floor(rng() * sides));
      total += sign * rolls.reduce((a, b) => a + b, 0);
      detail.push(`${op}${count}d${sides} (${rolls.join(', ')})`);
    } else if (/^\d+$/.test(term)) {
      total += sign * Number(term);
      detail.push(`${op}${term}`);
    } else return null;
  }
  return { total, detail: detail.join('') };
}

// Cada dado de uma rolagem, a partir do detalhe ("2d6 (3, 5) + 3" → d6 3, d6 5).
export function rolledDice(roll: DiceRoll): { sides: number; value: number }[] {
  return [...roll.detail.matchAll(/\d+d(\d+) \(([^)]*)\)/g)].flatMap(([, sides, values]) =>
    values.split(', ').map((v) => ({ sides: Number(sides), value: Number(v) })),
  );
}

// Média de uma fórmula ("2d8 + 2" → 11), para preencher PV.
export function averageDice(formula: string): number | null {
  const terms = formula.replace(/[−–]/g, '-').replace(/\s+/g, '').match(/[+-]?[^+-]+/g);
  if (!terms) return null;
  let total = 0;
  for (const raw of terms) {
    const sign = raw.startsWith('-') ? -1 : 1;
    const term = raw.replace(/^[+-]/, '');
    const dice = DICE_TERM.exec(term);
    if (dice) total += (sign * Number(dice[1] || 1) * (Number(dice[2]) + 1)) / 2;
    else if (/^\d+$/.test(term)) total += sign * Number(term);
    else return null;
  }
  return Math.floor(total);
}

// Divide o texto de uma ação em pedaços, marcando bônus de ataque e dados
// roláveis. Entende o formato do 5etools convertido ("Melee Attack Roll: +4",
// "+4 to hit", "5 (1d6 + 2)") e o equivalente em português.
export type TextPart = { text: string } | { attack: number; text: string } | { dice: string; text: string };

const ROLLABLE =
  /((?:Attack Roll|Attack|Ataque|Jogada de Ataque)[^:\n.]{0,30}:\s*)([+\-−]\d+)|([+\-−]\d+)(?=\s+(?:to hit|para acertar))|(\b\d*d\d+(?:\s*[+\-−]\s*\d+\b)*)/gi;

export function splitRollable(text: string): TextPart[] {
  const out: TextPart[] = [];
  let last = 0;
  for (const m of text.matchAll(ROLLABLE)) {
    let start = m.index;
    if (m[1] !== undefined) start += m[1].length;
    const token = m[2] ?? m[3] ?? m[4];
    if (start > last) out.push({ text: text.slice(last, start) });
    if (m[4] !== undefined) out.push({ dice: token, text: token });
    else out.push({ attack: Number(token.replace('−', '-')), text: token });
    last = start + token.length;
  }
  if (last < text.length) out.push({ text: text.slice(last) });
  return out;
}
