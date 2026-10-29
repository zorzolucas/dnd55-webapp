import { describe, expect, it } from 'vitest';
import type { CatalogItem } from './catalog5etools';
import { newCharacterSheet } from './character';
import { addToInventory, catalogToNewItem, formatPrice, itemPrice, pay, purseValue } from './market';

const purse = (p: Partial<Record<'cp' | 'sp' | 'ep' | 'gp' | 'pp', number>>) => ({ cp: 0, sp: 0, ep: 0, gp: 0, pp: 0, ...p });

const item = (p: Partial<CatalogItem>): CatalogItem =>
  ({ name: 'Item', source: 'XPHB', weight: 0, value: 0, notes: '', type: 'Equipamento', rarity: '', attunement: false, text: '', ...p }) as CatalogItem;

describe('pagamento', () => {
  it('gasta moedas menores primeiro', () => {
    expect(pay(purse({ cp: 50, gp: 2 }), 30)).toEqual(purse({ cp: 20, gp: 2 }));
  });

  it('quebra uma moeda maior e devolve troco', () => {
    expect(pay(purse({ gp: 3 }), 50)).toEqual(purse({ gp: 2, sp: 5 }));
    expect(pay(purse({ cp: 7, sp: 1 }), 15)).toEqual(purse({ cp: 2 }));
    expect(pay(purse({ pp: 1 }), 1)).toEqual(purse({ gp: 9, sp: 9, cp: 9 }));
  });

  it('recusa quando falta dinheiro e mantém o total certo', () => {
    expect(pay(purse({ gp: 1 }), 101)).toBeNull();
    const before = purse({ cp: 3, sp: 4, ep: 1, gp: 12, pp: 1 });
    const after = pay(before, 1234)!;
    expect(purseValue(after)).toBe(purseValue(before) - 1234);
    expect(Object.values(after).every((n) => n >= 0)).toBe(true);
  });

  it('formata preços', () => {
    expect(formatPrice(1505)).toBe('15 PO 5 PC');
    expect(formatPrice(250)).toBe('2 PO 5 PP');
    expect(formatPrice(0)).toBe('grátis');
  });
});

describe('preço e compra', () => {
  it('usa o valor do 5etools ou o preço sugerido por raridade', () => {
    expect(itemPrice(item({ value: 1500 }))).toBe(1500);
    expect(itemPrice(item({ rarity: 'incomum' }))).toBe(40000);
    expect(itemPrice(item({ rarity: 'incomum', type: 'Poção' }))).toBe(20000);
    expect(itemPrice(item({ rarity: 'artefato' }))).toBe(0);
  });

  it('compra soma ao inventário, desconta a bolsa e cria ataque para arma', () => {
    const sheet = { ...newCharacterSheet('Teste'), currency: purse({ gp: 20 }) };
    const sword = item({
      name: 'Longsword',
      value: 1500,
      weight: 3,
      type: 'Arma corpo a corpo',
      weapon: { damage: '1d8', damageType: 'cortante', ranged: false, finesse: false, mastery: 'Sap', properties: [], category: 'martial' },
    });
    const once = addToInventory(sheet, catalogToNewItem(sword, 1), 1500, sword)!;
    expect(once.currency).toEqual(purse({ gp: 5 }));
    expect(once.attacks).toHaveLength(1);
    expect(once.attacks[0].proficient).toBe(false);
    const twice = addToInventory({ ...once, currency: purse({ gp: 20 }) }, catalogToNewItem(sword, 1), 1500, sword)!;
    expect(twice.inventory).toHaveLength(1);
    expect(twice.inventory[0].quantity).toBe(2);
    expect(twice.attacks).toHaveLength(1);
    expect(addToInventory(once, catalogToNewItem(sword, 1), 1500, sword)).toBeNull();
  });
});

describe('item customizado com propriedades', () => {
  it('guarda dano e bônus e já cria o ataque da arma', () => {
    const s = newCharacterSheet('Kaela');
    const weapon = { damage: '1d12', damageType: 'Trovão', ranged: false, finesse: false, category: 'martial', mastery: '', properties: [] };
    const out = addToInventory(s, { name: 'Martelo do Avô', quantity: 1, weight: 5, notes: '', gear: { weapon, bonuses: { ac: 1 }, attunement: true } }, 0)!;
    expect(out.inventory[0]).toMatchObject({ weapon, bonuses: { ac: 1 }, attunement: true });
    expect(out.attacks[0]).toMatchObject({ name: 'Martelo do Avô', damage: '1d12', itemBonus: true });
  });
});
