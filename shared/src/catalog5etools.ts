import { ABILITIES, ABILITY_ABBR, CLASSES, SKILLS, SKILL_KEYS, type Ability, type ClassId, type Edition, type Skill } from './data';
import type { CatalogRequirement } from './prerequisites';
import {
  ALL_KEYS,
  ALL_LANGUAGES_LIST,
  ALL_TOOLS,
  ANY_LANGUAGE_KEYS,
  STANDARD_LANGUAGE_KEYS,
  TOOL_GROUP_KEYS,
  profKey,
  type GrantChoice,
  type GrantSet,
  type ProfKind,
} from './proficiencies';
import type { ItemBonuses } from './character';
import type { SkillChoice } from './skillChoice';
import { HOMEBREW_BOOKS, withHomebrew } from './homebrew';
import { entriesToText, stripTags, type EntryHook } from './import5etools';

// Catálogo de criação de personagem montado a partir dos dados do 5etools
// (classes, subclasses, espécies, antecedentes, talentos, magias e itens de todos
// os livros). Fica separado do SRD: o servidor só o monta quando a pasta
// data/5etools ou FIVETOOLS_URL existe. Os textos continuam em inglês.
//
// Duas edições (regra do Lucas): "5.5" são os livros a partir do PHB 2024 (DMG/MM
// 2024, Arcana Unleashed, Ravenloft: The Horrors Within, Eberron: Forge of the
// Artificer, Heroes of Faerûn…); todo o resto é 5e 2014 (`legacy`). Cada campanha e
// ficha é de uma edição, e o catálogo mostra só o material dela:
// - 5.5: entradas 5.5 que não ganharam versão mais nova;
// - 2014: entradas pré-5.5 que não ganharam versão pré-5.5 mais nova (ex.: Aasimar VGM
//   → MPMM some, Elf PHB fica, porque o Elf XPHB é de outra edição).
// O modo de compatibilidade (só na 5.5) inclui o material antigo adaptado: subclasse com
// características dos níveis 1 e 2 movidas para o nível 3 e, se repetir uma
// característica da classe 5.5, a da classe prevalece; espécie sem bônus de atributo;
// antecedente com atributos e talento de origem à escolha.

type Json = any;

export type ContentMode = '55' | 'compat' | '2014';

export interface CatalogOrigin {
  name: string;
  source: string;
  legacy: boolean; // pré-5.5 (5e 2014)
  superseded: boolean; // existe versão mais nova
  supersededLegacy?: boolean; // existe versão pré-5.5 mais nova (ex.: VGM → MPMM)
  adapted?: boolean; // subclasse pré-5.5 ligada a uma classe 5.5
}

export function contentVisible(x: CatalogOrigin, mode: ContentMode): boolean {
  if (mode === '2014') return x.legacy && !x.supersededLegacy;
  if (x.superseded) return false;
  return mode === 'compat' || !x.legacy;
}

// Modo do catálogo para uma edição (o compatível só existe na 5.5).
export const editionMode = (edition: Edition, compat = false): ContentMode =>
  edition === '2014' ? '2014' : compat ? 'compat' : '55';

export const catalogKey = (x: { name: string; source: string }) => `${x.name}|${x.source}`;

export interface CatalogFeature {
  name: string;
  level: number;
  text: string;
}

export interface WeaponStats {
  damage: string;
  damageType: string;
  ranged: boolean;
  finesse: boolean;
  mastery: string;
  properties: string[];
  category: string; // simple, martial
  versatile?: string; // dano com duas mãos
  bonus?: number; // arma mágica +1...
}

export interface ArmorStats {
  kind: 'light' | 'medium' | 'heavy' | 'shield';
  ac: number;
  strength?: number;
  stealth?: boolean;
  bonus?: number; // armadura mágica +1...
}

export interface ItemStats {
  weight: number;
  value: number; // em PC
  weapon?: WeaponStats;
  armor?: ArmorStats;
  bonuses?: ItemBonuses; // anel de proteção, amuleto da saúde, varinha do mago de guerra...
  attunement?: boolean; // requer sintonização
  notes: string;
}

export interface EquipmentItem extends Partial<ItemStats> {
  name: string;
  quantity: number;
  choice?: string; // item à escolha do 5etools (weaponMartial, toolArtisan...); o nome é só o rótulo
}

export interface EquipmentOption {
  key: string; // A, B, C (ou "_" quando não há escolha)
  items: EquipmentItem[];
  gp: number;
}

// Escolhas de talentos ou opções de classe (Estilo de Luta, Invocações, Metamagia...).
export interface CatalogPick {
  name: string;
  kind: 'feat' | 'optional';
  categories: string[]; // categoria do talento (O, G, FS, EB) ou tipo da opção (EI, MM...)
  counts: number[]; // total por nível (índice 0 = nível 1)
}

export interface CatalogSpellcasting {
  ability?: Ability;
  progression?: string; // full, 1/2, 1/3, pact, artificer
  slots?: number[][]; // por nível: 9 círculos
  pact?: { slots: number; level: number }[];
  cantrips?: number[];
  spells?: number[]; // magias preparadas (5.5) ou conhecidas (pré-5.5)
  preparedDivisor?: number; // 2014: prepara nível ÷ divisor + mod. do atributo (Clérigo 1, Paladino 2)
}

// Magias que a classe ou subclasse acrescenta à lista dela (listas expandidas do Bruxo
// 2014, Alma Divina, Segredos Mágicos 5.5) ou, com count, deixa escolher fora dela em
// número limitado (Segredos Mágicos 2014, Segredos Mágicos Adicionais).
export interface SpellListExtra {
  atLevel: number; // nível na classe
  names: string[]; // minúsculas; vazio = vale o filtro
  levels: number[];
  classes: string[]; // minúsculas, em inglês; vazio = qualquer lista
  schools: string[]; // nome da escola como na magia ("Evocação")
  sources: string[]; // livros (Cronurgia: as magias do EGW)
  count?: number;
}

// Opções de magias da subclasse (Afinidade da Alma Divina, tipo de Gênio, terreno do
// Círculo da Terra). Quase sempre só uma, sem nome.
export interface SpellAccessOption {
  name: string;
  extras: SpellListExtra[];
}

export interface CatalogSubclass extends CatalogOrigin {
  shortName: string;
  spellcasting?: CatalogSpellcasting;
  picks: CatalogPick[];
  spellAccess?: SpellAccessOption[];
  // 2014: Cavaleiro Arcano e Trapaceiro Arcano só aprendem magias destas escolas, menos
  // uma por nível de freeAt (3, 8, 14 e 20), que pode ser de qualquer escola.
  schoolLimit?: { schools: string[]; freeAt: number[] };
}

export interface CatalogClass extends CatalogOrigin {
  classId: ClassId;
  hitDie: number;
  saves: Ability[];
  primary: string;
  skillChoices: SkillChoice;
  weapons: string;
  tools: string;
  toolGrants: GrantSet; // ferramentas fixas e à escolha
  armor: { light: boolean; medium: boolean; heavy: boolean; shields: boolean };
  subclassLevel: number;
  subclassTitle: string;
  spellcasting?: CatalogSpellcasting;
  spellAccess?: SpellAccessOption[]; // Segredos Mágicos do Bardo
  masteries?: number[];
  picks: CatalogPick[];
  equipment: EquipmentOption[][];
  equipmentText: string;
  subclasses: CatalogSubclass[];
}

export interface CatalogSubclassDetail {
  features: CatalogFeature[];
  spells: { level: number; spells: string[] }[]; // magias sempre preparadas
  spellOptions?: { name: string; spells: { level: number; spells: string[] }[] }[]; // uma à escolha
  conflicts: string[]; // características pré-5.5 com o mesmo nome de uma da classe 5.5
}

export interface CatalogClassDetail {
  features: CatalogFeature[];
  spells?: { level: number; spells: string[] }[]; // sempre preparadas (Destruição Divina do Paladino 5.5)
  subclasses: Record<string, CatalogSubclassDetail>; // chave: catalogKey da subclasse
}

export interface CatalogTrait {
  name: string;
  text: string;
}

export interface CatalogSpecies extends CatalogOrigin {
  size: string[];
  speed: number;
  speedText: string;
  darkvision: number;
  abilityText: string; // bônus pré-5.5 (na 5.5 só informativo)
  abilities: RaceAbilityOption[]; // bônus de atributo da raça (regras 2014); alternativas
  requiresSubrace?: boolean; // raça 2014 que só vale com uma sub-raça (ex.: Elf → High Elf)
  skills: Skill[];
  skillText: string;
  skillChoice?: SkillChoice; // perícias à escolha
  languages: string;
  grants: GrantSet; // perícias, ferramentas e idiomas
  featChoice?: { categories: string[]; count: number }; // ex.: Humano (Versatile): um talento de origem
  spells?: SpellGrantOption[]; // linhagens/legados com magias
  traits: CatalogTrait[];
}

export interface CatalogBackground extends CatalogOrigin {
  abilities: Ability[]; // vazio: escolha livre (antecedente antigo)
  feat: string;
  featRef?: { name: string; source: string };
  skills: Skill[];
  skillText: string;
  skillChoice?: SkillChoice; // perícias à escolha
  tools: string;
  languages: string;
  grants: GrantSet;
  equipment: EquipmentOption[][];
  traits: CatalogTrait[];
}

export interface CatalogFeat extends CatalogOrigin {
  category: string; // O origem, G geral, FS estilo de luta, EB dádiva épica, "" pré-5.5
  prerequisite: string;
  requires: CatalogRequirement[];
  exclusiveCategories: string[]; // só um talento destas categorias (ex.: marcas de dragão)
  grants: GrantSet; // perícias, ferramentas e idiomas (ex.: Skilled, Crafter)
  expertise: number; // Especialização em perícias em que já é proficiente
  weapons: string[];
  armor: ('light' | 'medium' | 'heavy' | 'shields')[];
  abilities: AbilityGrant[]; // alternativas (ex.: +2 em um ou +1 em dois)
  saveFromAbility: boolean; // proficiência na salvaguarda do atributo escolhido (Resilient)
  spells?: SpellGrantOption[]; // opções (ex.: Magic Initiate: Cleric, Druid, Wizard)
  repeatable: boolean;
  text: string;
}

// Bônus de atributo de raça (2014): fixos e escolhas de "um atributo de from, +amount".
// Cada escolha é um atributo diferente. Alternativas: ex. +2/+1 ou +1/+1/+1 (MPMM).
export interface RaceAbilityOption {
  fixed: Partial<Record<Ability, number>>;
  choices: { from: Ability[]; amount: number }[];
}

// Aumento de atributo de talento: fixo e/ou "count" atributos de "from", +amount cada.
export interface AbilityGrant {
  fixed: Partial<Record<Ability, number>>;
  choose?: { from: Ability[]; count: number; amount: number };
  max: number; // 20 (30 nas dádivas épicas)
}

// Magias dadas por talento ou espécie. "atLevel" é o nível de personagem.
export interface SpellGrantChoice {
  levels: number[];
  classes: string[]; // minúsculas, em inglês; vazio = qualquer lista
  schools: string[];
  ritual?: boolean; // só magias de ritual (Pact of the Tome, Ritual Caster)
  count: number;
  atLevel: number;
  note: string;
}

export interface SpellGrantOption {
  name: string; // ex.: "Wizard Spells", "Drow"
  ability?: Ability;
  abilityChoice: Ability[];
  fixed: { name: string; atLevel: number; note: string }[]; // nome em minúsculas
  choices: SpellGrantChoice[];
}

export interface CatalogOptionalFeature extends CatalogOrigin {
  types: string[];
  prerequisite: string;
  requires: CatalogRequirement[];
  spells?: SpellGrantOption[]; // invocações, pactos, disciplinas (ex.: Armor of Shadows → Mage Armor)
  text: string;
}

export interface CharacterCatalog {
  available: boolean;
  books: Record<string, string>;
  classes: CatalogClass[];
  species: CatalogSpecies[];
  backgrounds: CatalogBackground[];
  feats: CatalogFeat[];
  optionalFeatures: CatalogOptionalFeature[];
}

export interface CatalogSpell extends CatalogOrigin {
  level: number;
  school: string;
  castingTime: string;
  range: string;
  components: string;
  duration: string;
  concentration: boolean;
  ritual: boolean;
  classes: string[]; // "Wizard|XPHB"
  text: string;
  attack?: 'melee' | 'ranged';
  save?: Ability;
  damage?: string;
  damageType?: string;
  upcast?: string;
}

export interface CatalogItem extends CatalogOrigin, ItemStats {
  type: string;
  rarity: string;
  attunement: boolean;
  text: string;
}

// ---- Utilitários ----

const lc = (s: unknown) => String(s ?? '').toLowerCase();
const titleCase = (s: string) => s.replace(/(^|[\s(/-])([a-z])/g, (_, p, c) => p + c.toUpperCase());
const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const asArray = <T = Json>(x: T | T[] | undefined | null): T[] => (Array.isArray(x) ? x : x == null ? [] : [x]);
const unique = <T>(xs: T[]) => [...new Set(xs)];

const CLASS_BY_EN: Record<string, ClassId> = {
  artificer: 'artificer',
  barbarian: 'barbarian',
  bard: 'bard',
  cleric: 'cleric',
  druid: 'druid',
  fighter: 'fighter',
  monk: 'monk',
  paladin: 'paladin',
  ranger: 'ranger',
  rogue: 'rogue',
  sorcerer: 'sorcerer',
  warlock: 'warlock',
  wizard: 'wizard',
};

const SKILL_BY_NAME: Record<string, Skill> = Object.fromEntries(
  (Object.keys(SKILLS) as Skill[]).map((k) => [k.replace(/[A-Z]/g, (c) => ` ${c.toLowerCase()}`), k]),
);
const toSkill = (s: string) => SKILL_BY_NAME[lc(stripTags(s)).trim()];

const isAbility = (s: string): s is Ability => (ABILITIES as readonly string[]).includes(s);

// Datas de publicação para saber se um livro é anterior ao PHB 2024.
export type Published = Record<string, string>;
export const NEW_RULES = '2024-09-01';

export function publishedDates(books: Json, adventures: Json): { published: Published; names: Record<string, string> } {
  const published: Published = {};
  const names: Record<string, string> = {};
  for (const b of [...asArray(books?.book), ...asArray(adventures?.adventure)]) {
    if (!b?.id) continue;
    published[b.id] = b.published ?? '';
    names[b.id] = b.name ?? b.id;
  }
  return { published, names };
}

// Livros 5.5 conhecidos, para quando não há datas (ex.: monstro colado sem o catálogo).
const KNOWN_55 = new Set(['XPHB', 'XDMG', 'XMM', 'XSAC', 'FRAiF', 'FRHoF', 'NF', 'ABH', 'LFL', 'EFA', 'RHW', 'AU', 'AUD', 'HotB']);

// Livro sem data conhecida (Plane Shift, UA…) conta como pré-5.5.
export function isPre55(x: { source?: string; edition?: string }, published: Published = {}): boolean {
  const source = String(x.source ?? '');
  if (x.edition === 'one') return false;
  if (x.edition === 'classic') return true;
  if (published[source] !== undefined) return published[source] < NEW_RULES;
  return !(KNOWN_55.has(source) || source.startsWith('DrDe-'));
}

export const editionOf = (x: { source?: string; edition?: string }, published: Published = {}): Edition =>
  isPre55(x, published) ? '2014' : '55';

// reprintedAs: ["Aasimar|MPMM", { uid: "Aasimar|XPHB" }]; subclasse tem 4 pedaços
// (nome curto|classe|livro da classe|livro): "Lore|Bard|XPHB|XPHB".
const reprintSources = (x: Json) =>
  asArray(x?.reprintedAs).map((r: Json) => {
    const parts = String((typeof r === 'string' ? r : r?.uid) ?? '').split('|');
    return (parts.length >= 4 ? parts[3] : parts[1]) ?? '';
  });

function origin(x: Json, published: Published): CatalogOrigin {
  const legacy = isPre55(x, published);
  const reprints = reprintSources(x);
  return {
    name: x.name,
    source: x.source,
    legacy,
    superseded: reprints.length > 0,
    supersededLegacy: legacy && reprints.some((s) => s && isPre55({ source: s }, published)),
  };
}

// ---- _copy: entradas que copiam outra (com _mod nos textos) ----

function applyMod(target: Json[], ops: Json): Json[] {
  let out = [...target];
  for (const op of asArray(ops)) {
    const items = asArray(op?.items);
    switch (op?.mode) {
      case 'appendArr':
      case 'appendIfNotExistsArr':
        out = [...out, ...items];
        break;
      case 'prependArr':
        out = [...items, ...out];
        break;
      case 'insertArr':
        out.splice(op.index ?? out.length, 0, ...items);
        break;
      case 'replaceArr': {
        const name = typeof op.replace === 'string' ? op.replace : op.replace?.index;
        const i =
          typeof name === 'number' ? name : out.findIndex((e) => (typeof e === 'string' ? e === name : e?.name === name));
        if (i >= 0) out.splice(i, 1, ...items);
        break;
      }
      case 'removeArr': {
        const names = asArray(op.names ?? op.items);
        out = out.filter((e) => !names.includes(typeof e === 'string' ? e : e?.name));
        break;
      }
    }
  }
  return out;
}

const COPY_META = new Set(['_mod', '_preserve', '_trait', '_templates']);

export function resolveCopies(list: Json[]): Json[] {
  const done = new Map<Json, Json>();
  const resolve = (x: Json, depth = 0): Json => {
    if (!x?._copy || depth > 5) return x;
    if (done.has(x)) return done.get(x);
    const spec = x._copy;
    const keys = Object.keys(spec).filter((k) => !COPY_META.has(k));
    const base = list.find((b) => b !== x && keys.every((k) => lc(b?.[k]) === lc(spec[k])));
    if (!base) return null;
    const merged: Json = { ...resolve(base, depth + 1), ...x };
    delete merged._copy;
    for (const [field, ops] of Object.entries<Json>(spec._mod ?? {})) {
      if (field === '*' || !Array.isArray(merged[field])) continue;
      merged[field] = applyMod(merged[field], ops);
    }
    done.set(x, merged);
    return merged;
  };
  return list.map((x) => resolve(x)).filter(Boolean);
}

// ---- Textos auxiliares ----

const ABILITY_LIST = (as: string[]) => as.map((a) => ABILITY_ABBR[a as Ability] ?? a.toUpperCase()).join(', ');

function abilityText(ability: Json): string {
  return asArray(ability)
    .map((a: Json) =>
      Object.entries<Json>(a ?? {})
        .map(([k, v]) => {
          if (k === 'choose') {
            const from = asArray(v?.from ?? v?.weighted?.from);
            return `${v?.count ?? 1}× +${v?.amount ?? 1} entre ${ABILITY_LIST(from)}`;
          }
          return isAbility(k) ? `${ABILITY_ABBR[k]} ${v >= 0 ? '+' : ''}${v}` : '';
        })
        .filter(Boolean)
        .join(', '),
    )
    .filter(Boolean)
    .join(' ou ');
}

// Proficiências no formato [{ "elvish": true, "anyStandard": 1, choose: {...} }].
function proficiencyText(list: Json, anyLabels: Record<string, string> = {}): string {
  return asArray(list)
    .map((p: Json) =>
      Object.entries<Json>(p ?? {})
        .map(([k, v]) => {
          if (k === 'choose') return `${v?.count ?? 1} entre ${asArray(v?.from).map((x) => titleCase(stripTags(String(x)))).join(', ')}`;
          if (typeof v === 'number') return `${v} ${anyLabels[k] ?? titleCase(k)} à escolha`;
          return v ? titleCase(stripTags(k.split('|')[0])) : '';
        })
        .filter(Boolean)
        .join(', '),
    )
    .filter(Boolean)
    .join(' ou ');
}

const LANGUAGE_ANY = { anyStandard: 'idioma(s) padrão', any: 'idioma(s)', anyExotic: 'idioma(s) exótico(s)' };
const TOOL_ANY = {
  anyArtisansTool: 'ferramenta(s) de artesão',
  anyGamingSet: 'kit(s) de jogo',
  anyMusicalInstrument: 'instrumento(s) musical(is)',
  any: 'ferramenta(s)',
};

function skillsFrom(list: Json): { skills: Skill[]; text: string; choice?: SkillChoice } {
  const skills: Skill[] = [];
  const choices: string[] = [];
  let choice: SkillChoice | undefined;
  for (const p of asArray(list).slice(0, 1)) {
    for (const [k, v] of Object.entries<Json>(p ?? {})) {
      if (k === 'choose') {
        const keys = asArray(v?.from).map((s) => toSkill(String(s))).filter(Boolean);
        const from = asArray(v?.from).map((s) => SKILLS[toSkill(String(s))]?.name ?? s);
        choices.push(`${v?.count ?? 1} entre ${from.join(', ')}`);
        choice = { from: unique([...(choice?.from ?? []), ...keys]), count: (choice?.count ?? 0) + (Number(v?.count) || 1) };
      } else if (k === 'any') {
        choices.push(`${v} perícia(s) à escolha`);
        choice = { from: [...SKILL_KEYS], count: (choice?.count ?? 0) + (Number(v) || 1) };
      } else if (v === true && toSkill(k)) skills.push(toSkill(k));
    }
  }
  return { skills, text: choices.join('; '), choice };
}

// ---- Proficiências, magias e atributos dados por espécie, antecedente e talento ----

const canonical = (list: readonly string[], name: string) => list.find((x) => lc(x) === lc(name));
function profKeyFor(kind: ProfKind, raw: string): string | undefined {
  const name = stripTags(String(raw)).split('|')[0].trim();
  if (!name) return undefined;
  if (kind === 'skill') return toSkill(name) ? profKey('skill', toSkill(name)) : undefined;
  if (kind === 'tool') return profKey('tool', canonical(ALL_TOOLS, name) ?? titleCase(name));
  return profKey('lang', canonical(ALL_LANGUAGES_LIST, name) ?? titleCase(name));
}

// "anySkill", "anyTool", "anyArtisansTool"… ou um nome; sem tipo certo, tenta perícia, ferramenta e idioma.
function tokenKeys(token: string, kind?: ProfKind): string[] {
  switch (token) {
    case 'anySkill':
      return ALL_KEYS.skill;
    case 'anyTool':
      return ALL_KEYS.tool;
    case 'anyArtisansTool':
      return TOOL_GROUP_KEYS.artisan;
    case 'anyGamingSet':
      return TOOL_GROUP_KEYS.gaming;
    case 'anyMusicalInstrument':
      return TOOL_GROUP_KEYS.music;
    case 'anyLanguage':
      return ANY_LANGUAGE_KEYS;
    case 'anyStandard':
      return STANDARD_LANGUAGE_KEYS;
    case 'anyExotic':
    case 'anyRare':
      return ANY_LANGUAGE_KEYS.filter((k) => !STANDARD_LANGUAGE_KEYS.includes(k));
  }
  const kinds: ProfKind[] = kind ? [kind] : ['skill', 'tool', 'lang'];
  for (const k of kinds) {
    const key = profKeyFor(k, token);
    if (key && (k !== 'skill' || key) && (kind || ALL_KEYS[k].includes(key))) return [key];
  }
  return [];
}

// Formato do 5etools: [{ "elvish": true, "anyStandard": 1, choose: { from, count } }].
// Mais de um item na lista são alternativas: viram uma escolha só, da união.
export function grantsFrom(list: Json, kind?: ProfKind): GrantSet {
  const entries = asArray(list).filter((e: Json) => e && typeof e === 'object');
  const sets = entries.map((e: Json) => {
    const fixed: string[] = [];
    const choices: GrantChoice[] = [];
    for (const [k, v] of Object.entries<Json>(e)) {
      if (k === 'choose') {
        for (const c of asArray(v)) {
          const from = [...new Set(asArray(c?.from).flatMap((t: Json) => tokenKeys(String(t), kind)))];
          if (from.length) choices.push({ from, count: Number(c?.count) || 1 });
        }
      } else if (k === 'any') {
        const all = kind === 'lang' ? ANY_LANGUAGE_KEYS : kind ? ALL_KEYS[kind] : [];
        if (all.length) choices.push({ from: all, count: Number(v) || 1 });
      } else if (k.startsWith('any') && typeof v === 'number') {
        const from = tokenKeys(k, kind);
        if (from.length) choices.push({ from, count: v });
      } else if (v === true) {
        const key = tokenKeys(k, kind)[0];
        if (key) fixed.push(key);
      }
    }
    return { fixed, choices };
  });
  if (sets.length <= 1) return sets[0] ?? { fixed: [], choices: [] };
  const from = [...new Set(sets.flatMap((x: GrantSet) => [...x.fixed, ...x.choices.flatMap((c) => c.from)]))];
  const count = Math.max(1, ...sets.map((x: GrantSet) => x.fixed.length + x.choices.reduce((n, c) => n + c.count, 0)));
  return { fixed: [], choices: [{ from, count }] };
}

// Categorias vazias: qualquer talento (Humano Variante 2014: { any: 1 }).
function featChoiceOf(feats: Json): CatalogSpecies['featChoice'] {
  const list = asArray(feats);
  const any = list.find((f: Json) => f?.anyFromCategory)?.anyFromCategory;
  if (any) return { categories: asArray(any.category), count: Number(any.count) || 1 };
  const free = list.find((f: Json) => typeof f?.any === 'number');
  return free ? { categories: [], count: Number(free.any) || 1 } : undefined;
}

// "ability" do 5etools: [{ "cha": 2, "choose": { "from": [...], "count": 2 } }], com
// "choose.weighted" ({ from, weights: [2, 1] }); "lineage" é a regra do MPMM/VRGR
// (+2/+1 ou +1/+1/+1 à escolha) ou da Custom Lineage (+2).
const ALL_ABILITIES = [...ABILITIES];
export function raceAbilityOptions(ability: Json, lineage?: Json): RaceAbilityOption[] {
  if (!ability && lineage === 'VRGR')
    return [
      { fixed: {}, choices: [{ from: ALL_ABILITIES, amount: 2 }, { from: ALL_ABILITIES, amount: 1 }] },
      { fixed: {}, choices: [1, 1, 1].map((amount) => ({ from: ALL_ABILITIES, amount })) },
    ];
  if (!ability && lineage) return [{ fixed: {}, choices: [{ from: ALL_ABILITIES, amount: 2 }] }];
  return asArray(ability)
    .filter((a: Json) => a && typeof a === 'object')
    .map((a: Json) => {
      const fixed: Partial<Record<Ability, number>> = {};
      for (const ab of ABILITIES) if (typeof a[ab] === 'number') fixed[ab] = a[ab];
      const c = a.choose;
      const choices: RaceAbilityOption['choices'] = [];
      if (c?.weighted) {
        const from = asArray(c.weighted.from).filter(isAbility);
        for (const w of asArray(c.weighted.weights)) choices.push({ from, amount: Number(w) || 1 });
      } else if (c) {
        const from = asArray(c.from).filter(isAbility);
        for (let i = 0; i < (Number(c.count) || 1); i++) choices.push({ from, amount: Number(c.amount) || 1 });
      }
      return { fixed, choices };
    })
    .filter((o: RaceAbilityOption) => o.choices.length || Object.keys(o.fixed).length);
}

// Raça + sub-raça: os bônus somam (Anão +2 CON, Anão da Colina +1 SAB).
function mergeAbility(race: Json, sub: Json): Json {
  const r = asArray(race);
  const s = asArray(sub);
  if (!s.length) return race;
  if (!r.length) return sub;
  return s.map((x: Json) => {
    const out = { ...r[0], ...x };
    if (r[0]?.choose && !x?.choose) out.choose = r[0].choose;
    return out;
  });
}

export function mergeGrants(...sets: (GrantSet | undefined)[]): GrantSet {
  return {
    fixed: [...new Set(sets.flatMap((x) => x?.fixed ?? []))],
    choices: sets.flatMap((x) => x?.choices ?? []),
  };
}

function abilityGrants(list: Json, max: number): AbilityGrant[] {
  return asArray(list)
    .filter((a: Json) => a && typeof a === 'object')
    .map((a: Json) => {
      const fixed: Partial<Record<Ability, number>> = {};
      for (const ab of ABILITIES) if (typeof a[ab] === 'number') fixed[ab] = a[ab];
      const c = a.choose;
      const from = asArray(c?.from).filter(isAbility);
      return {
        fixed,
        choose: from.length ? { from, count: Number(c.count) || 1, amount: Number(c.amount) || 1 } : undefined,
        max,
      };
    })
    .filter((a: AbilityGrant) => a.choose || Object.keys(a.fixed).length);
}

function parseSpellFilter(f: string) {
  const out: Pick<SpellGrantChoice, 'levels' | 'classes' | 'schools' | 'ritual'> = { levels: [], classes: [], schools: [] };
  for (const part of f.split('|')) {
    const [k, v = ''] = part.split('=');
    const vals = v.split(';').filter(Boolean);
    if (lc(k) === 'level') out.levels = vals.map(Number).filter((n) => !isNaN(n));
    else if (lc(k) === 'class') out.classes = vals.map(lc);
    else if (lc(k) === 'school') out.schools = vals.map((x) => x.toUpperCase());
    else if (lc(k) === 'components & miscellaneous' && vals.map(lc).includes('ritual')) out.ritual = true;
  }
  return out;
}

const USES: Record<string, string> = { daily: 'descanso longo', rest: 'descanso curto ou longo' };

export function spellGrantsFrom(list: Json): SpellGrantOption[] | undefined {
  const opts = asArray(list)
    .filter((o: Json) => o && typeof o === 'object')
    .map((o: Json) => {
      const opt: SpellGrantOption = {
        name: stripTags(String(o.name ?? '')),
        ability: typeof o.ability === 'string' && isAbility(o.ability) ? o.ability : undefined,
        abilityChoice: asArray(o.ability?.choose).filter(isAbility),
        fixed: [],
        choices: [],
      };
      const walk = (val: Json, note: string, atLevel: number) => {
        if (Array.isArray(val)) {
          for (const it of val) {
            if (typeof it === 'string') opt.fixed.push({ name: lc(it.split('|')[0].split('#')[0]).trim(), atLevel, note });
            else if (typeof it?.choose === 'string') opt.choices.push({ ...parseSpellFilter(it.choose), count: Number(it.count) || 1, atLevel, note });
          }
        } else if (val && typeof val === 'object')
          for (const [k, v] of Object.entries<Json>(val)) {
            if (k === 'daily' || k === 'rest')
              for (const [n, arr] of Object.entries<Json>(v ?? {})) walk(arr, `${n.replace(/e$/, '')}×/${USES[k]}`, atLevel);
            else if (k === 'will') walk(v, 'à vontade', atLevel);
            else if (k === 'ritual') walk(v, 'só como ritual', atLevel);
            // Disciplinas Elementais: custo em pontos (ex.: "2 Ki").
            else if (k === 'resource')
              for (const [n, arr] of Object.entries<Json>(v ?? {})) walk(arr, `${n} ${stripTags(String(o.resourceName ?? ''))}`.trim(), atLevel);
            else if (k === '_') walk(v, note, atLevel);
          }
      };
      for (const [kind, note] of [
        ['known', ''],
        ['prepared', 'Sempre preparada'],
        ['innate', ''],
      ] as const)
        for (const [lvl, val] of Object.entries<Json>(o[kind] ?? {})) {
          const atLevel = lvl === '_' ? 1 : Number(lvl);
          if (atLevel) walk(val, note, atLevel);
        }
      return opt;
    })
    .filter((o: SpellGrantOption) => o.fixed.length || o.choices.length);
  return opts.length ? opts : undefined;
}

// "thirsting blade|xphb", "initiate of high sorcery|dsotdq|initiate of high sorcery (nuitari)",
// "eldritch blast#c" ou { choose: "level=0|class=Warlock", entrySummary: "…" }.
function refName(r: Json): string {
  if (r && typeof r === 'object') return stripTags(String(r.entrySummary ?? r.entry ?? ''));
  const parts = String(r ?? '').split('|');
  return (parts[2] || parts[0]).split('#')[0].trim();
}

// Pré-requisitos em forma que dá para conferir: a lista são alternativas ("ou") e
// cada item exige tudo o que tem. O que não dá para conferir (campanha, item,
// "outro") não bloqueia.
function requirementsOf(pre: Json): CatalogRequirement[] {
  return asArray(pre).map((p: Json) => {
    const r: CatalogRequirement = {};
    for (const [k, v] of Object.entries<Json>(p ?? {})) {
      if (k === 'level') {
        if (typeof v === 'number') r.level = v;
        else if (v?.class?.name) {
          r.classLevel = { name: lc(v.class.name), level: Number(v.level) || 1 };
          if (v.subclass?.name) r.subclass = lc(v.subclass.name);
        } else r.level = Number(v?.level) || undefined;
      } else if (k === 'ability') r.abilities = asArray(v).filter((a: Json) => a && typeof a === 'object');
      else if (k === 'race') r.species = asArray(v).map((x: Json) => lc(x?.name ?? x));
      else if (k === 'feat') r.feats = asArray(v).map((x: Json) => lc(String(x).split('|')[0]));
      else if (k === 'feature') r.features = asArray(v).map((x: Json) => lc(refName(x)));
      else if (k === 'optionalfeature') r.optionalFeatures = asArray(v).map((x: Json) => lc(String(x).split('|')[0]));
      else if (k === 'pact') r.optionalFeatures = [...(r.optionalFeatures ?? []), `pact of the ${lc(v)}`];
      else if (k.startsWith('spellcasting')) r.spellcasting = true;
      else if (k === 'proficiency')
        r.armor = asArray(v)
          .map((x: Json) => x?.armor)
          .filter((a: Json) => ['light', 'medium', 'heavy', 'shield'].includes(a));
      else if (k === 'spell')
        for (const x of asArray(v)) {
          if (x && typeof x === 'object') {
            const cls = /class=([^|]+)/.exec(String(x.choose ?? ''))?.[1];
            if (cls && /level=0/.test(String(x.choose))) r.cantripOf = lc(cls);
          } else r.spells = [...(r.spells ?? []), lc(String(x).split('|')[0].split('#')[0])];
        }
    }
    return r;
  });
}

function prerequisiteText(pre: Json): string {
  return asArray(pre)
    .map((p: Json) =>
      Object.entries<Json>(p ?? {})
        .map(([k, v]) => {
          switch (k) {
            case 'level':
              return typeof v === 'number' ? `Nível ${v}+` : `${titleCase(String(v?.class?.name ?? ''))} ${v?.level ?? ''}+`.trim();
            case 'ability':
              return asArray(v)
                .map((a: Json) => Object.entries(a).map(([ab, n]) => `${ABILITY_ABBR[ab as Ability] ?? ab} ${n}+`).join(' ou '))
                .join(' ou ');
            case 'race':
            case 'background':
              return asArray(v).map((r: Json) => titleCase(String(r?.name ?? r) + (r?.subrace ? ` (${r.subrace})` : ''))).join(' ou ');
            case 'feat':
            case 'feature':
            case 'optionalfeature':
            case 'spell':
              return asArray(v).map(refName).filter(Boolean).map(titleCase).join(', ');
            case 'pact':
              return `Pact of the ${titleCase(String(v))}`;
            case 'spellcasting':
            case 'spellcasting2020':
            case 'spellcastingFeature':
            case 'spellcastingPrepared':
              return 'Conjurar magias';
            case 'proficiency':
              return asArray(v).map((x: Json) => Object.entries(x).map(([a, b]) => `Proficiência: ${b} ${a}`).join(', ')).join(' ou ');
            case 'campaign':
              return asArray(v).join(' ou ');
            case 'other':
              return String(v);
            case 'otherSummary':
              return String(v?.entrySummary ?? '');
            default:
              return '';
          }
        })
        .filter(Boolean)
        .join(', '),
    )
    .filter(Boolean)
    .join(' ou ');
}

const TEXT_LIMIT = 19000;
const clip = (s: string, n = TEXT_LIMIT) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);

const DC_HOOK: EntryHook = (e) => {
  if (e.type === 'abilityDc')
    return `${stripTags(e.name ?? 'Spell')} save DC = 8 + your Proficiency Bonus + your ${asArray(e.attributes).map((a) => ABILITY_ABBR[a as Ability] ?? a).join('/')} modifier`;
  if (e.type === 'abilityAttackMod')
    return `${stripTags(e.name ?? 'Spell')} attack modifier = your Proficiency Bonus + your ${asArray(e.attributes).map((a) => ABILITY_ABBR[a as Ability] ?? a).join('/')} modifier`;
  if (e.type === 'refOptionalfeature') return `• ${stripTags(String(e.optionalfeature).split('|')[0])}`;
  if (e.type === 'refFeat') return `• ${titleCase(String(e.feat).split('|')[0])}`;
  return undefined;
};
const text = (entries: Json, hook?: EntryHook) =>
  clip(entriesToText(entries, (e) => hook?.(e) ?? DC_HOOK(e)));

// ---- Itens ----

const DAMAGE: Record<string, string> = {
  A: 'Ácido',
  B: 'Concussão',
  C: 'Frio',
  F: 'Fogo',
  O: 'Energia',
  L: 'Elétrico',
  N: 'Necrótico',
  P: 'Perfurante',
  I: 'Veneno',
  Y: 'Psíquico',
  R: 'Radiante',
  S: 'Cortante',
  T: 'Trovejante',
};

const PROPERTIES: Record<string, string> = {
  '2H': 'Duas Mãos',
  A: 'Munição',
  AF: 'Munição (arma de fogo)',
  BF: 'Rajada',
  F: 'Acuidade',
  H: 'Pesada',
  L: 'Leve',
  LD: 'Recarga',
  R: 'Alcance',
  RLD: 'Recarregar',
  S: 'Especial',
  T: 'Arremesso',
  V: 'Versátil',
};

const ITEM_TYPES: Record<string, string> = {
  M: 'Arma corpo a corpo',
  R: 'Arma à distância',
  A: 'Munição',
  AF: 'Munição',
  LA: 'Armadura leve',
  MA: 'Armadura média',
  HA: 'Armadura pesada',
  S: 'Escudo',
  G: 'Equipamento',
  AT: 'Ferramenta de artesão',
  T: 'Ferramenta',
  INS: 'Instrumento musical',
  GS: 'Kit de jogo',
  SCF: 'Foco de conjuração',
  P: 'Poção',
  SC: 'Pergaminho',
  RG: 'Anel',
  WD: 'Varinha',
  RD: 'Bastão',
  ST: 'Cajado',
  MNT: 'Montaria',
  VEH: 'Veículo',
  SHP: 'Embarcação',
  TAH: 'Arreios',
  TG: 'Mercadoria',
  FD: 'Comida e bebida',
  $: 'Tesouro',
  $A: 'Objeto de arte',
  $G: 'Gema',
  $C: 'Moedas',
  EXP: 'Explosivo',
  OTH: 'Outro',
};

const ARMOR_KIND: Record<string, ArmorStats['kind']> = { LA: 'light', MA: 'medium', HA: 'heavy', S: 'shield' };
const ARMOR_NAMES = { light: 'leve', medium: 'média', heavy: 'pesada', shield: 'escudo' };

const typeCode = (t: unknown) => String(t ?? '').split('|')[0];

function itemStats(x: Json): ItemStats {
  const code = typeCode(x.type);
  const props = asArray(x.property).map((p: Json) => typeCode(typeof p === 'string' ? p : p?.uid));
  const out: ItemStats = { weight: Number(x.weight) || 0, value: Number(x.value) || 0, notes: '' };
  const notes: string[] = [];
  if (x.dmg1 && (x.weapon || code === 'M' || code === 'R')) {
    out.weapon = {
      damage: x.dmg1,
      damageType: DAMAGE[x.dmgType] ?? '',
      ranged: code === 'R',
      finesse: props.includes('F'),
      mastery: asArray(x.mastery).map((m) => typeCode(m))[0] ?? '',
      properties: props.map((p) => PROPERTIES[p] ?? p),
      category: x.weaponCategory ?? '',
    };
    if (x.dmg2) out.weapon.versatile = x.dmg2;
    if (parseInt(x.bonusWeapon, 10) > 0) out.weapon.bonus = parseInt(x.bonusWeapon, 10);
    notes.push(
      [`${x.dmg1} ${out.weapon.damageType}`.trim(), ...out.weapon.properties.map((p) => (p === 'Versátil' && x.dmg2 ? `Versátil (${x.dmg2})` : p)), x.range ? `alcance ${x.range}` : '']
        .filter(Boolean)
        .join(', '),
    );
  }
  if (ARMOR_KIND[code] && x.ac) {
    out.armor = { kind: ARMOR_KIND[code], ac: Number(x.ac) };
    if (Number(x.strength) > 0) out.armor.strength = Number(x.strength);
    if (x.stealth) out.armor.stealth = true;
    if (parseInt(x.bonusAc, 10) > 0) out.armor.bonus = parseInt(x.bonusAc, 10);
    notes.push(
      code === 'S'
        ? `CA +${x.ac}`
        : `CA ${x.ac}${code === 'LA' ? ' + DES' : code === 'MA' ? ' + DES (máx. 2)' : ''}, armadura ${ARMOR_NAMES[out.armor.kind]}${x.strength ? `, FOR ${x.strength}` : ''}${x.stealth ? ', desvantagem em Furtividade' : ''}`,
    );
  }
  const bonuses = itemBonusesOf(x);
  if (bonuses) out.bonuses = bonuses;
  if (x.reqAttune) out.attunement = true;
  out.notes = notes.join('; ');
  return out;
}

// Bônus de item maravilhoso, anel, foco... (bonusAc, bonusSavingThrow, ability...). O +N
// de armas e armaduras fica em weapon.bonus e armor.bonus. Manuais e tomos sobem o
// atributo de vez (o jogador muda na ficha), então ficam de fora.
function itemBonusesOf(x: Json): ItemBonuses | undefined {
  const n = (v: unknown) => parseInt(String(v ?? ''), 10) || 0;
  const b: ItemBonuses = {};
  const isArmor = !!ARMOR_KIND[typeCode(x.type)];
  if (n(x.bonusAc) && !isArmor) b.ac = n(x.bonusAc);
  if (n(x.bonusSavingThrow)) b.save = n(x.bonusSavingThrow);
  if (n(x.bonusAbilityCheck)) b.check = n(x.bonusAbilityCheck);
  if (n(x.bonusProficiencyBonus)) b.proficiency = n(x.bonusProficiencyBonus);
  if (n(x.bonusSpellAttack)) b.spellAttack = n(x.bonusSpellAttack);
  if (n(x.bonusSpellSaveDc)) b.spellDc = n(x.bonusSpellSaveDc);
  // Numa arma, valem só para ela (raro; fica de fora). Em braceletes e estandartes, para todas.
  const isWeapon = !!(x.weapon || ['M', 'R'].includes(typeCode(x.type)));
  if (n(x.bonusWeaponAttack) && !isWeapon) b.weaponAttack = n(x.bonusWeaponAttack);
  if (n(x.bonusWeaponDamage) && !isWeapon) b.weaponDamage = n(x.bonusWeaponDamage);
  // Sem armadura nem escudo / só armas à distância: o 5etools só diz no texto.
  if (b.ac && /bracers of defense/i.test(x.name)) b.unarmored = true;
  if (/bracers of archery/i.test(x.name)) b.rangedOnly = true;
  const ab = x.ability;
  if (ab && !/^(manual|tome) /i.test(x.name)) {
    for (const a of ABILITIES) {
      const set = Number(ab.static?.[a]);
      if (set > 0) (b.abilitySet ??= {})[a] = Math.min(30, set);
      const add = Number(ab[a]);
      if (add) (b.abilityAdd ??= {})[a] = Math.max(-5, Math.min(10, add));
    }
  }
  for (const k of ['ac', 'save', 'check', 'proficiency', 'spellAttack', 'spellDc', 'weaponAttack', 'weaponDamage'] as const)
    if (b[k] !== undefined) b[k] = Math.max(-5, Math.min(10, b[k]!));
  return Object.keys(b).some((k) => k !== 'unarmored' && k !== 'rangedOnly') ? b : undefined;
}

type ItemIndex = Map<string, Json>;
function itemIndex(items: Json[]): ItemIndex {
  const idx: ItemIndex = new Map();
  for (const x of items) idx.set(`${lc(x.name)}|${lc(x.source)}`, x);
  return idx;
}

const EQUIPMENT_TYPES: Record<string, string> = {
  weaponSimple: 'Arma simples à escolha',
  weaponMartial: 'Arma marcial à escolha',
  weaponSimpleMelee: 'Arma simples corpo a corpo à escolha',
  weaponMartialMelee: 'Arma marcial corpo a corpo à escolha',
  weaponSimpleRanged: 'Arma simples à distância à escolha',
  weaponMartialRanged: 'Arma marcial à distância à escolha',
  instrumentMusical: 'Instrumento musical à escolha',
  toolArtisan: 'Ferramenta de artesão à escolha',
  setGaming: 'Kit de jogo à escolha',
  focusSpellcastingArcane: 'Foco arcano',
  focusSpellcastingDruidic: 'Foco druídico',
  focusSpellcastingHoly: 'Símbolo sagrado',
};

// "weaponMartialMelee" → arma marcial corpo a corpo; undefined quando a escolha não é de arma.
export function weaponChoiceFilter(choice: string | undefined): ((w: WeaponStats) => boolean) | undefined {
  const m = /^weapon(Simple|Martial)?(Melee|Ranged)?$/.exec(choice ?? '');
  if (!m) return undefined;
  const category = m[1]?.toLowerCase();
  return (w) => (!category || w.category === category) && (!m[2] || w.ranged === (m[2] === 'Ranged'));
}

function equipmentItem(e: Json, idx: ItemIndex): { item?: EquipmentItem; gp: number } {
  if (typeof e === 'string') e = { item: e };
  if (e?.value != null && !e.item && !e.special) return { gp: Number(e.value) / 100 };
  const quantity = Number(e?.quantity) || 1;
  const gp = (Number(e?.containsValue) || 0) / 100;
  if (e?.special) return { item: { name: capitalize(stripTags(String(e.special))), quantity }, gp };
  if (e?.equipmentType)
    return { item: { name: EQUIPMENT_TYPES[e.equipmentType] ?? e.equipmentType, quantity, choice: String(e.equipmentType) }, gp };
  if (!e?.item) return { gp };
  const [name, source = 'phb'] = String(e.item).split('|');
  const found = idx.get(`${lc(name)}|${lc(source)}`);
  const stats = found ? itemStats(found) : undefined;
  return {
    item: { name: e.displayName ? titleCase(e.displayName) : (found?.name ?? titleCase(name)), quantity, ...stats },
    gp,
  };
}

function equipmentGroups(defaultData: Json, idx: ItemIndex): EquipmentOption[][] {
  return asArray(defaultData).map((group: Json) =>
    Object.keys(group ?? {})
      .sort((a, b) => (a === '_' ? -1 : b === '_' ? 1 : a.localeCompare(b)))
      .map((key) => {
        const opt: EquipmentOption = { key: key === '_' ? '_' : key.toUpperCase(), items: [], gp: 0 };
        for (const e of asArray(group[key])) {
          const r = equipmentItem(e, idx);
          if (r.item) opt.items.push(r.item);
          opt.gp += r.gp;
        }
        opt.gp = Math.round(opt.gp * 100) / 100;
        return opt;
      }),
  );
}

// Armas à escolha ("uma arma marcial", "duas armas simples"): uma escolha por unidade,
// pelo nome da arma do catálogo. Sem escolha válida, fica o rótulo ("Arma marcial à escolha").
export function resolveWeaponChoices(
  items: EquipmentItem[],
  pickOf: (index: number, unit: number) => string | undefined,
  weapons: CatalogItem[],
): EquipmentItem[] {
  return items.flatMap((it, i) => {
    const ok = weaponChoiceFilter(it.choice);
    if (!ok) return [it];
    return Array.from({ length: it.quantity }, (_, u): EquipmentItem => {
      const name = pickOf(i, u);
      const w = name ? weapons.find((x) => x.name === name && x.weapon && ok(x.weapon)) : undefined;
      if (!w) return { ...it, quantity: 1 };
      return { name: w.name, quantity: 1, weight: w.weight, value: w.value, weapon: w.weapon, notes: w.notes };
    });
  });
}

// ---- Classes ----

const parseLevel = (x: unknown) => parseInt(String(x), 10) || 0;

function countsFrom(progression: Json): number[] {
  if (Array.isArray(progression)) return Array.from({ length: 20 }, (_, i) => Number(progression[i] ?? progression.at(-1)) || 0);
  const out: number[] = [];
  let total = 0;
  for (let l = 1; l <= 20; l++) {
    total += Number(progression?.[l]) || 0;
    out.push(total);
  }
  return out;
}

function picksFrom(x: Json): CatalogPick[] {
  return [
    ...asArray(x.featProgression).map((p: Json) => ({
      name: p.name,
      kind: 'feat' as const,
      categories: asArray(p.category),
      counts: countsFrom(p.progression),
    })),
    ...asArray(x.optionalfeatureProgression).map((p: Json) => ({
      name: p.name,
      kind: 'optional' as const,
      categories: asArray(p.featureType),
      counts: countsFrom(p.progression),
    })),
  ];
}

function spellcastingFrom(x: Json, tables: Json): CatalogSpellcasting | undefined {
  if (!x.casterProgression && !x.spellcastingAbility) return undefined;
  const sc: CatalogSpellcasting = {
    ability: isAbility(x.spellcastingAbility) ? x.spellcastingAbility : undefined,
    progression: x.casterProgression,
    cantrips: x.cantripProgression ? countsFrom(x.cantripProgression) : undefined,
  };
  // "<$level$> / 2 + <$cha_mod$>" (2014): o total depende do atributo, calculado na ficha.
  const formula = typeof x.preparedSpells === 'string' ? x.preparedSpells : '';
  if (formula.includes('<$level$>')) sc.preparedDivisor = Number(/<\$level\$>\s*\/\s*(\d+)/.exec(formula)?.[1]) || 1;
  const known = x.preparedSpellsProgression ?? x.spellsKnownProgression;
  if (known) sc.spells = countsFrom(known);
  else if (x.spellsKnownProgressionFixed) {
    let t = 0;
    sc.spells = x.spellsKnownProgressionFixed.map((n: number) => (t += n));
  }
  for (const g of asArray(tables)) {
    if (g.rowsSpellProgression)
      sc.slots = g.rowsSpellProgression.map((r: number[]) => Array.from({ length: 9 }, (_, i) => Number(r[i]) || 0));
    const labels = asArray(g.colLabels).map((l) => lc(stripTags(String(l))));
    const si = labels.indexOf('spell slots');
    const li = labels.indexOf('slot level');
    if (si >= 0 && li >= 0)
      sc.pact = asArray(g.rows).map((r: Json[]) => ({ slots: parseLevel(r[si]), level: parseLevel(stripTags(String(r[li]))) }));
  }
  return sc;
}

function armorFrom(list: Json): CatalogClass['armor'] {
  const s = asArray(list).map((a: Json) => lc(stripTags(typeof a === 'string' ? a : (a?.proficiency ?? a?.full ?? '')))).join(' ');
  return { light: s.includes('light'), medium: s.includes('medium'), heavy: s.includes('heavy'), shields: s.includes('shield') };
}

const WEAPON_WORDS: Record<string, string> = { simple: 'Armas simples', martial: 'Armas marciais' };
const listText = (list: Json) =>
  asArray(list)
    .map((w: Json) => (typeof w === 'string' ? (WEAPON_WORDS[w] ?? titleCase(stripTags(w))) : stripTags(w?.full ?? w?.proficiency ?? '')))
    .filter(Boolean)
    .join(', ');

interface ClassFile {
  classes: Json[];
  subclasses: Json[];
  features: Map<string, Json>;
  subFeatures: Map<string, Json>;
}

function readClassFile(file: Json): ClassFile {
  const features = new Map<string, Json>();
  for (const f of resolveCopies(asArray(file?.classFeature)))
    features.set(lc(`${f.name}|${f.className}|${f.classSource ?? 'PHB'}|${f.level}|${f.source}`), f);
  const subFeatures = new Map<string, Json>();
  for (const f of resolveCopies(asArray(file?.subclassFeature)))
    subFeatures.set(
      lc(`${f.name}|${f.className}|${f.classSource ?? 'PHB'}|${f.subclassShortName}|${f.subclassSource ?? 'PHB'}|${f.level}|${f.source}`),
      f,
    );
  return { classes: asArray(file?.class), subclasses: resolveCopies(asArray(file?.subclass)), features, subFeatures };
}

function classFeatureKey(uid: string) {
  const [name, className, classSource, level, source] = uid.split('|');
  const cs = classSource || 'PHB';
  return lc(`${name}|${className}|${cs}|${level}|${source || cs}`);
}

function subFeatureKey(uid: string) {
  const [name, className, classSource, short, scSource, level, source] = uid.split('|');
  const ss = scSource || 'PHB';
  return lc(`${name}|${className}|${classSource || 'PHB'}|${short}|${ss}|${level}|${source || ss}`);
}

// Uma característica vira um ou mais itens: as referências internas
// (refSubclassFeature, ex.: "Improved Critical") viram entradas próprias.
function collectFeature(f: Json, cf: ClassFile, out: CatalogFeature[], minLevel = 0, depth = 0) {
  if (!f || depth > 4) return;
  const nested: Json[] = [];
  const hook: EntryHook = (e) => {
    if (e.type === 'refClassFeature') {
      nested.push(cf.features.get(classFeatureKey(String(e.classFeature))));
      return '';
    }
    if (e.type === 'refSubclassFeature') {
      nested.push(cf.subFeatures.get(subFeatureKey(String(e.subclassFeature))));
      return '';
    }
    if (e.type === 'options') {
      const names = asArray(e.entries)
        .map((o: Json) => DC_HOOK(o) ?? (o?.name ? `• ${stripTags(o.name)}` : ''))
        .filter(Boolean);
      return names.length ? `Opções (escolha ${e.count ?? 1}):\n${names.join('\n')}` : '';
    }
    return undefined;
  };
  const body = text(f.entries, hook);
  out.push({ name: stripTags(f.name), level: Math.max(minLevel, Number(f.level) || 1), text: body });
  for (const n of nested) collectFeature(n, cf, out, minLevel, depth + 1);
}

interface SpellBlock {
  name: string;
  spells: CatalogSubclassDetail['spells'];
  extras: SpellListExtra[];
}

function spellListExtra(filter: string, atLevel: number, count?: number): SpellListExtra {
  const out: SpellListExtra = { atLevel, names: [], levels: [], classes: [], schools: [], sources: [] };
  for (const part of filter.split('|')) {
    const [k, v = ''] = part.split('=');
    const vals = v.split(';').filter((x) => x && !x.startsWith('!'));
    if (lc(k) === 'level') out.levels = vals.map(Number).filter((n) => !isNaN(n));
    else if (lc(k) === 'class') out.classes = vals.map(lc);
    else if (lc(k) === 'school') out.schools = vals.map((x) => SCHOOLS[x.toUpperCase()] ?? x);
    else if (lc(k) === 'source') out.sources = vals.map((x) => x.toUpperCase());
  }
  if (count !== undefined) out.count = count;
  return out;
}

// additionalSpells do 5etools: cada bloco é uma opção (Alma Divina tem cinco). Nomes em
// prepared/known/innate ficam sempre preparados; "expanded" e os filtros (all/choose)
// viram acesso extra à lista. Chave "s1" é por círculo de magia; as demais, nível na classe.
function spellBlocks(list: Json, minLevel: number): SpellBlock[] {
  const blocks = asArray(list).filter((b: Json) => b && typeof b === 'object');
  return blocks.map((block: Json) => {
    const fixed = new Map<number, string[]>();
    const extras: SpellListExtra[] = [];
    for (const kind of ['prepared', 'known', 'innate', 'expanded']) {
      for (const [key, val] of Object.entries<Json>(block[kind] ?? {})) {
        const byCircle = key.startsWith('s');
        const level = Math.max(minLevel, byCircle ? 1 : parseLevel(key));
        const items = Array.isArray(val) ? val : Object.values(val ?? {}).flat();
        const names: string[] = [];
        for (const it of items) {
          if (typeof it === 'string') names.push(titleCase(it.split('|')[0].split('#')[0]));
          else if (typeof it?.all === 'string') extras.push(spellListExtra(it.all, level));
          else if (typeof it?.choose === 'string') extras.push(spellListExtra(it.choose, level, Number(it.count) || 1));
        }
        if (!names.length) continue;
        if (kind === 'expanded' || byCircle) extras.push({ ...spellListExtra('', level), names: names.map(lc) });
        else fixed.set(level, [...(fixed.get(level) ?? []), ...names]);
      }
    }
    const spells = [...fixed.entries()].sort((a, b) => a[0] - b[0]).map(([level, spells]) => ({ level, spells: unique(spells) }));
    const name = stripTags(String(block.name ?? '')) || spells.flatMap((s) => s.spells).join(', ');
    return { name, spells, extras };
  });
}

const accessFrom = (blocks: SpellBlock[]): SpellAccessOption[] | undefined =>
  blocks.some((b) => b.extras.length) ? blocks.map((b) => ({ name: b.name, extras: b.extras })) : undefined;

// Escolas do Cavaleiro Arcano e do Trapaceiro Arcano no PHB 2014 (na 5.5 a escolha é livre).
const SCHOOL_LIMITS: Record<string, CatalogSubclass['schoolLimit']> = {
  'eldritch knight|phb': { schools: ['Abjuração', 'Evocação'], freeAt: [3, 8, 14, 20] },
  'arcane trickster|phb': { schools: ['Encantamento', 'Ilusão'], freeAt: [3, 8, 14, 20] },
};

export interface ClassBuild {
  summary: CatalogClass;
  detail: CatalogClassDetail;
}

function buildClasses(files: Json[], published: Published, idx: ItemIndex): ClassBuild[] {
  const out: ClassBuild[] = [];
  for (const file of files) {
    const cf = readClassFile(file);
    for (const c of cf.classes) {
      const classId = CLASS_BY_EN[lc(c.name)];
      if (!classId || c._copy) continue;
      const base = origin(c, published);
      const feats = asArray(c.classFeatures).map((f: Json) =>
        typeof f === 'string' ? { uid: f, sub: false } : { uid: String(f.classFeature), sub: !!f.gainSubclassFeature },
      );
      const subclassLevel = parseLevel(feats.find((f) => f.sub)?.uid.split('|')[3]) || 3;
      const asiLevels = feats.filter((f) => /^ability score improvement\|/i.test(f.uid)).map((f) => parseLevel(f.uid.split('|')[3]));
      const picks = picksFrom(c);
      if (asiLevels.length)
        picks.push({
          name: 'Aumento de Atributo ou talento',
          kind: 'feat',
          categories: ['G', ''],
          counts: Array.from({ length: 20 }, (_, i) => asiLevels.filter((l) => l <= i + 1).length),
        });
      const skills = asArray(c.startingProficiencies?.skills)[0] ?? {};
      const skillChoices = skills.choose
        ? { from: asArray(skills.choose.from).map((s: string) => toSkill(s)).filter(Boolean), count: skills.choose.count ?? 2 }
        : { from: Object.keys(SKILLS) as Skill[], count: Number(skills.any) || 2 };

      const features: CatalogFeature[] = [];
      for (const f of feats) {
        if (f.sub) continue; // "Subclass Feature": o conteúdo vem da subclasse
        collectFeature(cf.features.get(classFeatureKey(f.uid)), cf, features);
      }

      const subclasses: CatalogSubclass[] = [];
      const subDetails: Record<string, CatalogSubclassDetail> = {};
      for (const sc of cf.subclasses) {
        if (lc(sc.className) !== lc(c.name) || lc(sc.classSource ?? 'PHB') !== lc(c.source)) continue;
        const so = origin(sc, published);
        const adapted = so.legacy && !base.legacy;
        const minLevel = adapted ? subclassLevel : 0;
        const sfeatures: CatalogFeature[] = [];
        for (const uid of asArray(sc.subclassFeatures))
          collectFeature(cf.subFeatures.get(subFeatureKey(String(uid))), cf, sfeatures, minLevel);
        // Subclasse pré-5.5 que repete uma característica da classe 5.5 (ex.: Channel
        // Divinity dos juramentos antigos): onde as regras divergirem, vale a da classe.
        const classNames = new Set(features.map((f) => lc(f.name)));
        const conflicts: string[] = [];
        if (adapted)
          for (const f of sfeatures)
            if (classNames.has(lc(f.name))) {
              conflicts.push(f.name);
              f.text = `[Compatibilidade 5.5] A classe 5.5 também tem "${f.name}": onde as regras divergirem (usos, recarga, nível), vale a da classe; o que esta subclasse acrescenta continua valendo.\n\n${f.text}`;
            }
        const blocks = spellBlocks(sc.additionalSpells, minLevel);
        const schoolLimit = SCHOOL_LIMITS[lc(`${sc.shortName ?? sc.name}|${sc.source}`)];
        const summary: CatalogSubclass = {
          ...so,
          adapted,
          shortName: sc.shortName ?? sc.name,
          spellcasting: spellcastingFrom(sc, sc.subclassTableGroups),
          picks: picksFrom(sc),
          ...(accessFrom(blocks) ? { spellAccess: accessFrom(blocks) } : {}),
          ...(schoolLimit ? { schoolLimit } : {}),
        };
        subclasses.push(summary);
        subDetails[catalogKey(summary)] = {
          features: sfeatures,
          spells: blocks[0]?.spells ?? [],
          ...(blocks.length > 1 ? { spellOptions: blocks.map((b) => ({ name: b.name, spells: b.spells })) } : {}),
          conflicts: unique(conflicts),
        };
      }

      const classBlocks = spellBlocks(c.additionalSpells, 0);
      out.push({
        summary: {
          ...base,
          classId,
          hitDie: c.hd?.faces ?? CLASSES[classId].hitDie,
          saves: asArray(c.proficiency).filter(isAbility),
          primary: asArray(c.primaryAbility)
            .map((p: Json) => ABILITY_LIST(Object.keys(p)))
            .join(' ou '),
          skillChoices,
          weapons: listText(c.startingProficiencies?.weapons),
          tools: listText(c.startingProficiencies?.tools),
          toolGrants: grantsFrom(c.startingProficiencies?.toolProficiencies, 'tool'),
          armor: armorFrom(c.startingProficiencies?.armor),
          subclassLevel: base.legacy ? subclassLevel : 3,
          subclassTitle: c.subclassTitle ?? 'Subclasse',
          spellcasting: spellcastingFrom(c, c.classTableGroups),
          ...(accessFrom(classBlocks) ? { spellAccess: accessFrom(classBlocks) } : {}),
          masteries: c.itemMasteriesProgression ? masteryTotals(c.itemMasteriesProgression) : undefined,
          picks,
          equipment: equipmentGroups(c.startingEquipment?.defaultData, idx),
          equipmentText: text(c.startingEquipment?.entries ?? c.startingEquipment?.default),
          subclasses: subclasses.sort((a, b) => a.name.localeCompare(b.name)),
        },
        detail: { features, spells: classBlocks[0]?.spells ?? [], subclasses: subDetails },
      });
    }
  }
  return out;
}

// itemMasteriesProgression é {"1": 3, "4": 4}: o total a partir daquele nível.
function masteryTotals(p: Json): number[] {
  const out: number[] = [];
  let cur = 0;
  for (let l = 1; l <= 20; l++) {
    if (p?.[l] != null) cur = Number(p[l]);
    out.push(cur);
  }
  return out;
}

// ---- Espécies ----

const SIZE_CODES: Record<string, string> = { T: 'Tiny', S: 'Small', M: 'Medium', L: 'Large' };

function speedOf(s: Json): { speed: number; text: string } {
  if (typeof s === 'number') return { speed: s, text: `${s} pés` };
  if (s && typeof s === 'object') {
    const walk = Number(s.walk) || 30;
    const extra = Object.entries<Json>(s)
      .filter(([k]) => k !== 'walk')
      .map(([k, v]) => `${{ fly: 'voo', swim: 'natação', climb: 'escalada', burrow: 'escavação' }[k] ?? k} ${v === true ? 'igual' : `${v?.number ?? v} pés`}`);
    return { speed: walk, text: [`${walk} pés`, ...extra].join(', ') };
  }
  return { speed: 30, text: '30 pés' };
}

function traitsOf(entries: Json): CatalogTrait[] {
  return asArray(entries)
    .filter((e: Json) => e && typeof e === 'object' && e.name)
    .map((e: Json) => ({ name: stripTags(e.name), text: text(e.entries ?? e.entry) }));
}

// Sub-raça (ou cópia com outro nome, como Goblin (Dankwood) AWM) cuja reimpressão
// pré-5.5 é a própria raça base: ali ela virou opção dentro da raça ou nem existe mais
// (Aasimar VGM → MPMM: Caído, Protetor e Flagelo; Shifter ERLW → MPMM). Essa
// reimpressão não a substitui; uma espécie própria substitui (Elf (Eladrin) MTF →
// Eladrin MPMM), e a versão 5.5 da raça também (Elf (High) PHB → Elf XPHB).
function subraceOrigin(r: Json, published: Published): CatalogOrigin {
  const o = origin(r, published);
  if (!r._parent || !o.superseded) return o;
  const kept = asArray(r.reprintedAs)
    .map((x: Json) => String((typeof x === 'string' ? x : x?.uid) ?? '').split('|'))
    .filter(([name, source = '']) => !(lc(name) === lc(r._parent) && isPre55({ source }, published)));
  return {
    ...o,
    superseded: kept.length > 0,
    supersededLegacy: o.legacy && kept.some(([, source = '']) => source && isPre55({ source }, published)),
  };
}

function buildSpecies(file: Json, published: Published): CatalogSpecies[] {
  const subraces = asArray(file?.subrace);
  const sameRace = (r: Json, sub: Json) => lc(r.name) === lc(sub.raceName) && lc(r.source) === lc(sub.raceSource);
  // Sub-raça sem nome é a versão padrão da raça (ex.: Humano 2014 com +1 em tudo).
  // Cópia com outro nome (Goblin (Dankwood) AWM ← Goblin VGM) é variação da base.
  const withParent = asArray(file?.race).map((r: Json) =>
    r?._copy?.name && lc(r._copy.name) !== lc(r.name) ? { ...r, _parent: r._copy.name } : r,
  );
  const races = resolveCopies(withParent).map((r) => {
    const std = subraces.find((s) => !s?.name && !s?._copy && sameRace(r, s));
    // Raça 2014 com sub-raças obrigatórias (Elf, Dwarf…); "Variant; …" são opcionais.
    const required = !std && subraces.some((s) => s?.name && !/^variant/i.test(s.name) && sameRace(r, s));
    // Sub-raças nomeadas (Variant…) partem da raça sem a versão padrão.
    return {
      ...r,
      ...(std?.ability ? { ability: mergeAbility(r.ability, std.ability) } : {}),
      _ownAbility: r.ability,
      _requiresSubrace: required,
    };
  });
  const all: Json[] = [...races];
  for (const sub of subraces) {
    if (!sub?.name || sub._copy) continue;
    const race = races.find((r) => sameRace(r, sub));
    if (!race) continue;
    let entries = asArray(race.entries);
    for (const e of asArray(sub.entries)) {
      const over = e?.data?.overwrite;
      const i = over ? entries.findIndex((x: Json) => x?.name === over) : -1;
      entries = i >= 0 ? entries.map((x: Json, j: number) => (j === i ? e : x)) : [...entries, e];
    }
    all.push({
      ...race,
      ...sub,
      name: `${race.name} (${sub.name})`,
      entries,
      ability: mergeAbility(race._ownAbility, sub.ability),
      lineage: sub.lineage ?? race.lineage,
      _requiresSubrace: false,
      speed: sub.speed ?? race.speed,
      size: sub.size ?? race.size,
      edition: sub.edition ?? race.edition,
      // Subraça de espécie que ganhou versão 5.5 também é substituída.
      reprintedAs: sub.reprintedAs ?? race.reprintedAs,
      _parent: race.name,
    });
  }
  return all
    .filter((r) => r?.name && r.source)
    .map((r) => {
      const { speed, text: speedText } = speedOf(r.speed);
      const sk = skillsFrom(r.skillProficiencies);
      return {
        ...subraceOrigin(r, published),
        size: asArray(r.size).map((s: string) => SIZE_CODES[s] ?? s),
        speed,
        speedText,
        darkvision: Number(r.darkvision) || 0,
        abilityText: abilityText(r.ability) || (r.lineage ? '+2/+1 ou +1/+1/+1 à escolha' : ''),
        abilities: raceAbilityOptions(r.ability, r.lineage),
        ...(r._requiresSubrace ? { requiresSubrace: true } : {}),
        skills: sk.skills,
        skillText: sk.text,
        skillChoice: sk.choice,
        languages: proficiencyText(r.languageProficiencies, LANGUAGE_ANY),
        grants: mergeGrants(
          grantsFrom(r.skillProficiencies, 'skill'),
          grantsFrom(r.toolProficiencies, 'tool'),
          grantsFrom(r.languageProficiencies, 'lang'),
          grantsFrom(r.skillToolLanguageProficiencies),
        ),
        featChoice: featChoiceOf(r.feats),
        spells: spellGrantsFrom(r.additionalSpells),
        traits: traitsOf(r.entries),
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name));
}

// ---- Antecedentes ----

function featChoice(feats: Json): { feat: string; featRef?: { name: string; source: string } } {
  const key = Object.keys(asArray(feats)[0] ?? {})[0];
  if (!key) return { feat: '' };
  const [namePart, source = 'phb'] = key.split('|');
  const [base, choice] = namePart.split(';').map((s) => s.trim());
  return {
    feat: titleCase(base) + (choice ? ` (${titleCase(choice)})` : ''),
    featRef: { name: base, source: source.toUpperCase() },
  };
}

function findFeatures(entries: Json, out: CatalogTrait[] = []): CatalogTrait[] {
  for (const e of asArray(entries)) {
    if (!e || typeof e !== 'object') continue;
    if (e.name && (/^feature/i.test(e.name) || e.data?.isFeature)) out.push({ name: stripTags(e.name).replace(/^Feature:\s*/i, ''), text: text(e.entries) });
    else if (e.entries) findFeatures(e.entries, out);
  }
  return out;
}

function buildBackgrounds(file: Json, published: Published, idx: ItemIndex): CatalogBackground[] {
  return resolveCopies(asArray(file?.background))
    .filter((b) => b?.name && b.source)
    .map((b) => {
      const choose = asArray(b.ability)[0]?.choose;
      const sk = skillsFrom(b.skillProficiencies);
      return {
        ...origin(b, published),
        abilities: asArray(choose?.weighted?.from ?? choose?.from).filter(isAbility),
        ...featChoice(b.feats),
        skills: sk.skills,
        skillText: sk.text,
        skillChoice: sk.choice,
        tools: proficiencyText(b.toolProficiencies, TOOL_ANY),
        languages: proficiencyText(b.languageProficiencies, LANGUAGE_ANY),
        grants: mergeGrants(
          grantsFrom(b.skillProficiencies, 'skill'),
          grantsFrom(b.toolProficiencies, 'tool'),
          grantsFrom(b.languageProficiencies, 'lang'),
          grantsFrom(b.skillToolLanguageProficiencies),
        ),
        equipment: equipmentGroups(b.startingEquipment, idx),
        traits: findFeatures(b.entries),
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name));
}

// ---- Talentos e opções de classe ----

// No PHB 2014 o Aumento de Atributo é uma característica de classe (não um talento):
// entra como opção do "Aumento de Atributo ou talento" das classes 2014.
const ASI_2014: Json = {
  name: 'Ability Score Improvement',
  source: 'PHB',
  edition: 'classic',
  ability: [
    { choose: { from: ALL_ABILITIES, amount: 2 } },
    { choose: { from: ALL_ABILITIES, count: 2 } },
  ],
  repeatable: true,
  entries: ["Increase one ability score of your choice by 2, or two ability scores of your choice by 1. You can't increase an ability score above 20 using this feature."],
};

function buildFeats(file: Json, published: Published): CatalogFeat[] {
  const feats = resolveCopies(asArray(file?.feat));
  if (!feats.some((f) => lc(f?.name) === 'ability score improvement' && isPre55(f, published))) feats.push(ASI_2014);
  return feats
    .filter((f) => f?.name)
    .map((f) => ({
      ...origin(f, published),
      category: asArray(f.category)[0] ?? '',
      prerequisite: prerequisiteText(f.prerequisite),
      requires: requirementsOf(f.prerequisite),
      exclusiveCategories: asArray(asArray(f.prerequisite).find((p: Json) => p?.exclusiveFeatCategory)?.exclusiveFeatCategory),
      grants: mergeGrants(
        grantsFrom(f.skillProficiencies, 'skill'),
        grantsFrom(f.toolProficiencies, 'tool'),
        grantsFrom(f.languageProficiencies, 'lang'),
        grantsFrom(f.skillToolLanguageProficiencies),
      ),
      expertise: asArray(f.expertise).reduce((n: number, e: Json) => n + (Number(e?.anyProficientSkill) || 0), 0),
      weapons: asArray(f.weaponProficiencies).flatMap((w: Json) =>
        Object.entries<Json>(w ?? {})
          .filter(([, v]) => v === true)
          .map(([k]) => (k === 'improvised' ? 'Armas improvisadas' : titleCase(k.split('|')[0]))),
      ),
      armor: asArray(f.armorProficiencies).flatMap((a: Json) =>
        Object.entries<Json>(a ?? {})
          .filter(([, v]) => v === true)
          .map(([k]) => (k === 'shield' ? 'shields' : k))
          .filter((k): k is 'light' | 'medium' | 'heavy' | 'shields' => ['light', 'medium', 'heavy', 'shields'].includes(k)),
      ),
      abilities: abilityGrants(f.ability, asArray(f.category)[0] === 'EB' ? 30 : 20),
      saveFromAbility: asArray(f.savingThrowProficiencies).some((x: Json) => x?.choose),
      spells: spellGrantsFrom(f.additionalSpells),
      repeatable: !!f.repeatable,
      text: text(f.entries),
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

function buildOptionalFeatures(file: Json, published: Published): CatalogOptionalFeature[] {
  return resolveCopies(asArray(file?.optionalfeature))
    .filter((f) => f?.name)
    .map((f) => ({
      ...origin(f, published),
      types: asArray(f.featureType),
      prerequisite: prerequisiteText(f.prerequisite),
      requires: requirementsOf(f.prerequisite),
      ...(spellGrantsFrom(f.additionalSpells) ? { spells: spellGrantsFrom(f.additionalSpells) } : {}),
      text: text(f.entries),
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

// ---- Montagem ----

export interface CharacterCatalogFiles {
  classFiles: Json[];
  races: Json;
  backgrounds: Json;
  feats: Json;
  optionalFeatures: Json;
  items: Json;
  itemsBase: Json;
  books: Json;
  adventures: Json;
}

export interface CharacterCatalogBuild {
  catalog: CharacterCatalog;
  details: Map<string, CatalogClassDetail>; // chave: catalogKey da classe
}

function allItems(items: Json, itemsBase: Json): Json[] {
  return resolveCopies([...asArray(itemsBase?.baseitem), ...asArray(items?.item)]);
}

export function buildCharacterCatalog(f: CharacterCatalogFiles): CharacterCatalogBuild {
  const { published, names } = publishedDates(f.books, f.adventures);
  Object.assign(names, HOMEBREW_BOOKS);
  const idx = itemIndex(allItems(f.items, f.itemsBase));
  const classes = buildClasses(withHomebrew(f.classFiles), published, idx);
  const catalog: CharacterCatalog = {
    available: true,
    books: {},
    classes: classes.map((c) => c.summary).sort((a, b) => a.name.localeCompare(b.name) || Number(a.legacy) - Number(b.legacy)),
    species: buildSpecies(f.races, published),
    backgrounds: buildBackgrounds(f.backgrounds, published, idx),
    feats: buildFeats(f.feats, published),
    optionalFeatures: buildOptionalFeatures(f.optionalFeatures, published),
  };
  const used = new Set<string>();
  const mark = (xs: { source: string }[]) => xs.forEach((x) => used.add(x.source));
  mark(catalog.classes);
  catalog.classes.forEach((c) => mark(c.subclasses));
  mark(catalog.species);
  mark(catalog.backgrounds);
  mark(catalog.feats);
  mark(catalog.optionalFeatures);
  for (const s of used) catalog.books[s] = names[s] ?? s;
  return { catalog, details: new Map(classes.map((c) => [catalogKey(c.summary), c.detail])) };
}

// ---- Magias ----

const SCHOOLS: Record<string, string> = {
  A: 'Abjuração',
  C: 'Conjuração',
  D: 'Adivinhação',
  E: 'Encantamento',
  V: 'Evocação',
  I: 'Ilusão',
  N: 'Necromancia',
  T: 'Transmutação',
  P: 'Psiônica',
};

const UNITS: Record<string, [string, string]> = {
  action: ['ação', 'ações'],
  bonus: ['ação bônus', 'ações bônus'],
  reaction: ['reação', 'reações'],
  minute: ['minuto', 'minutos'],
  hour: ['hora', 'horas'],
  day: ['dia', 'dias'],
  round: ['rodada', 'rodadas'],
  turn: ['turno', 'turnos'],
  week: ['semana', 'semanas'],
  year: ['ano', 'anos'],
};
const unit = (n: number, u: string) => `${n} ${UNITS[u]?.[n === 1 ? 0 : 1] ?? u}`;

function castingTime(time: Json): string {
  return asArray(time)
    .map((t: Json) => `${unit(Number(t.number) || 1, t.unit)}${t.condition ? `, ${stripTags(t.condition)}` : ''}`)
    .join(' ou ');
}

function distance(d: Json): string {
  if (!d) return '';
  switch (d.type) {
    case 'self':
      return 'Pessoal';
    case 'touch':
      return 'Toque';
    case 'sight':
      return 'Visão';
    case 'unlimited':
      return 'Ilimitado';
    case 'feet':
      return `${d.amount} pés`;
    case 'miles':
      return `${d.amount} milha${d.amount === 1 ? '' : 's'}`;
    default:
      return d.amount ? `${d.amount} ${d.type}` : String(d.type ?? '');
  }
}

const AREAS: Record<string, string> = {
  radius: 'raio',
  sphere: 'esfera',
  cone: 'cone',
  line: 'linha',
  cube: 'cubo',
  hemisphere: 'hemisfério',
  emanation: 'emanação',
  cylinder: 'cilindro',
};

function rangeText(r: Json): string {
  if (!r) return '';
  if (r.type === 'point') return distance(r.distance);
  if (r.type === 'special') return 'Especial';
  if (AREAS[r.type]) return `Pessoal (${AREAS[r.type]} de ${distance(r.distance)})`;
  return distance(r.distance) || String(r.type ?? '');
}

function componentsText(c: Json): string {
  if (!c) return '';
  const parts: string[] = [];
  if (c.v) parts.push('V');
  if (c.s) parts.push('S');
  if (c.m) parts.push(`M (${stripTags(typeof c.m === 'string' ? c.m : (c.m.text ?? ''))})`);
  if (c.r) parts.push('R');
  return parts.join(', ');
}

function durationText(list: Json): { text: string; concentration: boolean } {
  let concentration = false;
  const text = asArray(list)
    .map((d: Json) => {
      switch (d.type) {
        case 'instant':
          return 'Instantânea';
        case 'timed': {
          const t = unit(Number(d.duration?.amount) || 1, d.duration?.type);
          if (d.concentration) concentration = true;
          return d.concentration ? `Concentração, até ${t}` : t;
        }
        case 'permanent':
          return asArray(d.ends).includes('trigger') ? 'Até ser dissipada ou ativada' : 'Até ser dissipada';
        case 'special':
          return 'Especial';
        default:
          return String(d.type ?? '');
      }
    })
    .join(' ou ');
  return { text, concentration };
}

const SAVE_ABILITY: Record<string, Ability> = {
  strength: 'str',
  dexterity: 'dex',
  constitution: 'con',
  intelligence: 'int',
  wisdom: 'wis',
  charisma: 'cha',
};
const DAMAGE_TYPE: Record<string, string> = Object.fromEntries(
  Object.entries({ A: 'acid', B: 'bludgeoning', C: 'cold', F: 'fire', O: 'force', L: 'lightning', N: 'necrotic', P: 'piercing', I: 'poison', Y: 'psychic', R: 'radiant', S: 'slashing', T: 'thunder' }).map(
    ([k, en]) => [en, DAMAGE[k]],
  ),
);

// Ataque, salvaguarda e dano da magia, pelos campos do 5etools e pelas tags {@damage}/{@scaledamage}.
function spellCombatFields(s: Json): Pick<CatalogSpell, 'attack' | 'save' | 'damage' | 'damageType' | 'upcast'> {
  const out: Pick<CatalogSpell, 'attack' | 'save' | 'damage' | 'damageType' | 'upcast'> = {};
  const atk = asArray(s.spellAttack)[0];
  if (atk === 'M') out.attack = 'melee';
  else if (atk === 'R') out.attack = 'ranged';
  const save = SAVE_ABILITY[lc(asArray(s.savingThrow)[0])];
  if (save) out.save = save;
  const type = DAMAGE_TYPE[lc(asArray(s.damageInflict)[0])];
  if (type) out.damageType = type;
  const scaling = asArray(s.scalingLevelDice)[0]?.scaling;
  const dice = scaling?.['1'] ?? /\{@damage ([^}|]+)/.exec(JSON.stringify(s.entries ?? ''))?.[1];
  if (dice && /^[\dd+\s-]+$/.test(dice)) out.damage = dice.replace(/\s/g, '').slice(0, 40);
  const up = /\{@scaledamage [^|}]+\|[^|}]+\|([^|}]+)/.exec(JSON.stringify(s.entriesHigherLevel ?? ''))?.[1];
  if (up && /^\d+d\d+$/.test(up.trim())) out.upcast = up.trim();
  return out;
}

export interface SpellCatalogFiles {
  spellFiles: Json[];
  sources: Json; // spells/sources.json: listas de classe por magia
  books: Json;
  adventures: Json;
}

export function buildSpellCatalog(f: SpellCatalogFiles): CatalogSpell[] {
  const { published } = publishedDates(f.books, f.adventures);
  const spells = resolveCopies(f.spellFiles.flatMap((file) => asArray(file?.spell)));
  return spells
    .filter((s) => s?.name)
    .map((s) => {
      const lists = f.sources?.[s.source]?.[s.name] ?? {};
      const classes = unique(
        [...asArray(lists.class), ...asArray(lists.classVariant)].map((c: Json) => `${c.name}|${c.source}`),
      );
      const dur = durationText(s.duration);
      return {
        ...origin(s, published),
        level: Number(s.level) || 0,
        school: SCHOOLS[s.school] ?? s.school ?? '',
        castingTime: castingTime(s.time),
        range: rangeText(s.range),
        components: componentsText(s.components),
        duration: dur.text,
        concentration: dur.concentration,
        ritual: !!s.meta?.ritual,
        classes,
        text: clip([text(s.entries), text(s.entriesHigherLevel)].filter(Boolean).join('\n\n'), 11000),
        ...spellCombatFields(s),
      };
    })
    .sort((a, b) => a.level - b.level || a.name.localeCompare(b.name));
}

// ---- Itens (busca no assistente) ----

const RARITY: Record<string, string> = {
  common: 'comum',
  uncommon: 'incomum',
  rare: 'raro',
  'very rare': 'muito raro',
  legendary: 'lendário',
  artifact: 'artefato',
  varies: 'varia',
  unknown: 'desconhecida',
  'unknown (magic)': 'mágico',
};

// Armas, armaduras e escudos +1, +2 e +3: variantes genéricas do DMG (sobre o PHB 2014) e
// do DMG 2024 (sobre o PHB 2024), uma por item base. O preço sai da raridade.
const GENERIC_VARIANT = /^\+[123] (Weapon|Armor|Shield)( \(\*\))?$/;
const VARIANT_BASE: Record<string, string> = { dmg: 'phb', xdmg: 'xphb' };

export function magicVariantItems(magicVariants: Json, bases: Json[]): Json[] {
  const out: Json[] = [];
  for (const v of asArray(magicVariants?.magicvariant)) {
    const kind = GENERIC_VARIANT.exec(v?.name ?? '')?.[1];
    const inh = v?.inherits;
    const baseSource = VARIANT_BASE[lc(inh?.source)];
    if (!kind || !baseSource) continue;
    const { namePrefix, entries, ...rest } = inh;
    for (const b of bases) {
      if (lc(b?.source) !== baseSource || b._isItemGroup) continue;
      const code = typeCode(b.type);
      const fits =
        kind === 'Weapon'
          ? (code === 'M' || code === 'R') && !!b.dmg1 && lc(b.name) !== 'net'
          : kind === 'Armor'
            ? code === 'LA' || code === 'MA' || code === 'HA'
            : code === 'S';
      if (!fits) continue;
      const filled = JSON.stringify(asArray(entries)).replace(/\{=(\w+)[^}]*\}/g, (_, k: string) => String(inh[k] ?? b[k] ?? ''));
      out.push({ ...b, ...rest, name: `${namePrefix ?? ''}${b.name}`, value: 0, entries: JSON.parse(filled) });
    }
  }
  return out;
}

export function buildItemCatalog(f: { items: Json; itemsBase: Json; magicVariants?: Json; books: Json; adventures: Json }): CatalogItem[] {
  const { published } = publishedDates(f.books, f.adventures);
  const base = allItems(f.items, f.itemsBase);
  const known = new Set(base.map((x) => `${lc(x?.name)}|${lc(x?.source)}`));
  const variants = magicVariantItems(f.magicVariants, asArray(f.itemsBase?.baseitem)).filter(
    (x) => !known.has(`${lc(x.name)}|${lc(x.source)}`),
  );
  return [...base, ...variants]
    .filter((x) => x?.name && !x._isItemGroup)
    .map((x) => ({
      ...origin(x, published),
      ...itemStats(x),
      type: ITEM_TYPES[typeCode(x.type)] ?? (x.wondrous ? 'Item maravilhoso' : 'Item'),
      rarity: x.rarity && x.rarity !== 'none' ? (RARITY[x.rarity] ?? String(x.rarity)) : '',
      attunement: !!x.reqAttune,
      text: clip(text(x.entries), 4000),
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
}
