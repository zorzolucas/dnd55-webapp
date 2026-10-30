import { describe, expect, it } from 'vitest';
import type { CatalogItem } from './catalog5etools';
import { newCharacterSheet } from './character';
import {
  generateLoot,
  giveLoot,
  lootPool,
  lootValue,
  rerollLootLine,
  rollCoins,
  rollFormula,
  type LootOptions,
} from './lootGenerator';

const item = (p: Partial<CatalogItem>): CatalogItem =>
  ({
    name: 'Item',
    source: 'XDMG',
    weight: 0,
    value: 0,
    notes: '',
    type: 'Equipamento',
    rarity: '',
    attunement: false,
    text: '',
    ...p,
  }) as CatalogItem;

const ITEMS = [
  item({ name: 'Azurite', type: 'Gema', value: 1000 }),
  item({ name: 'Bloodstone', type: 'Gema', value: 5000 }),
  item({ name: 'Black Opal', type: 'Gema', value: 100000 }),
  item({ name: 'Silver ewer', type: 'Objeto de arte', value: 2500 }),
  item({
    name: 'Longsword',
    type: 'Arma corpo a corpo',
    value: 1500,
    weapon: {
      damage: '1d8',
      damageType: 'cortante',
      ranged: false,
      finesse: false,
      mastery: 'Sap',
      properties: [],
      category: 'martial',
    },
  }),
  item({ name: '+1 Longsword', type: 'Arma corpo a corpo', rarity: 'incomum' }),
  item({ name: 'Chain Mail', type: 'Armadura pesada', value: 7500 }),
  item({ name: 'Potion of Healing', type: 'Poção', rarity: 'comum', value: 5000 }),
  item({ name: 'Potion of Greater Healing', type: 'Poção', rarity: 'incomum' }),
  item({ name: 'Spell Scroll (1st Level)', type: 'Pergaminho', rarity: 'comum' }),
  item({ name: 'Bag of Holding', type: 'Item maravilhoso', rarity: 'incomum' }),
  item({ name: 'Ring of Protection', type: 'Anel', rarity: 'raro' }),
  item({ name: 'Rope', type: 'Equipamento', value: 100 }),
  item({ name: 'Spyglass', type: 'Equipamento', value: 100000 }),
];

// Sempre o mesmo "aleatório" para os testes.
const seq = (...xs: number[]) => {
  let i = 0;
  return () => xs[i++ % xs.length];
};

const opts = (o: Partial<LootOptions>): LootOptions => ({
  kinds: [],
  quality: 'incomum',
  count: 1,
  origin: 'monster',
  edition: '55',
  ...o,
});

describe('dados do tesouro', () => {
  it('rola fórmulas com multiplicador e modificador', () => {
    expect(rollFormula('2d8*10', () => 0.999)).toBe(160);
    expect(rollFormula('3d6', () => 0)).toBe(3);
    expect(rollFormula('1d4-1', () => 0)).toBe(0);
    expect(rollFormula('xyz')).toBe(0);
  });

  it('usa as moedas do DMG 2024 por faixa de ND', () => {
    expect(rollCoins('incomum', 'monster', '55', () => 0)).toMatchObject({ gp: 3, pp: 0 });
    expect(rollCoins('muito raro', 'monster', '55', () => 0)).toMatchObject({ gp: 0, pp: 20 });
    expect(rollCoins('raro', 'lair', '55', () => 0)).toMatchObject({ gp: 800 });
  });

  it('usa a tabela de d100 do DMG 2014', () => {
    // d100 = 1: 5d6 PC
    expect(rollCoins('comum', 'monster', '2014', () => 0)).toMatchObject({ cp: 5, gp: 0 });
    // d100 = 100: 1d6 PL
    expect(rollCoins('comum', 'monster', '2014', () => 0.999)).toMatchObject({ pp: 6, cp: 0 });
    expect(rollCoins('lendário', 'lair', '2014', () => 0)).toMatchObject({ gp: 12000, pp: 8000 });
  });

  it('muda as moedas pelo lugar onde o tesouro foi achado', () => {
    // Corpo: metade de 3d6 PO, arredondada para cima.
    expect(rollCoins('incomum', 'body', '55', () => 0)).toMatchObject({ gp: 2 });
    // Baú: três tesouros individuais (3d6 PO cada).
    expect(rollCoins('incomum', 'chest', '55', () => 0)).toMatchObject({ gp: 9 });
    // Cofre: metade do covil (2d4 × 100 PO).
    expect(rollCoins('incomum', 'safe', '55', () => 0)).toMatchObject({ gp: 100 });
  });
});

describe('itens por tipo e qualidade', () => {
  const names = (xs: CatalogItem[]) => xs.map((x) => x.name);

  it('gemas e arte pelo valor das tabelas', () => {
    expect(names(lootPool('gems', 'comum', ITEMS))).toEqual(['Azurite']);
    expect(names(lootPool('gems', 'incomum', ITEMS))).toEqual(['Azurite', 'Bloodstone']);
    expect(names(lootPool('gems', 'lendário', ITEMS))).toEqual(['Black Opal']);
    expect(names(lootPool('gems', 'raro', ITEMS))).toEqual(['Bloodstone']);
    expect(names(lootPool('art', 'comum', ITEMS))).toEqual(['Silver ewer']);
  });

  it('armas comuns incluem as sem magia; as outras pedem a raridade', () => {
    expect(names(lootPool('weapons', 'comum', ITEMS))).toEqual(['Longsword']);
    expect(names(lootPool('weapons', 'incomum', ITEMS))).toEqual(['+1 Longsword']);
    expect(names(lootPool('armor', 'comum', ITEMS))).toEqual(['Chain Mail']);
  });

  it('poções, pergaminhos e outros mágicos pela raridade', () => {
    expect(names(lootPool('potions', 'incomum', ITEMS))).toEqual(['Potion of Greater Healing']);
    expect(names(lootPool('scrolls', 'comum', ITEMS))).toEqual(['Spell Scroll (1st Level)']);
    expect(names(lootPool('magic', 'incomum', ITEMS))).toEqual(['Bag of Holding']);
    expect(names(lootPool('magic', 'raro', ITEMS))).toEqual(['Ring of Protection']);
  });

  it('equipamento pela faixa de preço', () => {
    expect(names(lootPool('gear', 'comum', ITEMS))).toEqual(['Rope']);
    expect(names(lootPool('gear', 'lendário', ITEMS))).toEqual(['Spyglass']);
  });
});

describe('gerar tesouro', () => {
  it('junta repetidos e avisa os tipos sem item', () => {
    const r = generateLoot(
      ITEMS,
      opts({ kinds: ['gems', 'potions', 'coins'], quality: 'comum', count: 3, rng: () => 0 }),
    );
    expect(r.lines.map((l) => [l.kind, l.name, l.quantity])).toEqual([
      ['coins', 'Moedas', 1],
      ['gems', 'Azurite', 3],
      ['potions', 'Potion of Healing', 3],
    ]);
    expect(r.empty).toEqual([]);
    expect(generateLoot(ITEMS, opts({ kinds: ['potions'], quality: 'lendário' })).empty).toEqual(['potions']);
  });

  it('item mágico sem preço vale o sugerido pela raridade', () => {
    const r = generateLoot(ITEMS, opts({ kinds: ['magic'], quality: 'incomum' }));
    expect(r.lines[0].value).toBe(40000);
    expect(lootValue(r.lines)).toBe(40000);
  });

  it('sorteia outra linha do mesmo tipo', () => {
    const o = opts({ kinds: ['gems'], quality: 'incomum', count: 2, rng: seq(0, 0) });
    const [line] = generateLoot(ITEMS, o).lines;
    const again = rerollLootLine(line, ITEMS, o);
    expect(again.name).toBe('Bloodstone');
    expect(again.quantity).toBe(2);
  });

  it('entrega moedas e itens à ficha', () => {
    const sheet = newCharacterSheet('Tess');
    sheet.currency.gp = 5;
    const r = generateLoot(
      ITEMS,
      opts({ kinds: ['coins', 'weapons', 'gems'], quality: 'comum', count: 2, rng: () => 0 }),
    );
    const out = giveLoot(sheet, r.lines);
    expect(out.currency.gp).toBe(8); // 5 + 3d6 PO (tudo 1)
    expect(out.inventory.map((x) => [x.name, x.quantity])).toEqual(
      expect.arrayContaining([
        ['Longsword', 2],
        ['Azurite', 2],
      ]),
    );
    // A arma vira ataque, como no mercado.
    expect(out.attacks.some((a) => a.name.includes('Longsword'))).toBe(true);
    expect(sheet.inventory).toHaveLength(0);
  });
});
