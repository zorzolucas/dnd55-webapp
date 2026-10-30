import type { CatalogItem } from './catalog5etools';
import type { CharacterSheet } from './character';
import type { Edition } from './data';
import { addToInventory, catalogToNewItem, itemPrice, purseValue, type Coin, type Purse } from './market';

// Gerador de tesouro: o mestre escolhe os tipos (moedas, gemas, armas, poções...) e a
// qualidade, que é a raridade dos itens mágicos e, para moedas, gemas e objetos de arte,
// a faixa de ND das tabelas de tesouro do Livro do Mestre (loot.json do 5etools).
// Os itens saem do catálogo de itens do 5etools, já filtrado pela edição.

export const LOOT_KINDS = {
  coins: 'Moedas',
  gems: 'Gemas',
  art: 'Objetos de arte',
  weapons: 'Armas e munição',
  armor: 'Armaduras e escudos',
  potions: 'Poções',
  scrolls: 'Pergaminhos',
  magic: 'Outros itens mágicos',
  gear: 'Equipamento',
} as const;
export type LootKind = keyof typeof LOOT_KINDS;

// As raridades como o catálogo grava; também servem de rótulo.
export const LOOT_QUALITIES = ['comum', 'incomum', 'raro', 'muito raro', 'lendário'] as const;
export type LootQuality = (typeof LOOT_QUALITIES)[number];

// Raridade que o DMG 2024 recomenda para cada patamar de jogo.
export const LOOT_QUALITY_HINT: Record<LootQuality, string> = {
  comum: 'Bugigangas e itens simples (ND 0–4)',
  incomum: 'Níveis 1–4 (ND 0–4)',
  raro: 'Níveis 5–10 (ND 5–10)',
  'muito raro': 'Níveis 11–16 (ND 11–16)',
  lendário: 'Níveis 17–20 (ND 17+)',
};

// De onde vêm as moedas: cada opção é um jeito de calcular a quantia.
export const LOOT_ORIGINS = {
  monster: 'De um monstro (individual)',
  body: 'De um corpo (o que sobrou nos bolsos)',
  chest: 'De uma caixa ou baú',
  safe: 'De um cofre',
  lair: 'De um covil (tesouro acumulado)',
} as const;
export type LootOrigin = keyof typeof LOOT_ORIGINS;
export const LOOT_ORIGIN_HINT: Record<LootOrigin, string> = {
  monster: 'Tesouro individual do Livro do Mestre pela faixa de ND.',
  body: 'Metade do tesouro individual.',
  chest: 'Três tesouros individuais somados.',
  safe: 'Metade das moedas de um covil.',
  lair: 'Moedas do tesouro de covil do Livro do Mestre.',
};

// Faixa de ND das tabelas de moedas: 0–4, 5–10, 11–16, 17+.
const BAND: Record<LootQuality, number> = { comum: 0, incomum: 0, raro: 1, 'muito raro': 2, lendário: 3 };

export interface LootOptions {
  kinds: LootKind[];
  quality: LootQuality;
  count: number; // itens (ou gemas, objetos de arte) de cada tipo
  origin: LootOrigin;
  edition: Edition;
  rng?: () => number;
}

export interface LootLine {
  key: string;
  kind: LootKind;
  name: string;
  quantity: number;
  value: number; // PC por unidade (moedas: o total; item mágico: preço sugerido pela raridade)
  item?: CatalogItem;
  coins?: Purse;
}

export interface LootResult {
  lines: LootLine[];
  empty: LootKind[]; // tipos sem nenhum item nessa qualidade
}

// ---- Dados ----

// "2d8*10", "1d4-1", "3d6"
export function rollFormula(f: string, rng: () => number = Math.random): number {
  const m = /^(\d+)d(\d+)([+-]\d+)?(?:\*(\d+))?$/.exec(f.replace(/\s/g, ''));
  if (!m) return 0;
  let total = Number(m[3] ?? 0);
  for (let i = 0; i < Number(m[1]); i++) total += 1 + Math.floor(rng() * Number(m[2]));
  return Math.max(0, total) * Number(m[4] ?? 1);
}

type CoinRoll = Partial<Record<Coin, string>>;

// DMG 2024: uma fórmula por faixa.
const INDIVIDUAL_2024: CoinRoll[] = [{ gp: '3d6' }, { gp: '2d8*10' }, { pp: '2d10*10' }, { pp: '2d8*100' }];
const HOARD_2024: CoinRoll[] = [{ gp: '2d4*100' }, { gp: '8d10*100' }, { gp: '8d8*1000' }, { gp: '6d10*10000' }];

// DMG 2014: o tesouro individual é uma tabela de d100; o de covil tem moedas fixas.
const INDIVIDUAL_2014: [number, CoinRoll][][] = [
  [
    [30, { cp: '5d6' }],
    [60, { sp: '4d6' }],
    [70, { ep: '3d6' }],
    [95, { gp: '3d6' }],
    [100, { pp: '1d6' }],
  ],
  [
    [30, { cp: '4d6*100', ep: '1d6*10' }],
    [60, { sp: '6d6*10', gp: '2d6*10' }],
    [70, { ep: '3d6*10', gp: '2d6*10' }],
    [95, { gp: '4d6*10' }],
    [100, { gp: '2d6*10', pp: '3d6' }],
  ],
  [
    [20, { sp: '4d6*100', gp: '1d6*100' }],
    [35, { ep: '1d6*100', gp: '1d6*100' }],
    [75, { gp: '2d6*100', pp: '1d6*10' }],
    [100, { gp: '2d6*100', pp: '2d6*10' }],
  ],
  [
    [15, { ep: '2d6*1000', gp: '8d6*100' }],
    [55, { gp: '1d6*1000', pp: '1d6*100' }],
    [100, { gp: '1d6*1000', pp: '2d6*100' }],
  ],
];
const HOARD_2014: CoinRoll[] = [
  { cp: '6d6*100', sp: '3d6*100', gp: '2d6*10' },
  { cp: '2d6*100', sp: '2d6*1000', gp: '6d6*100', pp: '3d6*10' },
  { gp: '4d6*1000', pp: '5d6*100' },
  { gp: '12d6*1000', pp: '8d6*1000' },
];

function rollTable(quality: LootQuality, hoard: boolean, edition: Edition, rng: () => number): Purse {
  const band = BAND[quality];
  let roll: CoinRoll;
  if (edition === '2014' && !hoard) {
    const d100 = 1 + Math.floor(rng() * 100);
    roll = INDIVIDUAL_2014[band].find(([max]) => d100 <= max)![1];
  } else {
    roll = (edition === '2014' ? HOARD_2014 : hoard ? HOARD_2024 : INDIVIDUAL_2024)[band];
  }
  const out: Purse = { cp: 0, sp: 0, ep: 0, gp: 0, pp: 0 };
  for (const [c, f] of Object.entries(roll) as [Coin, string][]) out[c] = rollFormula(f, rng);
  return out;
}

// Monstro: tesouro individual. Corpo: metade dele (o que sobrou nos bolsos). Baú: três
// individuais somados. Cofre: metade do tesouro de covil. Covil: o acumulado inteiro.
export function rollCoins(
  quality: LootQuality,
  origin: LootOrigin,
  edition: Edition,
  rng: () => number = Math.random,
): Purse {
  if (origin === 'lair') return rollTable(quality, true, edition, rng);
  if (origin === 'safe' || origin === 'body') {
    const p = rollTable(quality, origin === 'safe', edition, rng);
    for (const c of Object.keys(p) as Coin[]) p[c] = Math.ceil(p[c] / 2);
    return p;
  }
  const out = rollTable(quality, false, edition, rng);
  for (let i = 1; i < (origin === 'chest' ? 3 : 1); i++) {
    const more = rollTable(quality, false, edition, rng);
    for (const c of Object.keys(out) as Coin[]) out[c] += more[c];
  }
  return out;
}

// ---- Itens ----

// Valores das gemas e objetos de arte (PO) de cada qualidade, como nas tabelas do DMG.
const GEM_GP: Record<LootQuality, number[]> = {
  comum: [10],
  incomum: [10, 50],
  raro: [50, 100],
  'muito raro': [500, 1000],
  lendário: [1000, 5000],
};
const ART_GP: Record<LootQuality, number[]> = {
  comum: [25],
  incomum: [25, 250],
  raro: [250, 750],
  'muito raro': [750, 2500],
  lendário: [2500, 7500],
};
// Equipamento comum por faixa de preço (PC).
const GEAR_CP: Record<LootQuality, [number, number]> = {
  comum: [1, 500],
  incomum: [500, 2500],
  raro: [2500, 10000],
  'muito raro': [10000, 50000],
  lendário: [50000, Infinity],
};

const WEAPON_TYPES = new Set(['Arma corpo a corpo', 'Arma à distância', 'Munição']);
const ARMOR_TYPES = new Set(['Armadura leve', 'Armadura média', 'Armadura pesada', 'Escudo']);
const GEAR_TYPES = new Set([
  'Equipamento',
  'Ferramenta de artesão',
  'Ferramenta',
  'Instrumento musical',
  'Kit de jogo',
  'Foco de conjuração',
  'Explosivo',
  'Comida e bebida',
  'Mercadoria',
]);
const NOT_MAGIC = new Set([
  ...WEAPON_TYPES,
  ...ARMOR_TYPES,
  'Poção',
  'Pergaminho',
  'Gema',
  'Objeto de arte',
  'Moedas',
  'Tesouro',
]);

// Armas e armaduras comuns também valem as sem magia; o resto precisa da raridade exata.
const magicOrPlain = (x: CatalogItem, q: LootQuality) => x.rarity === q || (q === 'comum' && !x.rarity);

export function lootPool(kind: LootKind, quality: LootQuality, items: CatalogItem[]): CatalogItem[] {
  switch (kind) {
    case 'coins':
      return [];
    case 'gems':
    case 'art': {
      const values = (kind === 'gems' ? GEM_GP : ART_GP)[quality].map((gp) => gp * 100);
      const type = kind === 'gems' ? 'Gema' : 'Objeto de arte';
      return items.filter((x) => x.type === type && values.includes(x.value));
    }
    case 'weapons':
      return items.filter((x) => WEAPON_TYPES.has(x.type) && magicOrPlain(x, quality));
    case 'armor':
      return items.filter((x) => ARMOR_TYPES.has(x.type) && magicOrPlain(x, quality));
    case 'potions':
      return items.filter((x) => x.type === 'Poção' && x.rarity === quality);
    case 'scrolls':
      return items.filter((x) => x.type === 'Pergaminho' && x.rarity === quality);
    case 'magic':
      return items.filter((x) => x.rarity === quality && !NOT_MAGIC.has(x.type));
    case 'gear': {
      const [lo, hi] = GEAR_CP[quality];
      return items.filter((x) => GEAR_TYPES.has(x.type) && !x.rarity && x.value >= lo && x.value < hi);
    }
  }
}

let seq = 0;
const lineKey = () => `loot${++seq}`;

const coinsLine = (coins: Purse): LootLine => ({
  key: lineKey(),
  kind: 'coins',
  name: 'Moedas',
  quantity: 1,
  value: purseValue(coins),
  coins,
});

const itemLine = (kind: LootKind, item: CatalogItem, quantity: number): LootLine => ({
  key: lineKey(),
  kind,
  name: item.name,
  quantity,
  value: itemPrice(item),
  item,
});

export function generateLoot(items: CatalogItem[], o: LootOptions): LootResult {
  const rng = o.rng ?? Math.random;
  const lines: LootLine[] = [];
  const empty: LootKind[] = [];
  for (const kind of Object.keys(LOOT_KINDS) as LootKind[]) {
    if (!o.kinds.includes(kind)) continue;
    if (kind === 'coins') {
      lines.push(coinsLine(rollCoins(o.quality, o.origin, o.edition, rng)));
      continue;
    }
    const pool = lootPool(kind, o.quality, items);
    if (!pool.length) {
      empty.push(kind);
      continue;
    }
    // Sorteio com reposição; repetidos viram quantidade.
    const picked = new Map<CatalogItem, number>();
    for (let i = 0; i < Math.max(1, o.count); i++) {
      const it = pool[Math.floor(rng() * pool.length)];
      picked.set(it, (picked.get(it) ?? 0) + 1);
    }
    for (const [it, n] of picked) lines.push(itemLine(kind, it, n));
  }
  return { lines, empty };
}

// Sorteia de novo uma linha, do mesmo tipo e quantidade.
export function rerollLootLine(line: LootLine, items: CatalogItem[], o: LootOptions): LootLine {
  const rng = o.rng ?? Math.random;
  if (line.kind === 'coins') return coinsLine(rollCoins(o.quality, o.origin, o.edition, rng));
  const pool = lootPool(line.kind, o.quality, items);
  const others = pool.filter((x) => x !== line.item);
  const from = others.length ? others : pool;
  if (!from.length) return line;
  return itemLine(line.kind, from[Math.floor(rng() * from.length)], line.quantity);
}

export const lootValue = (lines: LootLine[]) => lines.reduce((s, l) => s + l.value * (l.coins ? 1 : l.quantity), 0);

// Entrega o tesouro a uma ficha: moedas na bolsa e itens no inventário (de graça).
export function giveLoot(sheet: CharacterSheet, lines: LootLine[]): CharacterSheet {
  let out: CharacterSheet = { ...sheet, currency: { ...sheet.currency } };
  for (const l of lines) {
    if (l.coins) {
      for (const c of Object.keys(l.coins) as Coin[]) out.currency[c] += l.coins[c];
    } else if (l.item) {
      out = addToInventory(out, catalogToNewItem(l.item, l.quantity), 0, l.item)!;
    }
  }
  return out;
}
