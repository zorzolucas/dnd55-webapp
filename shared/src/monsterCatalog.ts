import { isPre55, resolveCopies, type Published } from './catalog5etools';
import type { Edition } from './data';
import { MONSTER_TYPE_NAMES, crOf } from './import5etools';
import { SIZES, SIZE_NAMES, crToNumber, type Size } from './monster';

// Índice de todos os monstros do 5etools, montado no servidor a partir dos
// bestiários (data/5etools ou FIVETOOLS_URL). Nada é copiado para o banco: o
// navegador filtra o índice e busca a ficha completa de um monstro quando abre
// ou adiciona ao bestiário (a conversão continua em import5etools).

// 5.5: livros a partir do PHB 2024.
// compat: pré-5.5 sem versão 5.5; numa mesa 5.5 entra com o ajuste de ND na importação.
// legacy: pré-5.5 que ganhou versão 5.5 (ex.: Goblin do MM 2014 → Goblin Warrior do MM 2024).
// Numa mesa 2014 valem compat e legacy, menos os que ganharam versão pré-5.5 mais nova
// (supersededLegacy, ex.: VGM → MPMM).
export type MonsterEdition = '55' | 'compat' | 'legacy';
export const MONSTER_EDITIONS: Record<MonsterEdition, string> = {
  '55': '5.5',
  compat: 'Compatível',
  legacy: 'Substituído',
};

// Filtro de edição da tela. Mesa 5.5: "5.5 e compatíveis" separa o que serve à mesa do
// resto. Mesa 2014: só os livros 2014, na versão mais recente de cada monstro.
export type EditionFilter = '55' | '55compat' | 'others' | '2014' | 'all';
export const EDITION_FILTERS: Record<Edition, [EditionFilter, string, string][]> = {
  '55': [
    ['55', 'Só 5.5', 'PHB/DMG/MM 2024, Arcana Unleashed, Ravenloft, Eberron, Heroes of Faerûn…'],
    ['55compat', '5.5 e compatíveis', 'Livros 5.5 e monstros anteriores que não ganharam versão 5.5 (ajustados ao adicionar)'],
    ['others', 'Demais', 'Versões pré-5.5 de monstros que já têm versão 5.5'],
    ['all', 'Todos', 'Todos os monstros do 5etools'],
  ],
  '2014': [
    ['2014', 'Só 2014', 'Livros anteriores às regras 2024, sem as versões substituídas por um livro 2014 mais novo (ex.: VGM → MPMM)'],
    ['all', 'Todos', 'Todos os monstros do 5etools, inclusive os 5.5'],
  ],
};
export const DEFAULT_EDITION_FILTER: Record<Edition, EditionFilter> = { '55': '55', '2014': '2014' };

export function editionVisible(m: Pick<CatalogMonster, 'edition' | 'supersededLegacy'>, f: EditionFilter): boolean {
  const e = m.edition;
  if (f === 'all') return true;
  if (f === '55') return e === '55';
  if (f === '55compat') return e !== 'legacy';
  if (f === '2014') return e !== '55' && !m.supersededLegacy;
  return e === 'legacy';
}

export const ENVIRONMENT_NAMES: Record<string, string> = {
  any: 'Qualquer',
  arctic: 'Ártico',
  coastal: 'Costa',
  desert: 'Deserto',
  forest: 'Floresta',
  grassland: 'Planície',
  hill: 'Colinas',
  mountain: 'Montanha',
  swamp: 'Pântano',
  underdark: 'Subterrâneo',
  underwater: 'Submerso',
  urban: 'Urbano',
  planar: 'Planar',
};

export interface CatalogMonster {
  name: string;
  source: string;
  page?: number;
  cr: string;
  crNum: number;
  sizes: Size[];
  type: string; // chave em inglês (humanoid, dragon…) ou "other"
  tags: string; // "goblinoid, wizard"
  environments: string[]; // chaves de ENVIRONMENT_NAMES
  legendary: boolean;
  spellcaster: boolean;
  npc: boolean;
  summon: boolean; // criatura de magia/classe (PV variáveis)
  edition: MonsterEdition;
  supersededLegacy?: boolean; // pré-5.5 com versão pré-5.5 mais nova (some na mesa 2014)
  reprintedAs?: string; // "Goblin Warrior|XMM"
  noToken?: boolean; // sem token no 5etools (os demais usam fivetoolsTokenUrl(name, source))
}

export interface MonsterCatalogIndex {
  available: boolean;
  monsters: CatalogMonster[];
  books: Record<string, string>; // sigla → nome do livro
  published: Published; // datas dos livros, para o ajuste pré-5.5 na conversão
}

type Json = any;
const asArray = (x: Json): Json[] => (Array.isArray(x) ? x : x == null ? [] : [x]);

function baseType(t: Json): string {
  const key = typeof t === 'string' ? t : typeof t?.type === 'string' ? t.type : '';
  return MONSTER_TYPE_NAMES[key] ? key : 'other';
}

const typeTags = (t: Json) =>
  asArray(t?.tags)
    .map((x) => (typeof x === 'string' ? x : [x?.prefix, x?.tag].filter(Boolean).join(' ')))
    .join(', ');

export const monsterKey = (m: { name: string; source: string }) => `${m.name}|${m.source}`;

export interface MonsterCatalogBuild {
  index: MonsterCatalogIndex;
  raw: Map<string, Json>; // monsterKey → JSON do 5etools com _copy resolvido
}

export function buildMonsterCatalog(f: { bestiaryFiles: Json[]; published: Published; books: Record<string, string> }): MonsterCatalogBuild {
  // _copy pode apontar para outro livro, então resolve com todos juntos.
  const originals = f.bestiaryFiles.flatMap((file) => asArray(file?.monster));
  // Como no 5etools, a cópia não herda reprintedAs do original (só o que ela mesma declara).
  const ownReprint = new Map(originals.map((m) => [monsterKey(m), m?.reprintedAs]));
  const all = resolveCopies(originals);
  const raw = new Map<string, Json>();
  const monsters: CatalogMonster[] = [];
  for (const m of all) {
    if (!m?.name || !m?.source) continue;
    const key = monsterKey(m);
    if (raw.has(key)) continue;
    raw.set(key, m);
    const { cr } = crOf(m.cr);
    const pre55 = isPre55(m, f.published);
    const reprints: string[] = asArray(ownReprint.get(key))
      .map((r) => (typeof r === 'string' ? r : r?.uid))
      .filter(Boolean);
    const reprinted = reprints[0];
    monsters.push({
      name: String(m.name),
      source: String(m.source),
      page: typeof m.page === 'number' ? m.page : undefined,
      cr: m.cr === undefined ? '—' : cr,
      crNum: m.cr === undefined ? -1 : crToNumber(cr),
      sizes: asArray(m.size).filter((s) => (SIZES as readonly string[]).includes(s)),
      type: baseType(m.type),
      tags: typeTags(m.type),
      environments: [...new Set(asArray(m.environment).map((e) => String(e).split(',')[0].trim()))].filter(
        (e) => ENVIRONMENT_NAMES[e],
      ),
      legendary: asArray(m.legendary).length > 0,
      spellcaster: asArray(m.spellcasting).length > 0,
      npc: !!m.isNpc,
      summon: !!(m.summonedBySpell || m.summonedByClass),
      edition: !pre55 ? '55' : reprinted ? 'legacy' : 'compat',
      supersededLegacy: pre55 && reprints.some((r) => isPre55({ source: r.split('|')[1] }, f.published)) ? true : undefined,
      reprintedAs: pre55 ? reprinted : undefined,
      noToken: m.hasToken ? undefined : true,
    });
  }
  monsters.sort((a, b) => a.name.localeCompare(b.name) || a.source.localeCompare(b.source));
  return { index: { available: true, monsters, books: f.books, published: f.published }, raw };
}

export const catalogSizeLabel = (m: CatalogMonster) => m.sizes.map((s) => SIZE_NAMES[s]).join(' ou ');
export const catalogTypeLabel = (m: CatalogMonster) =>
  `${MONSTER_TYPE_NAMES[m.type]?.[0] ?? 'Outro'}${m.tags ? ` (${m.tags})` : ''}`;

// Seções da tela de catálogo.
export type MonsterGrouping = 'type' | 'cr' | 'source' | 'none';

const CR_BANDS: [number, number, string][] = [
  [-1, 0, 'ND 0'],
  [0.1, 1, 'ND 1/8 a 1'],
  [2, 4, 'ND 2 a 4'],
  [5, 10, 'ND 5 a 10'],
  [11, 16, 'ND 11 a 16'],
  [17, 30, 'ND 17 ou mais'],
];

export function groupCatalogMonsters(
  list: CatalogMonster[],
  by: MonsterGrouping,
  books: Record<string, string> = {},
): { key: string; title: string; items: CatalogMonster[] }[] {
  if (by === 'none') return [{ key: 'all', title: 'Todos', items: list }];
  const groups = new Map<string, { key: string; title: string; order: string | number; items: CatalogMonster[] }>();
  for (const m of list) {
    let key: string;
    let title: string;
    let order: string | number;
    if (by === 'type') {
      key = m.type;
      title = MONSTER_TYPE_NAMES[m.type]?.[1] ?? 'Outros';
      order = m.type === 'other' ? '\uffff' : title;
    } else if (by === 'cr') {
      const i = Math.max(0, CR_BANDS.findIndex(([lo, hi]) => m.crNum >= lo && m.crNum <= hi));
      key = String(i);
      title = CR_BANDS[i][2];
      order = i;
    } else {
      key = m.source;
      title = books[m.source] ? `${books[m.source]} (${m.source})` : m.source;
      order = title;
    }
    if (!groups.has(key)) groups.set(key, { key, title, order, items: [] });
    groups.get(key)!.items.push(m);
  }
  return [...groups.values()]
    .sort((a, b) => (typeof a.order === 'number' ? (a.order as number) - (b.order as number) : String(a.order).localeCompare(String(b.order), 'pt-BR')))
    .map(({ key, title, items }) => ({ key, title, items }));
}

// Tipo base a partir do texto livre do monstro ("Fada (goblinoid)", "Enxame de Feras…",
// "dragon"), para filtrar o bestiário pelas mesmas chaves do catálogo.
const typeNorm = (t: string) => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const TYPE_WORDS: [string, string][] = Object.entries(MONSTER_TYPE_NAMES).flatMap(([key, [one, many]]) => [
  [typeNorm(many), key],
  [typeNorm(one), key],
  [key, key],
]);

export function monsterTypeKey(type: string): string {
  const t = typeNorm(type);
  let best: { at: number; key: string } | null = null;
  for (const [word, key] of TYPE_WORDS) {
    const at = t.search(new RegExp(`(^|[^a-z])${word.replace(/[-]/g, '\\-')}([^a-z]|$)`));
    if (at >= 0 && (!best || at < best.at)) best = { at, key };
  }
  return best?.key ?? 'other';
}
