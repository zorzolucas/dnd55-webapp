import type { CatalogItem } from './catalog5etools';
import { itemGearFields, itemToEquipment, type GearFields } from './catalogSheet';
import { attackForItem, weaponAttack } from './equipment';
import type { CharacterSheet } from './character';

// Mercado: compra de itens com as moedas da ficha. Preços em peças de cobre (PC),
// como no 5etools.

export type Coin = keyof CharacterSheet['currency'];
export type Purse = CharacterSheet['currency'];

export const COIN_VALUE: Record<Coin, number> = { cp: 1, sp: 10, ep: 50, gp: 100, pp: 1000 };
export const COIN_LABEL: Record<Coin, string> = { cp: 'PC', sp: 'PP', ep: 'PE', gp: 'PO', pp: 'PL' };
const ASCENDING: Coin[] = ['cp', 'sp', 'ep', 'gp', 'pp'];

export const purseValue = (p: Purse) => ASCENDING.reduce((s, c) => s + p[c] * COIN_VALUE[c], 0);

// "1.234 PO 5 PP" (sem PE nem PL, como os preços do livro).
export function formatPrice(cp: number): string {
  if (cp <= 0) return 'grátis';
  const gp = Math.floor(cp / 100);
  const sp = Math.floor((cp % 100) / 10);
  const c = cp % 10;
  return [gp && `${gp.toLocaleString('pt-BR')} PO`, sp && `${sp} PP`, c && `${c} PC`].filter(Boolean).join(' ');
}

// Paga gastando primeiro as moedas menores; se faltar, quebra a menor moeda que
// sobrou e devolve o troco em PO/PP/PC. Devolve null se o dinheiro não basta.
export function pay(purse: Purse, price: number): Purse | null {
  if (price <= 0) return { ...purse };
  if (purseValue(purse) < price) return null;
  const out = { ...purse };
  let rest = price;
  for (const c of ASCENDING) {
    const use = Math.min(out[c], Math.floor(rest / COIN_VALUE[c]));
    out[c] -= use;
    rest -= use * COIN_VALUE[c];
  }
  if (rest > 0) {
    // Toda moeda que sobrou vale mais que o resto (senão teria sido usada).
    const coin = ASCENDING.find((c) => out[c] > 0)!;
    out[coin] -= 1;
    let change = COIN_VALUE[coin] - rest;
    for (const c of ['gp', 'sp', 'cp'] as const) {
      if (COIN_VALUE[c] >= COIN_VALUE[coin]) continue;
      out[c] += Math.floor(change / COIN_VALUE[c]);
      change %= COIN_VALUE[c];
    }
  }
  return out;
}

// Item mágico: tem raridade no 5etools. Fica a cargo do mestre.
export const isMagicItem = (item: Pick<CatalogItem, 'rarity'>) => !!item.rarity;

// Preço sugerido do DMG 2024 por raridade (em PO); consumíveis custam metade.
const RARITY_GP: Record<string, number> = {
  comum: 100,
  incomum: 400,
  raro: 4000,
  'muito raro': 40000,
  lendário: 200000,
};
const CONSUMABLE = new Set(['Poção', 'Pergaminho', 'Munição']);

export function itemPrice(item: Pick<CatalogItem, 'value' | 'rarity' | 'type'>): number {
  if (item.value) return item.value;
  const gp = RARITY_GP[item.rarity];
  if (!gp) return 0;
  return (CONSUMABLE.has(item.type) ? gp / 2 : gp) * 100;
}

const uid = () =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : Math.random().toString(36).slice(2);

export interface NewItem {
  name: string;
  quantity: number;
  weight: number;
  notes: string;
  gear?: GearFields; // item customizado com dano, CA ou bônus
}

// Põe o item no inventário (somando a um igual) e cobra price. Armas do
// catálogo também viram ataque, se ainda não houver um com o mesmo nome.
export function addToInventory(
  sheet: CharacterSheet,
  item: NewItem,
  price: number,
  catalogItem?: CatalogItem,
): CharacterSheet | null {
  const currency = pay(sheet.currency, price);
  if (!currency) return null;
  const out: CharacterSheet = { ...sheet, currency };
  const same = sheet.inventory.find((x) => x.name === item.name && x.notes === item.notes);
  const gear = catalogItem ? itemGearFields(catalogItem) : (item.gear ?? {});
  const added = same
    ? { ...same, quantity: same.quantity + item.quantity }
    : {
        id: uid(),
        name: item.name.slice(0, 80),
        quantity: item.quantity,
        weight: item.weight,
        equipped: false,
        attuned: false,
        notes: item.notes.slice(0, 500),
        ...gear,
      };
  out.inventory = same ? sheet.inventory.map((x) => (x === same ? added : x)) : [...sheet.inventory, added];
  // A arma comprada já aparece nos ataques (guardada até ser equipada).
  if (gear.weapon && !attackForItem(sheet, added)) out.attacks = [...sheet.attacks, weaponAttack(sheet, added, gear.weapon)];
  return out;
}

export function catalogToNewItem(item: CatalogItem, quantity: number): NewItem {
  const e = itemToEquipment(item, quantity);
  return { name: e.name, quantity, weight: e.weight ?? 0, notes: e.notes ?? '' };
}
