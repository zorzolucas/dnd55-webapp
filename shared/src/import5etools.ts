import { ABILITIES, CONDITIONS, SKILLS, type Ability, type Edition, type Skill } from './data';
import { abilityModifier, formatModifier } from './rules';
import { isPre55 } from './catalog5etools';
import { CR_VALUES, SIZES, SIZE_NAMES, crProficiencyBonus, fivetoolsTokenUrl, monsterSchema, type Monster, type MonsterEntry } from './monster';

// Converte monstros no formato JSON do 5etools (bestiary-*.json, homebrew ou
// um único monstro copiado do site) para o nosso schema. Os textos continuam
// no idioma de origem; nomes de regras (tamanho, tipo, dano, condições) são
// traduzidos. Tags como {@hit 5} e {@damage 1d6 + 2} viram texto simples que a
// tela volta a tornar rolável.

export interface ImportResult {
  monsters: Monster[];
  adjusted: number; // monstros pré-5.5 com ataques, CDs e dano ajustados
  errors: { name: string; error: string }[];
  warnings: { name: string; warning: string }[];
}

type Json = any;

const ABILITY_EN: Record<Ability, string> = {
  str: 'Strength',
  dex: 'Dexterity',
  con: 'Constitution',
  int: 'Intelligence',
  wis: 'Wisdom',
  cha: 'Charisma',
};

export const MONSTER_TYPE_NAMES: Record<string, [string, string]> = {
  aberration: ['Aberração', 'Aberrações'],
  beast: ['Fera', 'Feras'],
  celestial: ['Celestial', 'Celestiais'],
  construct: ['Constructo', 'Constructos'],
  dragon: ['Dragão', 'Dragões'],
  elemental: ['Elemental', 'Elementais'],
  fey: ['Fada', 'Fadas'],
  fiend: ['Corruptor', 'Corruptores'],
  giant: ['Gigante', 'Gigantes'],
  humanoid: ['Humanoide', 'Humanoides'],
  monstrosity: ['Monstruosidade', 'Monstruosidades'],
  ooze: ['Limo', 'Limos'],
  plant: ['Planta', 'Plantas'],
  undead: ['Morto-vivo', 'Mortos-vivos'],
};

const DAMAGE_NAMES: Record<string, string> = {
  acid: 'Ácido',
  bludgeoning: 'Concussão',
  cold: 'Frio',
  fire: 'Fogo',
  force: 'Energia',
  lightning: 'Elétrico',
  necrotic: 'Necrótico',
  piercing: 'Perfurante',
  poison: 'Veneno',
  psychic: 'Psíquico',
  radiant: 'Radiante',
  slashing: 'Cortante',
  thunder: 'Trovejante',
};

const ALIGN: Record<string, string> = { L: 'Leal', C: 'Caótico', G: 'Bom', E: 'Mau', N: 'Neutro', NX: 'Neutro', NY: 'Neutro' };

const SKILL_BY_NAME: Record<string, Skill> = Object.fromEntries(
  (Object.keys(SKILLS) as Skill[]).map((k) => [k.replace(/[A-Z]/g, (c) => ` ${c.toLowerCase()}`), k]),
);

// ---- Tags {@...} ----

const ATK: Record<string, string> = {
  mw: 'Melee Weapon Attack:',
  rw: 'Ranged Weapon Attack:',
  'mw,rw': 'Melee or Ranged Weapon Attack:',
  ms: 'Melee Spell Attack:',
  rs: 'Ranged Spell Attack:',
  'ms,rs': 'Melee or Ranged Spell Attack:',
  m: 'Melee Attack Roll:',
  r: 'Ranged Attack Roll:',
  'm,r': 'Melee or Ranged Attack Roll:',
};

function renderTag(tag: string, body: string): string {
  const parts = body.split('|');
  const first = parts[0].trim();
  switch (tag) {
    case 'atk':
    case 'atkr':
      return ATK[first.replace(/\s/g, '')] ?? 'Attack:';
    case 'hit':
      return formatModifier(Number(first));
    case 'h':
      return 'Hit: ';
    case 'hom':
      return 'Hit or Miss: ';
    case 'dc':
      return `DC ${parts[1] || first}`;
    case 'recharge':
      return !first || first === '6' ? '(Recharge 6)' : `(Recharge ${first}–6)`;
    case 'actSave':
      return `${ABILITY_EN[first as Ability] ?? first} Saving Throw:`;
    case 'actSaveFail':
      return first ? `Failure by ${first} or More:` : 'Failure:';
    case 'actSaveFailBy':
      return `Failure by ${first} or More:`;
    case 'actSaveSuccess':
      return 'Success:';
    case 'actSaveSuccessOrFail':
      return 'Failure or Success:';
    case 'actTrigger':
      return 'Trigger:';
    case 'actResponse':
      return 'Response:';
    case 'hitYourSpellAttack':
      return first || 'your spell attack modifier';
    case 'chance':
      return parts[1] || `${first} percent`;
    case 'damage':
    case 'dice':
    case 'autodice':
      return parts[1] || first;
    case 'd20':
      return parts[1] || formatModifier(Number(first));
    case 'scaledice':
    case 'scaledamage':
      return parts[parts.length - 1];
    case 'b':
    case 'bold':
    case 'i':
    case 'italic':
    case 'u':
    case 'underline':
    case 's':
    case 'strike':
    case 'note':
    case 'tip':
      return body;
    case 'quickref':
      return parts[4] || first;
    case 'filter':
    case 'book':
    case 'adventure':
      return first;
    default:
      // {@spell fireball|XPHB|Bola de Fogo}: o terceiro pedaço, quando existe, é o texto exibido.
      return parts[2] || first;
  }
}

export function stripTags(text: string): string {
  let out = String(text);
  // De dentro para fora, para tags aninhadas.
  for (let i = 0; i < 10 && out.includes('{@'); i++) {
    out = out.replace(/\{@(\w+)(?:\s([^{}]*))?\}/g, (_, tag: string, body = '') => renderTag(tag, body));
  }
  return out;
}

// ---- Entradas (parágrafos, listas, itens) ----

// `hook` trata tipos de entrada extras (ex.: referências a características de classe);
// devolve undefined para cair no tratamento padrão.
export type EntryHook = (e: Json) => string | undefined;

export function entriesToText(entries: Json, hook?: EntryHook): string {
  const list = Array.isArray(entries) ? entries : entries == null ? [] : [entries];
  return list
    .map((e) => entryToText(e, hook))
    .filter(Boolean)
    .join('\n\n');
}

function entryToText(e: Json, hook?: EntryHook): string {
  if (e == null) return '';
  if (typeof e === 'string' || typeof e === 'number') return stripTags(String(e));
  if (Array.isArray(e)) return entriesToText(e, hook);
  const custom = hook?.(e);
  if (custom !== undefined) return custom;
  switch (e.type) {
    case 'list':
      return (e.items ?? []).map((it: Json) => `• ${entryToText(it, hook).replace(/\n\n/g, ' ')}`).join('\n');
    case 'item':
    case 'itemSub':
    case 'itemSpell': {
      const body = entryToText(e.entry ?? e.entries, hook);
      return e.name ? `${stripTags(e.name)} ${body}` : body;
    }
    case 'table':
      return [
        e.caption ? stripTags(e.caption) : '',
        (e.colLabels ?? []).map(stripTags).join(' | '),
        ...(e.rows ?? []).map((r: Json) =>
          (Array.isArray(r) ? r : (r?.row ?? [])).map((c: Json) => entryToText(c, hook)).join(' | '),
        ),
      ]
        .filter(Boolean)
        .join('\n');
    default: {
      const body = entriesToText(e.entries ?? e.entry ?? e.items, hook);
      return e.name ? `${stripTags(e.name)}. ${body}` : body;
    }
  }
}

let idSeq = 0;
const entryId = () => `e${Date.now().toString(36)}${(idSeq++).toString(36)}`;

const toEntries = (list: Json): MonsterEntry[] =>
  (Array.isArray(list) ? list : []).map((x) => ({
    id: entryId(),
    name: stripTags(x?.name ?? ''),
    text: entriesToText(x?.entries ?? x?.entry),
  }));

// ---- Conjuração ----

const ordinal = (n: number) => (n === 1 ? '1st' : n === 2 ? '2nd' : n === 3 ? '3rd' : `${n}th`);

function spellLines(sc: Json): string[] {
  const hidden: string[] = sc.hidden ?? [];
  const lines: string[] = [];
  const list = (spells: Json[]) => spells.map((s) => stripTags(typeof s === 'string' ? s : (s?.entry ?? ''))).join(', ');
  const perPeriod = (key: string, label: string) => {
    if (!sc[key] || hidden.includes(key)) return;
    for (const [k, spells] of Object.entries<Json[]>(sc[key])) {
      const each = k.endsWith('e');
      lines.push(`${parseInt(k, 10)}/${label}${each ? ' Each' : ''}: ${list(spells)}`);
    }
  };
  if (sc.will && !hidden.includes('will')) lines.push(`At Will: ${list(sc.will)}`);
  perPeriod('daily', 'Day');
  perPeriod('rest', 'Rest');
  perPeriod('restLong', 'Long Rest');
  perPeriod('weekly', 'Week');
  perPeriod('monthly', 'Month');
  perPeriod('yearly', 'Year');
  if (sc.recharge && !hidden.includes('recharge')) {
    for (const [k, spells] of Object.entries<Json[]>(sc.recharge)) lines.push(`Recharge ${k}–6: ${list(spells)}`);
  }
  if (sc.legendary && !hidden.includes('legendary')) {
    for (const [k, spells] of Object.entries<Json[]>(sc.legendary)) lines.push(`Legendary (costs ${parseInt(k, 10)}): ${list(spells)}`);
  }
  if (sc.spells && !hidden.includes('spells')) {
    for (const [lvl, v] of Object.entries<Json>(sc.spells)) {
      const n = Number(lvl);
      const label = n === 0 ? 'Cantrips (at will)' : `${ordinal(n)} level (${v.slots ?? '—'} slots)`;
      lines.push(`${label}: ${list(v.spells ?? [])}`);
    }
  }
  return lines;
}

function spellcastingEntry(sc: Json): { place: string; entry: MonsterEntry } {
  const text = [entriesToText(sc.headerEntries), spellLines(sc).join('\n'), entriesToText(sc.footerEntries)]
    .filter(Boolean)
    .join('\n');
  return { place: sc.displayAs ?? 'trait', entry: { id: entryId(), name: stripTags(sc.name ?? 'Spellcasting'), text } };
}

// ---- Campos do statblock ----

function typeText(t: Json): string {
  if (t == null) return '';
  if (typeof t === 'string') return MONSTER_TYPE_NAMES[t]?.[0] ?? t;
  const base = typeof t.type === 'string' ? t.type : (t.type?.choose ?? []).join(' ou ');
  const tags = (t.tags ?? []).map((x: Json) => (typeof x === 'string' ? x : [x.prefix, x.tag].filter(Boolean).join(' ')));
  let text: string;
  if (t.swarmSize) {
    const plural = typeof t.type === 'string' ? (MONSTER_TYPE_NAMES[t.type]?.[1] ?? t.type) : base;
    text = `Enxame de ${plural} de tamanho ${sizeName(t.swarmSize)}`;
  } else {
    text = typeof t.type === 'string' ? (MONSTER_TYPE_NAMES[base]?.[0] ?? base) : base.replace(/\w+/g, (w: string) => MONSTER_TYPE_NAMES[w]?.[0] ?? w);
  }
  return tags.length ? `${text} (${tags.join(', ')})` : text;
}

const sizeName = (s: string) => SIZE_NAMES[s as keyof typeof SIZE_NAMES] ?? s;

function alignmentText(a: Json): string {
  if (!a) return '';
  const list: Json[] = Array.isArray(a) ? a : [a];
  if (list.some((x) => typeof x === 'object')) {
    return list
      .map((x) => (typeof x === 'object' ? `${alignmentText(x.alignment)}${x.chance ? ` (${x.chance}%)` : ''}${x.note ? ` ${x.note}` : ''}` : alignmentText([x])))
      .join(' ou ');
  }
  const set = new Set(list as string[]);
  if (set.has('A')) return 'Qualquer alinhamento';
  if (set.has('U')) return 'Sem alinhamento';
  if (list.length === 1) return list[0] === 'N' ? 'Neutro' : (ALIGN[list[0]] ?? list[0]);
  if (list.length === 2) return list.map((x) => ALIGN[x] ?? x).join(' e ');
  const allLawChaos = ['L', 'NX', 'C'].every((x) => set.has(x));
  const allGoodEvil = ['G', 'NY', 'E'].every((x) => set.has(x));
  if (allLawChaos && !allGoodEvil) {
    const axis = ['G', 'E'].filter((x) => set.has(x));
    if (axis.length === 1) return `Qualquer alinhamento ${axis[0] === 'G' ? 'bom' : 'mau'}`;
  }
  if (allGoodEvil && !allLawChaos) {
    const axis = ['L', 'C'].filter((x) => set.has(x));
    if (axis.length === 1) return `Qualquer alinhamento ${axis[0] === 'L' ? 'leal' : 'caótico'}`;
  }
  if (list.length >= 5) return 'Qualquer alinhamento';
  return `Qualquer alinhamento não ${['L', 'C', 'G', 'E'].filter((x) => !set.has(x)).map((x) => ALIGN[x].toLowerCase()).join(' nem ')}`;
}

const damageName = (d: string) => DAMAGE_NAMES[d] ?? stripTags(d);
const conditionName = (c: string) => CONDITIONS[c as keyof typeof CONDITIONS] ?? (c === 'exhaustion' ? 'Exaustão' : stripTags(c));

// resist/immune/vulnerable: ["fire", {resist: [...], note: "from nonmagical attacks"}, {special: "..."}]
function damageList(list: Json, key: string, name: (s: string) => string = damageName): string {
  if (!Array.isArray(list)) return '';
  return list
    .map((x) => {
      if (typeof x === 'string') return name(x);
      if (x.special) return stripTags(x.special);
      const inner = damageList(x[key], key, name);
      return [x.preNote && stripTags(x.preNote), inner, x.note && stripTags(x.note)].filter(Boolean).join(' ');
    })
    .filter(Boolean)
    // Grupos com nota são separados por ponto e vírgula, como no livro.
    .join(list.some((i) => typeof i === 'object') ? '; ' : ', ');
}

function acOf(ac: Json): { ac: number; note: string } {
  const list: Json[] = Array.isArray(ac) ? ac : [ac];
  const first = list[0];
  if (typeof first === 'number') return { ac: first, note: list.slice(1).map(acPart).filter(Boolean).join(', ') };
  if (first?.special) {
    const n = parseInt(first.special, 10);
    return { ac: Number.isFinite(n) ? n : 10, note: stripTags(first.special) };
  }
  const note = [first?.from?.map(stripTags).join(', '), first?.condition && stripTags(first.condition)]
    .filter(Boolean)
    .join(' ');
  const rest = list.slice(1).map(acPart).filter(Boolean);
  return { ac: Number(first?.ac ?? 10), note: [note, ...rest].filter(Boolean).join('; ') };
}
const acPart = (a: Json) =>
  typeof a === 'number' ? String(a) : `${a.ac}${a.from ? ` (${a.from.map(stripTags).join(', ')})` : ''}${a.condition ? ` ${stripTags(a.condition)}` : ''}`;

const SPEED_PT: Record<string, string> = { walk: 'ou ', fly: 'voo ', swim: 'natação ', climb: 'escalada ', burrow: 'escavação ' };

function speedOf(sp: Json): Monster['speed'] {
  const out = { walk: 0, fly: 0, swim: 0, climb: 0, burrow: 0, hover: !!sp?.canHover, note: '' };
  const notes: string[] = [];
  for (const k of ['walk', 'fly', 'swim', 'climb', 'burrow'] as const) {
    const v = sp?.[k];
    if (typeof v === 'number') out[k] = v;
    else if (v && typeof v === 'object') {
      // Deslocamento condicional ("só na forma de urso") vai para a nota.
      if (v.condition && !/^\(hover\)$/i.test(v.condition)) {
        notes.push(`${k === 'walk' ? '' : SPEED_PT[k]}${v.number} pés ${stripTags(v.condition)}`);
      } else out[k] = Number(v.number ?? 0);
      if (/hover/i.test(v.condition ?? '')) out.hover = true;
    }
  }
  if (sp?.choose) {
    notes.push(`${sp.choose.from.map((k: string) => SPEED_PT[k] ?? k).join('ou ')}${sp.choose.amount} pés ${sp.choose.note ?? ''}`.trim());
  }
  if (sp?.alternate) {
    for (const [k, vs] of Object.entries<Json[]>(sp.alternate)) {
      for (const v of vs) notes.push(`${SPEED_PT[k] ?? ''}${v.number} pés ${stripTags(v.condition ?? '')}`.trim());
    }
  }
  out.note = notes.join('; ');
  return out;
}

const SENSES: [RegExp, string][] = [
  [/darkvision/i, 'Visão no Escuro'],
  [/blindsight/i, 'Percepção às Cegas'],
  [/tremorsense/i, 'Sentido Sísmico'],
  [/truesight/i, 'Visão Verdadeira'],
  [/(\d+)\s*ft\./g, '$1 pés'],
];
const senseText = (s: string) => SENSES.reduce((acc, [re, to]) => acc.replace(re, to), stripTags(s));

const num = (v: Json) => {
  const n = parseInt(String(v).replace(/\s/g, ''), 10);
  return Number.isFinite(n) ? n : undefined;
};
const clampScore = (v: Json) => Math.min(30, Math.max(1, Number(v) || 10));

export function crOf(cr: Json): { cr: string; note: string } {
  const value = String(typeof cr === 'object' && cr ? cr.cr : (cr ?? '0'));
  const notes: string[] = [];
  if (cr?.xpLair) notes.push(`XP ${Number(cr.xpLair).toLocaleString('pt-BR')} no covil`);
  if (cr?.lair) notes.push(`ND ${cr.lair} no covil`);
  if (cr?.coven) notes.push(`ND ${cr.coven} em um conciliábulo`);
  return { cr: (CR_VALUES as readonly string[]).includes(value) ? value : '0', note: notes.join('; ') };
}

// Um monstro do 5etools → nosso schema. Lança erro se faltar o essencial.
export function convert5etoolsMonster(m: Json): { monster: Monster; warnings: string[] } {
  const warnings: string[] = [];
  if (!m || typeof m !== 'object' || !m.name) throw new Error('Monstro sem nome.');
  const sizes = (Array.isArray(m.size) ? m.size : [m.size ?? 'M']).filter((s: string) => (SIZES as readonly string[]).includes(s));
  const abilities = Object.fromEntries(ABILITIES.map((a) => [a, clampScore(m[a])])) as Record<Ability, number>;
  const { cr, note: crNote } = crOf(m.cr);
  const { ac, note: acNote } = acOf(m.ac);

  const saves: Partial<Record<Ability, number>> = {};
  for (const [k, v] of Object.entries<Json>(m.save ?? {})) {
    if ((ABILITIES as readonly string[]).includes(k) && num(v) !== undefined) saves[k as Ability] = num(v);
  }
  const skills: Partial<Record<Skill, number>> = {};
  for (const [k, v] of Object.entries<Json>(m.skill ?? {})) {
    const key = SKILL_BY_NAME[k.toLowerCase()];
    if (key && num(v) !== undefined) skills[key] = num(v);
  }

  let initiativeBonus: number | undefined;
  if (typeof m.initiative === 'number') initiativeBonus = m.initiative;
  else if (m.initiative?.initiative !== undefined) initiativeBonus = Number(m.initiative.initiative);
  else if (m.initiative?.proficiency) {
    initiativeBonus = abilityModifier(abilities.dex) + crProficiencyBonus(cr) * Number(m.initiative.proficiency);
  }

  const sections = {
    traits: toEntries(m.trait),
    actions: toEntries(m.action),
    bonusActions: toEntries(m.bonus),
    reactions: toEntries(m.reaction),
    legendaryActions: [...toEntries(m.legendary), ...toEntries(m.mythic).map((e) => ({ ...e, name: `${e.name} (Mítica)` }))],
  };
  const place: Record<string, keyof typeof sections> = {
    trait: 'traits',
    action: 'actions',
    bonus: 'bonusActions',
    reaction: 'reactions',
    legendary: 'legendaryActions',
  };
  for (const sc of m.spellcasting ?? []) {
    const { place: where, entry } = spellcastingEntry(sc);
    // Como no 5etools: conjuração exibida como ação vai no topo, depois de Ataques Múltiplos.
    const list = sections[place[where] ?? 'traits'];
    const at = list.findIndex((e) => /^multiattack/i.test(e.name));
    list.splice(where === 'action' && at >= 0 ? at + 1 : list.length, 0, entry);
  }

  const legendaryUses = Number(m.legendaryActions ?? 3);
  const legendaryIntro = [
    entriesToText(m.legendaryHeader),
    m.legendaryActionsLair ? `Usos de ações lendárias: ${legendaryUses} (${m.legendaryActionsLair} no covil).` : '',
    entriesToText(m.mythicHeader),
  ]
    .filter(Boolean)
    .join('\n\n');

  const immunities = [damageList(m.immune, 'immune'), damageList(m.conditionImmune, 'conditionImmune', conditionName)]
    .filter(Boolean)
    .join('; ');

  if (m._mod) warnings.push('tem modificações (_mod) que não são aplicadas; confira os textos.');
  if (m.hp?.special) warnings.push('PV especiais; ajuste os pontos de vida.');

  const monster = monsterSchema.parse({
    schemaVersion: 1,
    name: String(m.name).slice(0, 120),
    size: sizes.length ? sizes : ['M'],
    type: typeText(m.type),
    alignment: alignmentText(m.alignment),
    ac,
    acNote,
    hp: m.hp?.special
      ? { average: num(m.hp.special) ?? 1, formula: stripTags(m.hp.special) }
      : { average: Number(m.hp?.average ?? 1), formula: String(m.hp?.formula ?? '') },
    speed: speedOf(m.speed),
    initiativeBonus,
    abilities,
    saves,
    skills,
    vulnerabilities: damageList(m.vulnerable, 'vulnerable'),
    resistances: damageList(m.resist, 'resist'),
    immunities,
    senses: (m.senses ?? []).map(senseText).join(', '),
    passivePerception: typeof m.passive === 'number' ? m.passive : undefined,
    languages: (m.languages ?? []).map(stripTags).join(', '),
    gear: (m.gear ?? [])
      .map((g: Json) => {
        const name = (typeof g === 'string' ? g : g.item).split('|')[0];
        return g.quantity ? `${name} (${g.quantity})` : name;
      })
      .join(', '),
    cr,
    crNote,
    ...sections,
    legendaryUses,
    legendaryIntro,
    image: m.hasToken && m.source ? fivetoolsTokenUrl(String(m.token?.name ?? m.name), String(m.token?.source ?? m.source)) : '',
    origin: { kind: '5etools', source: String(m.source ?? '').slice(0, 40), page: typeof m.page === 'number' ? m.page : undefined },
  });
  return { monster, warnings };
}

// ---- Monstros pré-5.5 contra personagens 5.5 ----
// Personagens 5.5 são mais fortes (maestria em armas etc.); monstros de livros antigos
// de ND médio ganham, sem mais PV: ND 5 a 10, +1 em ataques, CDs e dano; ND 11 a 16,
// +3 em ataques e CDs e um dado extra de dano. Fora dessas faixas, nada muda.

export interface Pre55Adjustment {
  tier: 1 | 2;
  bonus: number;
}

export function pre55Adjustment(cr: string): Pre55Adjustment | null {
  const n = cr.includes('/') ? 0 : Number(cr);
  if (n >= 5 && n <= 10) return { tier: 1, bonus: 1 };
  if (n >= 11 && n <= 16) return { tier: 2, bonus: 3 };
  return null;
}

const DICE = /^\s*(\d+)d(\d+)\s*(?:([+-])\s*(\d+))?\s*$/;

export function adjustDamageFormula(formula: string, adj: Pre55Adjustment): string {
  const m = formula.match(DICE);
  if (!m) return formula;
  const [, n, d, sign, k] = m;
  const flat = (sign === '-' ? -1 : 1) * Number(k ?? 0);
  const dice = adj.tier === 2 ? Number(n) + 1 : Number(n);
  const mod = adj.tier === 1 ? flat + 1 : flat;
  return `${dice}d${d}${mod > 0 ? ` + ${mod}` : mod < 0 ? ` - ${-mod}` : ''}`;
}

const average = (formula: string) => {
  const m = formula.match(DICE);
  if (!m) return null;
  const [, n, d, sign, k] = m;
  return Math.floor((Number(n) * (Number(d) + 1)) / 2) + (sign === '-' ? -1 : 1) * Number(k ?? 0);
};

function adjustText(text: string, adj: Pre55Adjustment): string {
  return (
    text
      // "17 ({@damage 2d10 + 6})": a média é recalculada junto com a fórmula.
      .replace(/(?:(\d+) \()?\{@damage ([^}|]+)\}(\))?/g, (all, avg: string | undefined, f: string, close: string | undefined) => {
        const nf = adjustDamageFormula(f, adj);
        const navg = average(nf);
        return avg && close && navg !== null ? `${navg} ({@damage ${nf}})` : all.replace(f, nf);
      })
      .replace(/\{@hit (-?\d+)\}/g, (_, n: string) => `{@hit ${Number(n) + adj.bonus}}`)
      .replace(/\{@dc (\d+)(\|[^}]*)?\}/g, (_, n: string) => `{@dc ${Number(n) + adj.bonus}}`)
  );
}

function adjustDeep(x: Json, adj: Pre55Adjustment): Json {
  if (typeof x === 'string') return adjustText(x, adj);
  if (Array.isArray(x)) return x.map((v) => adjustDeep(v, adj));
  if (x && typeof x === 'object') return Object.fromEntries(Object.entries(x).map(([k, v]) => [k, adjustDeep(v, adj)]));
  return x;
}

const ADJUSTED_FIELDS = ['trait', 'action', 'bonus', 'reaction', 'legendary', 'mythic', 'spellcasting'];

function adjustPre55(m: Json, adj: Pre55Adjustment): Json {
  const out = { ...m };
  for (const f of ADJUSTED_FIELDS) if (out[f]) out[f] = adjustDeep(out[f], adj);
  return out;
}

export interface ImportOptions {
  edition?: Edition; // edição da mesa (padrão 5.5); na 2014 não há ajuste pré-5.5
  adjustPre55?: boolean;
  published?: Record<string, string>; // datas dos livros, para saber o que é pré-5.5
}

// Aceita {monster: [...]}, uma lista ou um único monstro. Monstros com _copy
// são montados a partir do original quando ele está no mesmo arquivo.
export function import5etools(input: unknown, opts: ImportOptions = {}): ImportResult {
  const raw: Json[] = Array.isArray(input)
    ? input
    : input && typeof input === 'object' && Array.isArray((input as Json).monster)
      ? (input as Json).monster
      : input && typeof input === 'object' && (input as Json).name
        ? [input]
        : [];
  const result: ImportResult = { monsters: [], errors: [], warnings: [], adjusted: 0 };
  if (!raw.length) {
    result.errors.push({ name: '', error: 'Nenhum monstro encontrado. Use o JSON do 5etools (um monstro, uma lista ou {"monster": [...]}).' });
    return result;
  }
  const byKey = new Map(raw.map((m) => [`${m?.name}|${m?.source}`.toLowerCase(), m]));
  const resolve = (m: Json, depth = 0): Json => {
    if (!m?._copy) return m;
    const base = byKey.get(`${m._copy.name}|${m._copy.source}`.toLowerCase());
    if (!base || depth > 5) throw new Error(`copia "${m._copy.name}" (${m._copy.source}), que não está no arquivo.`);
    const { _copy, ...own } = m;
    return { ...resolve(base, depth + 1), ...own, _mod: _copy._mod };
  };
  for (const m of raw) {
    const name = String(m?.name ?? '(sem nome)');
    try {
      let full = resolve(m);
      const adj = opts.adjustPre55 && opts.edition !== '2014' && isPre55(full, opts.published) ? pre55Adjustment(crOf(full.cr).cr) : null;
      if (adj) full = adjustPre55(full, adj);
      const { monster, warnings } = convert5etoolsMonster(full);
      monster.edition = opts.edition ?? '55';
      if (adj) {
        result.adjusted++;
        monster.notes = [
          monster.notes,
          adj.tier === 1
            ? 'Ajustado de pré-5.5 para 5.5 (ND 5 a 10): +1 em ataques, CDs e dano.'
            : 'Ajustado de pré-5.5 para 5.5 (ND 11 a 16): +3 em ataques e CDs e um dado extra de dano.',
        ]
          .filter(Boolean)
          .join('\n');
      }
      result.monsters.push(monster);
      for (const w of warnings) result.warnings.push({ name, warning: w });
    } catch (e) {
      result.errors.push({ name, error: (e as Error).message });
    }
  }
  return result;
}
