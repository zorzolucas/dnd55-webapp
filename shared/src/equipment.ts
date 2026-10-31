import type { Attack, CharacterSheet, InventoryItem, ItemArmor, ItemBonuses, ItemWeapon, Spell } from './character';
import { termEn, termPt } from './glossary';
import { ABILITIES, type Ability, type Edition } from './data';

// Equipamento na ficha: armaduras e escudos definem a CA e, sem treinamento, dão
// desvantagem e impedem conjuração; armas equipadas viram ataques. Vale para as
// duas edições, com as diferenças anotadas em cada regra.

const mod = (score: number) => Math.floor((score - 10) / 2);

// ---- Tabelas do livro (PHB 2024; a 2014 só muda Tridente e Picareta de Guerra) ----
// Usadas quando o item não veio do catálogo do 5etools (fichas antigas ou digitadas).

type ArmorRow = [name: string, kind: ItemArmor['kind'], ac: number, strength?: number, stealth?: boolean];
const ARMOR_TABLE: ArmorRow[] = [
  ['Padded', 'light', 11, undefined, true],
  ['Leather', 'light', 11],
  ['Studded Leather', 'light', 12],
  ['Hide', 'medium', 12],
  ['Chain Shirt', 'medium', 13],
  ['Scale Mail', 'medium', 14, undefined, true],
  ['Breastplate', 'medium', 14],
  ['Half Plate', 'medium', 15, undefined, true],
  ['Ring Mail', 'heavy', 14, undefined, true],
  ['Chain Mail', 'heavy', 16, 13, true],
  ['Splint', 'heavy', 17, 15, true],
  ['Plate', 'heavy', 18, 15, true],
  ['Shield', 'shield', 2],
];

// Propriedades com os nomes que o catálogo grava (português).
type WeaponRow = [name: string, category: 'simple' | 'martial', damage: string, type: string, props: string, mastery: string, versatile?: string];
const WEAPON_TABLE: WeaponRow[] = [
  ['Club', 'simple', '1d4', 'Concussão', 'Leve', 'Slow'],
  ['Dagger', 'simple', '1d4', 'Perfurante', 'Acuidade,Leve,Arremesso', 'Nick'],
  ['Greatclub', 'simple', '1d8', 'Concussão', 'Duas Mãos', 'Push'],
  ['Handaxe', 'simple', '1d6', 'Cortante', 'Leve,Arremesso', 'Vex'],
  ['Javelin', 'simple', '1d6', 'Perfurante', 'Arremesso', 'Slow'],
  ['Light Hammer', 'simple', '1d4', 'Concussão', 'Leve,Arremesso', 'Nick'],
  ['Mace', 'simple', '1d6', 'Concussão', '', 'Sap'],
  ['Quarterstaff', 'simple', '1d6', 'Concussão', 'Versátil', 'Topple', '1d8'],
  ['Sickle', 'simple', '1d4', 'Cortante', 'Leve', 'Nick'],
  ['Spear', 'simple', '1d6', 'Perfurante', 'Arremesso,Versátil', 'Sap', '1d8'],
  ['Dart', 'simple', '1d4', 'Perfurante', 'Acuidade,Arremesso,ranged', 'Vex'],
  ['Light Crossbow', 'simple', '1d8', 'Perfurante', 'Munição,Recarga,Duas Mãos,ranged', 'Slow'],
  ['Shortbow', 'simple', '1d6', 'Perfurante', 'Munição,Duas Mãos,ranged', 'Vex'],
  ['Sling', 'simple', '1d4', 'Concussão', 'Munição,ranged', 'Slow'],
  ['Battleaxe', 'martial', '1d8', 'Cortante', 'Versátil', 'Topple', '1d10'],
  ['Flail', 'martial', '1d8', 'Concussão', '', 'Sap'],
  ['Glaive', 'martial', '1d10', 'Cortante', 'Pesada,Alcance,Duas Mãos', 'Graze'],
  ['Greataxe', 'martial', '1d12', 'Cortante', 'Pesada,Duas Mãos', 'Cleave'],
  ['Greatsword', 'martial', '2d6', 'Cortante', 'Pesada,Duas Mãos', 'Graze'],
  ['Halberd', 'martial', '1d10', 'Cortante', 'Pesada,Alcance,Duas Mãos', 'Cleave'],
  ['Lance', 'martial', '1d10', 'Perfurante', 'Pesada,Alcance', 'Topple'],
  ['Longsword', 'martial', '1d8', 'Cortante', 'Versátil', 'Sap', '1d10'],
  ['Maul', 'martial', '2d6', 'Concussão', 'Pesada,Duas Mãos', 'Topple'],
  ['Morningstar', 'martial', '1d8', 'Perfurante', '', 'Sap'],
  ['Pike', 'martial', '1d10', 'Perfurante', 'Pesada,Alcance,Duas Mãos', 'Push'],
  ['Rapier', 'martial', '1d8', 'Perfurante', 'Acuidade', 'Vex'],
  ['Scimitar', 'martial', '1d6', 'Cortante', 'Acuidade,Leve', 'Nick'],
  ['Shortsword', 'martial', '1d6', 'Perfurante', 'Acuidade,Leve', 'Vex'],
  ['Trident', 'martial', '1d8', 'Perfurante', 'Arremesso,Versátil', 'Topple', '1d10'],
  ['War Pick', 'martial', '1d8', 'Perfurante', 'Versátil', 'Sap', '1d10'],
  ['Warhammer', 'martial', '1d8', 'Concussão', 'Versátil', 'Push', '1d10'],
  ['Whip', 'martial', '1d4', 'Cortante', 'Acuidade,Alcance', 'Slow'],
  ['Blowgun', 'martial', '1', 'Perfurante', 'Munição,Recarga,ranged', 'Vex'],
  ['Hand Crossbow', 'martial', '1d6', 'Perfurante', 'Munição,Leve,Recarga,ranged', 'Vex'],
  ['Heavy Crossbow', 'martial', '1d10', 'Perfurante', 'Munição,Pesada,Recarga,Duas Mãos,ranged', 'Push'],
  ['Longbow', 'martial', '1d8', 'Perfurante', 'Munição,Pesada,Duas Mãos,ranged', 'Slow'],
  ['Musket', 'martial', '1d12', 'Perfurante', 'Munição,Recarga,Duas Mãos,ranged', 'Slow'],
  ['Pistol', 'martial', '1d10', 'Perfurante', 'Munição,Recarga,ranged', 'Vex'],
];

const WEAPON_2014: Record<string, Partial<{ damage: string; versatile: string | undefined; props: string }>> = {
  Trident: { damage: '1d6', versatile: '1d8' },
  'War Pick': { versatile: undefined, props: '' },
};

// "Cota de Malha +1", "+2 Longsword", "Studded Leather Armor" → "studded leather", bônus.
function baseName(name: string): { key: string; bonus: number } {
  let n = termEn(name.trim());
  let bonus = 0;
  n = n.replace(/(^\+(\d)\s+|,?\s*\+(\d)$)/, (_, _m, a, b) => ((bonus = Number(a ?? b)), ''));
  const key = n
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/\s+armou?r$/, '')
    .replace(/\s*\(.*\)$/, '')
    .trim();
  return { key, bonus };
}

const ARMOR_BY_KEY = new Map(ARMOR_TABLE.map((r) => [r[0].toLowerCase(), r]));
const WEAPON_BY_KEY = new Map(WEAPON_TABLE.map((r) => [r[0].toLowerCase(), r]));

export function lookupArmor(name: string): ItemArmor | undefined {
  const { key, bonus } = baseName(name);
  const r = ARMOR_BY_KEY.get(key);
  if (!r) return undefined;
  const [, kind, ac, strength, stealth] = r;
  return { kind, ac, ...(strength ? { strength } : {}), ...(stealth ? { stealth } : {}), ...(bonus ? { bonus } : {}) };
}

export function lookupWeapon(name: string, edition: Edition = '55'): ItemWeapon | undefined {
  const { key, bonus } = baseName(name);
  const r = WEAPON_BY_KEY.get(key);
  if (!r) return undefined;
  const [en, category, damage0, damageType, props0, mastery, versatile0] = r;
  const old = edition === '2014' ? WEAPON_2014[en] : undefined;
  const damage = old?.damage ?? damage0;
  const versatile = old && 'versatile' in old ? old.versatile : versatile0;
  const props = (old?.props ?? props0).split(',').filter(Boolean);
  return {
    damage,
    damageType,
    ...(versatile ? { versatile } : {}),
    ranged: props.includes('ranged'),
    finesse: props.includes('Acuidade'),
    category,
    mastery: edition === '2014' ? '' : mastery,
    properties: props.filter((p) => p !== 'ranged'),
    ...(bonus ? { bonus } : {}),
  };
}

// O que o item é: dados gravados (catálogo) ou, se não houver, a tabela do livro pelo nome.
export function itemGear(item: Pick<InventoryItem, 'name' | 'armor' | 'weapon'>, edition: Edition = '55') {
  const armor = item.armor ?? (item.weapon ? undefined : lookupArmor(item.name));
  const weapon = item.weapon ?? (armor ? undefined : lookupWeapon(item.name, edition));
  return { armor, weapon };
}

export const isGear = (item: InventoryItem, edition: Edition = '55') => {
  const g = itemGear(item, edition);
  return !!(g.armor || g.weapon);
};

// ---- Itens que dão bônus ----
// Anéis, mantos, amuletos, focos de conjuração... Os do catálogo trazem os bônus
// gravados; os digitados usam esta tabela pelo nome (português ou inglês).

type BonusRow = [name: string, bonuses: ItemBonuses];
const BONUS_TABLE: BonusRow[] = [
  ['Ring of Protection', { ac: 1, save: 1 }],
  ['Cloak of Protection', { ac: 1, save: 1 }],
  ['Bracers of Defense', { ac: 2, unarmored: true }],
  ['Bracers of Archery', { weaponDamage: 2, rangedOnly: true }],
  ['Stone of Good Luck', { save: 1, check: 1 }],
  ['Luckstone', { save: 1, check: 1 }],
  ['Staff of Power', { ac: 2, save: 2, spellAttack: 2 }],
  ['Robe of the Archmagi', { spellAttack: 2, spellDc: 2 }],
  ['Amulet of Health', { abilitySet: { con: 19 } }],
  ['Gauntlets of Ogre Power', { abilitySet: { str: 19 } }],
  ['Headband of Intellect', { abilitySet: { int: 19 } }],
  ['Belt of Hill Giant Strength', { abilitySet: { str: 21 } }],
  ['Belt of Frost Giant Strength', { abilitySet: { str: 23 } }],
  ['Belt of Stone Giant Strength', { abilitySet: { str: 23 } }],
  ['Belt of Fire Giant Strength', { abilitySet: { str: 25 } }],
  ['Belt of Cloud Giant Strength', { abilitySet: { str: 27 } }],
  ['Belt of Storm Giant Strength', { abilitySet: { str: 29 } }],
  ['Belt of Dwarvenkind', { abilityAdd: { con: 2 } }],
  ['Ioun Stone, Agility', { abilityAdd: { dex: 2 } }],
  ['Ioun Stone, Fortitude', { abilityAdd: { con: 2 } }],
  ['Ioun Stone, Insight', { abilityAdd: { wis: 2 } }],
  ['Ioun Stone, Intellect', { abilityAdd: { int: 2 } }],
  ['Ioun Stone, Leadership', { abilityAdd: { cha: 2 } }],
  ['Ioun Stone, Strength', { abilityAdd: { str: 2 } }],
  ['Ioun Stone, Protection', { ac: 1 }],
  ['Ioun Stone, Mastery', { proficiency: 1 }],
];
// Focos +1/+2/+3: o número do nome vale para o ataque de magia (e a CD, se dc).
const FOCUS_TABLE: [name: string, dc: boolean][] = [
  ['Wand of the War Mage', false],
  ['Rod of the Pact Keeper', true],
  ['Amulet of the Devout', true],
  ['Arcane Grimoire', true],
  ['Bloodwell Vial', true],
  ['All-Purpose Tool', true],
  ['Moon Sickle', false],
  ['Rhythm-Maker\'s Drum', true],
];
const BONUS_BY_KEY = new Map(BONUS_TABLE.map(([n, b]) => [baseName(n).key, b]));
const FOCUS_BY_KEY = new Map(FOCUS_TABLE.map(([n, dc]) => [baseName(n).key, dc]));

// Todos estes pedem sintonização.
export function lookupBonuses(name: string): ItemBonuses | undefined {
  const { key, bonus } = baseName(name);
  const row = BONUS_BY_KEY.get(key);
  if (row) return row;
  const dc = FOCUS_BY_KEY.get(key);
  if (dc === undefined || !bonus) return undefined;
  return { spellAttack: bonus, ...(dc ? { spellDc: bonus } : {}) };
}

// O que o item dá e se pede sintonização. Itens do catálogo gravados antes desta
// versão só têm "requer sintonização" nas notas.
export function itemMagic(item: Pick<InventoryItem, 'name' | 'notes' | 'bonuses' | 'attunement'>) {
  const looked = item.bonuses ? undefined : lookupBonuses(item.name);
  const bonuses = item.bonuses ?? looked;
  const attunement = item.attunement ?? (looked ? true : /requer sintoniza|requires attunement/i.test(item.notes));
  return { bonuses, attunement };
}

// Bônus de item só contam com ele equipado e, se pedir, sintonizado.
export const itemWorking = (item: InventoryItem) =>
  item.equipped && item.quantity > 0 && (!itemMagic(item).attunement || item.attuned);

const hasMagic = (item: InventoryItem, edition: Edition) => {
  const g = itemGear(item, edition);
  const b = itemMagic(item).bonuses;
  return !!((b && describeBonuses(b).length) || g.armor?.bonus || g.weapon?.bonus);
};

export interface ItemTotals {
  ac: number;
  acUnarmored: number; // só sem armadura nem escudo
  save: number;
  check: number;
  proficiency: number;
  spellAttack: number;
  spellDc: number;
  weaponAttack: number;
  weaponDamage: number;
  rangedAttack: number; // só armas à distância
  rangedDamage: number;
  sources: { item: InventoryItem; bonuses: ItemBonuses }[]; // itens que estão dando bônus
  unattuned: InventoryItem[]; // equipados com bônus, mas sem a sintonização que pedem
}

// Soma os bônus dos itens em uso. Dois itens iguais (dois Anéis de Proteção) não acumulam.
export function itemTotals(sheet: Pick<CharacterSheet, 'inventory' | 'edition'>): ItemTotals {
  const t: ItemTotals = {
    ac: 0, acUnarmored: 0, save: 0, check: 0, proficiency: 0, spellAttack: 0, spellDc: 0,
    weaponAttack: 0, weaponDamage: 0, rangedAttack: 0, rangedDamage: 0, sources: [], unattuned: [],
  };
  const seen = new Set<string>();
  for (const item of sheet.inventory) {
    if (!item.equipped || item.quantity <= 0) continue;
    if (!itemWorking(item)) {
      if (hasMagic(item, sheet.edition)) t.unattuned.push(item);
      continue;
    }
    const b = itemMagic(item).bonuses;
    const key = baseName(item.name).key;
    if (!b || seen.has(key)) continue;
    seen.add(key);
    t.sources.push({ item, bonuses: b });
    if (b.unarmored) t.acUnarmored += b.ac ?? 0;
    else t.ac += b.ac ?? 0;
    t.save += b.save ?? 0;
    t.check += b.check ?? 0;
    t.proficiency += b.proficiency ?? 0;
    t.spellAttack += b.spellAttack ?? 0;
    t.spellDc += b.spellDc ?? 0;
    if (b.rangedOnly) {
      t.rangedAttack += b.weaponAttack ?? 0;
      t.rangedDamage += b.weaponDamage ?? 0;
    } else {
      t.weaponAttack += b.weaponAttack ?? 0;
      t.weaponDamage += b.weaponDamage ?? 0;
    }
  }
  return t;
}

// Atributos com os itens: os que somam (Pedra Ioun, até 20) e depois os que fixam um
// valor (Amuleto da Saúde: CON 19), que não fazem nada se o valor já for maior.
export function effectiveAbilities(sheet: Pick<CharacterSheet, 'abilities' | 'inventory' | 'edition'>): Record<Ability, number> {
  const out = { ...sheet.abilities };
  const sources = itemTotals(sheet).sources.map((s) => s.bonuses);
  for (const b of sources)
    for (const a of ABILITIES) {
      const add = b.abilityAdd?.[a];
      if (add) out[a] = add > 0 ? Math.max(out[a], Math.min(20, out[a] + add)) : out[a] + add;
    }
  for (const b of sources)
    for (const a of ABILITIES) {
      const set = b.abilitySet?.[a];
      if (set) out[a] = Math.max(out[a], set);
    }
  return out;
}

// Resumo do que o item dá, para mostrar na ficha ("+1 CA, +1 salvaguardas").
export function describeBonuses(b: ItemBonuses): { key: string; n?: number; ability?: Ability }[] {
  const out: { key: string; n?: number; ability?: Ability }[] = [];
  if (b.ac) out.push({ key: b.unarmored ? 'acUnarmored' : 'ac', n: b.ac });
  if (b.save) out.push({ key: 'save', n: b.save });
  if (b.check) out.push({ key: 'check', n: b.check });
  if (b.proficiency) out.push({ key: 'proficiency', n: b.proficiency });
  if (b.spellAttack) out.push({ key: 'spellAttack', n: b.spellAttack });
  if (b.spellDc) out.push({ key: 'spellDc', n: b.spellDc });
  if (b.weaponAttack) out.push({ key: b.rangedOnly ? 'rangedAttack' : 'weaponAttack', n: b.weaponAttack });
  if (b.weaponDamage) out.push({ key: b.rangedOnly ? 'rangedDamage' : 'weaponDamage', n: b.weaponDamage });
  for (const a of ABILITIES) {
    if (b.abilityAdd?.[a]) out.push({ key: 'abilityAdd', n: b.abilityAdd[a], ability: a });
    if (b.abilitySet?.[a]) out.push({ key: 'abilitySet', n: b.abilitySet[a], ability: a });
  }
  return out;
}

// ---- De onde vem cada bônus ----

// Uma parcela de um valor da ficha (CA, ataque, salvaguarda...). A soma das parcelas dá o
// valor; a tela traduz pelo kind. name: item ou característica; dice: dado do dano.
export interface BonusPart {
  kind:
    | 'base' // 10 da CA sem armadura, 8 da CD, 10 das passivas, deslocamento da ficha
    | 'ability'
    | 'proficiency'
    | 'expertise'
    | 'armor' // CA da armadura
    | 'shield'
    | 'shieldIgnored' // 5.5: escudo sem treinamento
    | 'magic' // +N da própria armadura, escudo ou arma
    | 'item' // anéis, mantos, braceletes...
    | 'feature' // estilo Defesa, Defesa sem Armadura...
    | 'manual' // campos de bônus da ficha
    | 'typed' // CA digitada à mão
    | 'exhaustion'
    | 'heavyArmor' // armadura pesada sem a FOR pedida
    | 'dice';
  n: number;
  ability?: Ability;
  name?: string;
  max?: number; // DES da armadura média
  dice?: string;
}

export const sumParts = (parts: BonusPart[]) => parts.reduce((s, p) => s + p.n, 0);

// Uma parcela por item em uso que dá o bônus (Anel de Proteção +1, Manto de Proteção +1).
export function itemParts(items: ItemTotals, pick: (b: ItemBonuses) => number | undefined): BonusPart[] {
  return items.sources.flatMap(({ item, bonuses }) => {
    const n = pick(bonuses) ?? 0;
    return n ? [{ kind: 'item' as const, n, name: item.name }] : [];
  });
}

// ---- Proficiências ----

const trainingKey = (kind: ItemArmor['kind']) => (kind === 'shield' ? 'shields' : kind);
export const armorTrained = (sheet: Pick<CharacterSheet, 'armorTraining'>, kind: ItemArmor['kind']) =>
  sheet.armorTraining[trainingKey(kind)];

// Texto livre da ficha ("Armas simples e marciais", "Simple weapons, Martial weapons
// that have the Light property", "Adagas, Rapieiras"…).
export function weaponProficient(
  sheet: Pick<CharacterSheet, 'weaponProficiencies'>,
  name: string,
  weapon: Pick<ItemWeapon, 'category' | 'properties'> & { ranged?: boolean },
): boolean {
  const text = sheet.weaponProficiencies.toLowerCase();
  const { key } = baseName(name);
  const en = WEAPON_BY_KEY.get(key)?.[0] ?? termEn(name);
  const names = [name.toLowerCase(), key, termPt(en, 'item').toLowerCase()];
  if (names.some((n) => n && text.includes(n))) return true;
  if (weapon.category === 'martial') {
    const has = (p: string) => weapon.properties.includes(p);
    // Cada trecho com "marciais" pode limitar quais servem: Ladino e Monge 2024 (Acuidade
    // ou Leve), Artilheiro (à distância), Lâmina Cantante 2024 (corpo a corpo sem Duas Mãos nem Pesada).
    return text.split(/[,;]/).some((part) => {
      const m = /marcia|martial/.exec(part);
      if (!m) return false;
      const tail = part.slice(m.index);
      if (/acuidade|finesse|leve\b|light/.test(tail) && !has('Acuidade') && !has('Leve')) return false;
      if (/dist[âa]ncia|ranged/.test(tail) && !weapon.ranged) return false;
      if (/corpo a corpo|melee/.test(tail) && weapon.ranged) return false;
      if (/(sem|without|don't|that lack).*(duas m[ãa]os|two-handed|pesada|heavy)/.test(tail) && (has('Duas Mãos') || has('Pesada'))) return false;
      return true;
    });
  }
  // Armas simples: quem tem "armas simples" ou não preencheu o campo.
  return /simples|simple/.test(text) || !text.trim();
}

// ---- Armadura e CA ----

export interface WornGear {
  item: InventoryItem;
  armor: ItemArmor;
}

export interface ArmorEffects {
  armorClass: number; // calculada pelo equipamento
  armor?: WornGear;
  shield?: WornGear;
  base: 'armor' | 'unarmored' | 'barbarian' | 'monk' | 'draconic';
  untrained: ItemArmor['kind'][]; // peças equipadas sem treinamento
  disadvantageStrDex: boolean; // testes de d20 de FOR e DES
  noSpellcasting: boolean;
  shieldIgnored: boolean; // 5.5: escudo sem treinamento não soma CA
  stealthDisadvantage: boolean;
  strengthRequired?: number; // FOR da armadura pesada que o personagem não tem
  speedPenalty: number;
  defenseStyle: boolean;
  itemAc: number; // anéis, mantos, braceletes... (fora a armadura e o escudo)
  items: ItemTotals;
  parts: BonusPart[]; // de onde vem a CA
}

const findFeature = (sheet: CharacterSheet, re: RegExp) =>
  sheet.features.find((f) => re.test(termEn(f.name)) || re.test(f.name));

export function wornGear(sheet: CharacterSheet): { armor?: WornGear; shield?: WornGear } {
  let armor: WornGear | undefined;
  let shield: WornGear | undefined;
  for (const item of sheet.inventory) {
    if (!item.equipped || item.quantity <= 0) continue;
    const a = itemGear(item, sheet.edition).armor;
    if (!a) continue;
    if (a.kind === 'shield') shield ??= { item, armor: a };
    else armor ??= { item, armor: a };
  }
  return { armor, shield };
}

export function armorEffects(sheet: CharacterSheet): ArmorEffects {
  const old = sheet.edition === '2014';
  const { armor, shield } = wornGear(sheet);
  const abilities = effectiveAbilities(sheet);
  const items = itemTotals(sheet);
  const m = (a: Ability) => mod(abilities[a]);
  // Armadura ou escudo que pede sintonização só dá o +N sintonizado.
  const magic = (g: WornGear) => (itemMagic(g.item).attunement && !g.item.attuned ? 0 : (g.armor.bonus ?? 0));
  const untrained = [armor, shield].filter((g): g is WornGear => !!g && !armorTrained(sheet, g.armor.kind)).map((g) => g.armor.kind);
  const armorUntrained = !!armor && untrained.includes(armor.armor.kind);
  const shieldUntrained = untrained.includes('shield');
  // 2014: escudo conta como armadura (desvantagem); 5.5: só perde o bônus de CA.
  const penalized = armorUntrained || (old && shieldUntrained);
  const shieldIgnored = !old && shieldUntrained;

  const parts: BonusPart[] = [];
  const ability = (a: Ability, max?: number): BonusPart => ({ kind: 'ability', ability: a, n: max === undefined ? m(a) : Math.min(m(a), max), max });
  const add = (p: BonusPart) => p.n && parts.push(p);
  let base: ArmorEffects['base'] = 'armor';
  if (armor) {
    const a = armor.armor;
    parts.push({ kind: 'armor', n: a.ac, name: armor.item.name });
    if (a.kind === 'light') parts.push(ability('dex'));
    else if (a.kind === 'medium') parts.push(ability('dex', 2));
    add({ kind: 'magic', n: magic(armor), name: armor.item.name });
  } else {
    const classes = new Set(sheet.classes.map((k) => k.classId));
    const options: [ArmorEffects['base'], BonusPart[]][] = [['unarmored', [{ kind: 'base', n: 10 }, ability('dex')]]];
    const feature = (name: string, n = 10): BonusPart => ({ kind: 'feature', n, name });
    if (classes.has('barbarian')) options.push(['barbarian', [feature('Unarmored Defense (Barbarian)'), ability('dex'), ability('con')]]);
    if (classes.has('monk') && !shield) options.push(['monk', [feature('Unarmored Defense (Monk)'), ability('dex'), ability('wis')]]);
    if (sheet.classes.some((k) => k.classId === 'sorcerer' && /dra(c|g)on/i.test(k.subclass)))
      options.push(['draconic', old ? [feature('Draconic Resilience', 13), ability('dex')] : [feature('Draconic Resilience'), ability('dex'), ability('cha')]]);
    let best: BonusPart[];
    [base, best] = options.reduce((b, o) => (sumParts(o[1]) > sumParts(b[1]) ? o : b));
    parts.push(...best);
  }
  if (shield && shieldIgnored) parts.push({ kind: 'shieldIgnored', n: 0, name: shield.item.name });
  else if (shield) {
    parts.push({ kind: 'shield', n: shield.armor.ac, name: shield.item.name });
    add({ kind: 'magic', n: magic(shield), name: shield.item.name });
  }
  const itemAc = items.ac + (armor || shield ? 0 : items.acUnarmored);
  parts.push(...itemParts(items, (b) => (b.unarmored ? (armor || shield ? 0 : b.ac) : b.ac)));
  const defense = armor && findFeature(sheet, /^(fighting style:\s*)?(defense|defesa)$/i);
  const defenseStyle = !!defense;
  if (defense) parts.push({ kind: 'feature', n: 1, name: defense.name });
  add({ kind: 'manual', n: sheet.acBonus });
  const ac = sumParts(parts);

  // Armadura pesada sem a FOR pedida: −3 m (10 pés). Anões 2014 não perdem deslocamento.
  const dwarf2014 = old && /an[aã]o|dwarf/i.test(sheet.species);
  const strengthRequired = armor?.armor.strength && abilities.str < armor.armor.strength ? armor.armor.strength : undefined;
  return {
    armorClass: Math.max(0, ac),
    armor,
    shield,
    base,
    untrained,
    disadvantageStrDex: penalized,
    noSpellcasting: penalized,
    shieldIgnored,
    stealthDisadvantage: !!armor?.armor.stealth,
    strengthRequired,
    speedPenalty: strengthRequired && !dwarf2014 ? 10 : 0,
    defenseStyle,
    itemAc,
    items,
    parts,
  };
}

// ---- Equipar ----

const uid = () =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : Math.random().toString(36).slice(2);

export function attackAbilityFor(sheet: Pick<CharacterSheet, 'abilities'>, w: Pick<ItemWeapon, 'ranged' | 'finesse'>): Ability {
  if (w.ranged) return 'dex';
  if (w.finesse) return sheet.abilities.dex > sheet.abilities.str ? 'dex' : 'str';
  return 'str';
}

export function weaponAttack(sheet: CharacterSheet, item: Pick<InventoryItem, 'id' | 'name'>, w: ItemWeapon): Attack {
  return {
    id: uid(),
    itemId: item.id,
    name: item.name.slice(0, 80),
    ability: attackAbilityFor(sheet, w),
    proficient: weaponProficient(sheet, item.name, w),
    bonus: 0,
    itemBonus: true,
    damage: w.damage.slice(0, 40),
    damageType: w.damageType.slice(0, 30),
    mastery:
      sheet.edition !== '2014' && w.mastery && sheet.weaponMasteries.some((n) => baseName(n).key === baseName(item.name).key)
        ? w.mastery.slice(0, 30)
        : '',
    notes: w.properties.join(', ').slice(0, 200),
  };
}

// Ataque de uma arma do inventário: o ligado a ela ou, em fichas antigas, o de mesmo nome.
export function attackForItem(sheet: CharacterSheet, item: InventoryItem): Attack | undefined {
  return sheet.attacks.find((a) => a.itemId === item.id) ?? sheet.attacks.find((a) => !a.itemId && a.name === item.name);
}

// Equipa ou guarda um item. Só uma armadura e um escudo por vez; arma equipada
// ganha ataque (se ainda não tiver) e armadura passa a CA para o cálculo automático.
export function equipItem(sheet: CharacterSheet, itemId: string, on: boolean): CharacterSheet {
  const item = sheet.inventory.find((x) => x.id === itemId);
  if (!item) return sheet;
  const gear = itemGear(item, sheet.edition);
  const out: CharacterSheet = { ...sheet };
  out.inventory = sheet.inventory.map((x) => {
    if (x.id === itemId) return { ...x, equipped: on };
    if (on && gear.armor && x.equipped) {
      const other = itemGear(x, sheet.edition).armor;
      if (other && (other.kind === 'shield') === (gear.armor.kind === 'shield')) return { ...x, equipped: false };
    }
    return x;
  });
  if (gear.armor) out.acMode = 'auto';
  if (on && gear.weapon) {
    const existing = attackForItem(sheet, item);
    if (!existing) out.attacks = [...sheet.attacks, weaponAttack(sheet, item, gear.weapon)];
    else if (!existing.itemId) out.attacks = sheet.attacks.map((a) => (a === existing ? { ...a, itemId: item.id } : a));
  }
  return withDerivedAc(out);
}

// Propriedades editáveis de um item (itens customizados ou ajustes do jogador).
export type ItemProps = Pick<InventoryItem, 'weapon' | 'armor' | 'bonuses' | 'attunement'>;

// Grava dano, CA e bônus de um item. Os ataques ligados a ele passam a usar o dano e o
// tipo novos (e o atributo, se seguia a arma); arma equipada sem ataque ganha um.
export function setItemProps(sheet: CharacterSheet, itemId: string, props: ItemProps): CharacterSheet {
  const item = sheet.inventory.find((x) => x.id === itemId);
  if (!item) return sheet;
  const oldWeapon = itemGear(item, sheet.edition).weapon;
  const next: InventoryItem = { ...item };
  for (const k of ['weapon', 'armor', 'bonuses', 'attunement'] as const) {
    if (props[k] === undefined) delete next[k];
    else (next as Record<string, unknown>)[k] = props[k];
  }
  const out: CharacterSheet = { ...sheet, inventory: sheet.inventory.map((x) => (x.id === itemId ? next : x)) };
  const w = props.weapon;
  if (w) {
    const oldAbility = oldWeapon && attackAbilityFor(sheet, oldWeapon);
    out.attacks = sheet.attacks.map((a) =>
      a.itemId === itemId
        ? {
            ...a,
            damage: w.damage.slice(0, 40),
            damageType: w.damageType.slice(0, 30),
            ability: !oldAbility || a.ability === oldAbility ? attackAbilityFor(sheet, w) : a.ability,
          }
        : a,
    );
  }
  return next.equipped && (w || props.armor) ? equipItem(out, itemId, true) : withDerivedAc(out);
}

// Com a CA automática, guarda o valor calculado em armorClass (usado no combate e em fichas antigas).
export function withDerivedAc(sheet: CharacterSheet): CharacterSheet {
  sheet = withItemBonusAttacks(sheet);
  if (sheet.acMode !== 'auto') return sheet;
  const ac = armorEffects(sheet).armorClass;
  return ac === sheet.armorClass ? sheet : { ...sheet, armorClass: Math.min(40, ac) };
}

// Ataques ligados a armas gravados antes de itemBonus têm o +N da arma dentro de bonus.
// Passam a tirá-lo do item (o acerto não muda) e a acompanhar o item dali em diante.
function withItemBonusAttacks(sheet: CharacterSheet): CharacterSheet {
  if (!sheet.attacks.some((a) => a.itemId && !a.itemBonus)) return sheet;
  const attacks = sheet.attacks.map((a) => {
    const item = a.itemId && !a.itemBonus ? sheet.inventory.find((x) => x.id === a.itemId) : undefined;
    if (!item) return a;
    const wb = itemGear(item, sheet.edition).weapon?.bonus ?? 0;
    return a.bonus >= wb ? { ...a, bonus: a.bonus - wb, itemBonus: true } : a;
  });
  return { ...sheet, attacks };
}

// ---- Dados de dano ----

const DICE = /(\d*)d(\d+)/g;

// Crítico: dobra os dados, não os modificadores ("1d8+3" → "2d8+3").
export const critFormula = (formula: string) =>
  formula.replace(DICE, (_, n: string, s: string) => `${2 * Number(n || 1)}d${s}`);

// Multiplica os dados ("1d10" ×3 → "3d10").
export const scaleDice = (formula: string, k: number) =>
  formula.replace(DICE, (_, n: string, s: string) => `${k * Number(n || 1)}d${s}`);

// Soma dados de mesmo tipo ("8d6" + 2×"1d6" → "10d6"; tipos diferentes viram "+").
// Valores fixos somam ao número ("5" + 2×"5" → "15"; "2d4+4" + "5" → "2d4+9").
export function addDice(base: string, extra: string, times: number): string {
  if (times <= 0 || !extra) return base;
  if (/^\d+$/.test(extra)) {
    const k = Number(extra) * times;
    if (/^\d+$/.test(base)) return String(Number(base) + k);
    const flat = /^(.+)\+(\d+)$/.exec(base);
    return flat ? `${flat[1]}+${Number(flat[2]) + k}` : `${base}+${k}`;
  }
  const e = /^(\d*)d(\d+)$/.exec(extra.replace(/\s/g, ''));
  if (!e) return base;
  const n = Number(e[1] || 1) * times;
  let merged = false;
  const out = base.replace(new RegExp(`(\\d*)d${e[2]}(?!\\d)`), (_, c: string) => ((merged = true), `${Number(c || 1) + n}d${e[2]}`));
  return merged ? out : `${base}+${n}d${e[2]}`;
}

// ---- Magias com ataque, salvaguarda, dano ou cura ----

export interface SpellCombat {
  attack?: 'melee' | 'ranged';
  save?: Ability;
  damage?: string;
  damageType?: string;
  upcast?: string; // dados (ou valor fixo) a mais por círculo acima do base
  heal?: string; // cura ("2d8", "70"); com healMod soma o modificador de conjuração
  healMod?: boolean;
  tempHp?: boolean; // a "cura" são PV temporários (Armadura de Agathys, Vida Falsa)
  beams?: boolean; // Rajada Mística: os truques criam mais raios em vez de mais dados
  upcastEvery?: number; // 2: o aumento vem a cada dois círculos (Arma Espiritual 2014)
  upcastMax?: number; // círculo a partir do qual não aumenta mais (Chuva de Espinhos 2014: 6d10)
  upcastSteps?: [number, string][]; // dano que passa a valer a partir do círculo (Arma Elemental)
  cantripDice?: string[]; // dano do truque nos níveis 1, 5, 11 e 17 (Bordão Místico: d8, d10, d12, 2d6)
  projectiles?: { base: number; kind: 'ray' | 'dart' }; // Raio Ardente, Mísseis Mágicos: +1 por círculo
  onHit?: boolean; // dano extra num acerto (Destruição Divina, Marca do Caçador): o crítico dobra os dados
}

const ABILITY_WORDS: Record<string, Ability> = {
  strength: 'str',
  dexterity: 'dex',
  constitution: 'con',
  intelligence: 'int',
  wisdom: 'wis',
  charisma: 'cha',
  'força': 'str',
  destreza: 'dex',
  'constituição': 'con',
  'inteligência': 'int',
  sabedoria: 'wis',
  carisma: 'cha',
};

const DAMAGE_WORDS: Record<string, string> = {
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
const DAMAGE_RE = Object.keys(DAMAGE_WORDS).join('|');
export const damageTypeName = (en: string) => DAMAGE_WORDS[en.toLowerCase()] ?? en;
export const abilityFromWord = (w: string) => ABILITY_WORDS[w.toLowerCase()];

// Dados gravados pelo catálogo ou, para magias antigas e digitadas, lidos do texto (inglês do 5etools ou português).
export function spellCombat(spell: Spell): SpellCombat {
  const text = spell.description ?? '';
  const out: SpellCombat = {};
  const attack =
    spell.attack ??
    (/\bmelee spell attack|ataque (?:m[aá]gico|com magia) corpo a corpo/i.test(text)
      ? 'melee'
      : /\branged spell attack|ataque (?:m[aá]gico|com magia) [àa] dist[aâ]ncia/i.test(text)
        ? 'ranged'
        : undefined);
  if (attack) out.attack = attack;
  const save =
    spell.save ??
    abilityFromWord(
      /\b(strength|dexterity|constitution|intelligence|wisdom|charisma) sav(?:ing throw|e)\b/i.exec(text)?.[1] ??
        /salvaguarda de (força|destreza|constituição|inteligência|sabedoria|carisma)/i.exec(text)?.[1] ??
        '',
    );
  if (save) out.save = save;
  const dmg =
    new RegExp(`(\\d+d\\d+(?:\\s*\\+\\s*\\d+)?)\\s+(${DAMAGE_RE})\\s+damage`, 'i').exec(text) ??
    // Dano fixo ("the creature takes 5 Cold damage"), mas não "at least 25 Fire damage" nem "deals 50 Force damage to you".
    new RegExp(`\\b(?:takes?|taking|deals?|dealing)\\s+(\\d+)\\s+(${DAMAGE_RE})\\s+damage(?!\\s+to (?:you|any structure))`, 'i').exec(text);
  const damage = spell.damage ?? dmg?.[1].replace(/\s/g, '');
  if (damage) out.damage = damage;
  const damageType = spell.damageType ?? (dmg ? damageTypeName(dmg[2]) : undefined);
  if (damageType) out.damageType = damageType;
  const steps = spell.level > 0 ? upcastStepsFromText(text) : [];
  const upcast =
    spell.upcast ??
    /increases? by (?:an additional )?(\d+d\d+|\d+) for (?:each|every) (?:spell )?slot level above/i.exec(text)?.[1] ??
    /\b(\d+) additional temporary hit points for each (?:spell )?slot level above/i.exec(text)?.[1] ??
    /increases? by (\d+d\d+) for every two (?:spell )?slot levels above/i.exec(text)?.[1] ??
    /aumenta(?:m)? em (\d+d\d+|\d+) para cada (?:c[ií]rculo|n[ií]vel)/i.exec(text)?.[1];
  if (steps.length) out.upcastSteps = steps;
  // Dado diferente do dano base: o aumento é de outra parte (Faca de Gelo: a explosão de frio).
  else if (upcast && spell.level > 0 && !differentDie(damage, upcast)) {
    out.upcast = upcast;
    if (/for every two (?:spell )?slot levels above|a cada dois (?:c[ií]rculos|n[ií]veis)/i.test(text)) out.upcastEvery = 2;
    // "(to a maximum of 6d10)": o círculo em que o dano chega ao máximo.
    const max = /to a maximum of (\d+)d(\d+)/i.exec(text);
    const base = /^(\d+)d(\d+)/.exec(damage ?? '');
    const inc = /^(\d+)d(\d+)$/.exec(upcast);
    if (max && base && inc && max[2] === base[2] && base[2] === inc[2])
      out.upcastMax = spell.level + Math.floor((Number(max[1]) - Number(base[1])) / Number(inc[1]));
  }
  const heal = healingFromText(text);
  if (heal) Object.assign(out, heal);
  if (spell.level === 0 && /\bbeams?\b|raios? adiciona/i.test(text)) out.beams = true;
  if (spell.level === 0 && damage) {
    const table = cantripTableFromText(text, damage);
    if (table) out.cantripDice = table;
  }
  const missiles =
    /creates? one more dart|cria um dardo a mais|um dardo adicional/i.test(text)
      ? 'dart'
      : /one additional ray|um raio adicional/i.test(text)
        ? 'ray'
        : undefined;
  if (missiles && spell.level > 0) {
    const word = new RegExp(`\\b(two|three|four|dois|tr[êe]s|quatro)\\b[^.]{0,30}?\\b(?:${missiles === 'dart' ? 'darts|dardos' : 'rays|raios'})`, 'i').exec(text)?.[1];
    out.projectiles = { base: COUNT_WORDS[word?.toLowerCase() ?? ''] ?? 3, kind: missiles };
  }
  if (damage && new RegExp(`\\b(?:an? )?extra ${damage.replace(/\+/g, '\\+')}\\b|\\b${damage.replace(/\+/g, '\\+')} (?:de dano )?(?:extra|adicional)`, 'i').test(text))
    out.onHit = true;
  return out;
}

const differentDie = (base: string | undefined, extra: string) => {
  const a = /d(\d+)/.exec(base ?? '')?.[1];
  const b = /d(\d+)/.exec(extra)?.[1];
  return !!a && !!b && a !== b;
};

const COUNT_WORDS: Record<string, number> = { two: 2, three: 3, four: 4, dois: 2, 'três': 3, tres: 3, quatro: 4 };

// Parágrafo "At Higher Levels" / "Using a Higher-Level Spell Slot" do texto da magia.
export function higherLevelText(text: string): string {
  const m = /(?:^|\n)\s*(?:At Higher Levels|Using a Higher-Level Spell Slot|Em (?:C[ií]rculos|N[ií]veis) Superiores|Usando um Espa[çc]o de Magia de C[ií]rculo Superior)\.?\s*([^\n]+)/i.exec(text);
  return m?.[1] ?? '';
}

const SLOT_IN_SENTENCE = /\blevel (\d)\b|\b(\d)(?:st|nd|rd|th)(?:[ -]level|-? or)|\b(\d)º/i;

// "the extra damage increases to 2d4" com o círculo na mesma frase (Arma Elemental).
function upcastStepsFromText(text: string): [number, string][] {
  const out: [number, string][] = [];
  for (const sentence of higherLevelText(text).split(/\.\s+/)) {
    const dice = /\bdamage increases to (\d+d\d+)|dano (?:extra )?aumenta para (\d+d\d+)/i.exec(sentence);
    const slot = SLOT_IN_SENTENCE.exec(sentence);
    if (dice && slot) out.push([Number(slot[1] ?? slot[2] ?? slot[3]), dice[1] ?? dice[2]]);
  }
  return out;
}

// "levels 5 (2d10), 11 (3d10), and 17 (4d10)" ou "5th level (2d10)...": dano do truque por
// faixa de nível, quando o texto diz (Bordão Místico troca o dado, não multiplica).
function cantripTableFromText(text: string, base: string): string[] | undefined {
  const at = (lvl: number) => {
    const m = new RegExp(`\\b(?:levels? |n[ií]vel )?${lvl}(?:th|º)?(?: level)? \\(([^)]+)\\)`, 'i').exec(text);
    const dice = m?.[1].split(/ or | ou | and | e /)[0].trim();
    return dice && /^\d*d\d+$/.test(dice) ? (dice.startsWith('d') ? `1${dice}` : dice) : undefined;
  };
  const tiers = [at(5), at(11), at(17)];
  if (tiers.some((x) => !x)) return undefined;
  return [base, ...(tiers as string[])];
}

const AMOUNT = '(\\d+d\\d+(?:\\s*\\+\\s*\\d+)?|\\d+)';
const PLUS_MOD = '(\\s*(?:plus|\\+)\\s*your spellcasting ability modifier|\\s*\\+\\s*seu modificador de (?:atributo de )?conjura[çc][ãa]o)?';
const HEAL_RES: RegExp[] = [
  // "regains a number of Hit Points equal to 2d8 plus your spellcasting ability modifier"
  new RegExp(`regains? (?:a number of )?hit points equal to ${AMOUNT}${PLUS_MOD}`, 'i'),
  // "regain 2d8 Hit Points", "restoring 70 Hit Points", "restore up to 700 Hit Points", "restore 2d6 Hit Points"
  new RegExp(`(?:regains?|restor(?:e|es|ing))(?: up to)? ${AMOUNT} hit points?`, 'i'),
  // Auxílio: "Hit Point maximum and current Hit Points increase by 5"
  new RegExp(`current hit points increase by ${AMOUNT}`, 'i'),
  new RegExp(`recupera(?:m)? (?:uma quantidade de )?(?:pontos de vida|PV) (?:iguais? a|equivalentes? a) ${AMOUNT}${PLUS_MOD}`, 'i'),
  new RegExp(`recupera(?:m)? ${AMOUNT} (?:pontos de vida|PV)`, 'i'),
];
const TEMP_RES: RegExp[] = [
  new RegExp(`(?:gains?|bestows) ${AMOUNT} temporary hit points`, 'i'),
  new RegExp(`(?:recebe|ganha)(?:m)? ${AMOUNT} (?:pontos de vida|PV) tempor[áa]rios`, 'i'),
];

// Cura ou PV temporários com valor (dados ou fixo) lidos do texto da magia.
function healingFromText(text: string): Pick<SpellCombat, 'heal' | 'healMod' | 'tempHp'> | undefined {
  for (const re of HEAL_RES) {
    const m = re.exec(text);
    if (m) return { heal: m[1].replace(/\s/g, ''), ...(m[2] ? { healMod: true } : {}) };
  }
  for (const re of TEMP_RES) {
    const m = re.exec(text);
    if (m) return { heal: m[1].replace(/\s/g, ''), tempHp: true };
  }
  return undefined;
}

export const hasSpellCombat = (c: SpellCombat) => !!(c.attack || c.save || c.damage || c.heal);

// Truques ficam mais fortes nos níveis 5, 11 e 17 do personagem.
export const cantripTier = (characterLevel: number) =>
  1 + Number(characterLevel >= 5) + Number(characterLevel >= 11) + Number(characterLevel >= 17);

// Espaços que podem conjurar uma magia do círculo `spellLevel`: o próprio círculo e os
// acima, com quantos ainda restam. Truques não gastam espaço.
export function slotOptions(slots: { max: number; used: number }[], spellLevel: number) {
  if (spellLevel < 1) return [];
  return slots
    .map((s, i) => ({ level: i + 1, left: Math.max(0, s.max - s.used), max: s.max }))
    .filter((o) => o.level >= spellLevel && o.max > 0);
}

// Magia de Pacto do Bruxo (igual na 2014 e na 5.5): todos os espaços são do mesmo círculo,
// que sobe com o nível, e voltam no Descanso Curto. Magias de círculo menor usam esse espaço.
export function pactMagic(classes: { classId: string; level: number }[]): { level: number; slots: number } | undefined {
  const lvl = classes.find((c) => c.classId === 'warlock')?.level ?? 0;
  if (lvl < 1) return undefined;
  return { level: Math.min(5, Math.ceil(lvl / 2)), slots: lvl >= 17 ? 4 : lvl >= 11 ? 3 : lvl >= 2 ? 2 : 1 };
}

// Descanso Curto: recupera os espaços de pacto (numa ficha multiclasse, os do círculo do
// pacto contam primeiro como de pacto).
export function recoverPactSlots<S extends { max: number; used: number }>(slots: S[], pact: { level: number; slots: number }): S[] {
  return slots.map((s, i) => (i === pact.level - 1 ? { ...s, used: Math.max(0, s.used - pact.slots) } : s));
}

// Gasta um espaço do círculo `level` (sem passar do máximo).
export const spendSlot = <S extends { max: number; used: number }>(slots: S[], level: number): S[] =>
  slots.map((s, i) => (i === level - 1 ? { ...s, used: Math.min(s.max, s.used + 1) } : s));

// Quantas vezes o aumento por círculo se aplica no círculo `slot` (a cada um ou a cada
// dois círculos, até o máximo da magia).
export function upcastTimes(spell: Pick<Spell, 'level'>, c: SpellCombat, slot: number): number {
  const top = c.upcastMax ? Math.min(slot, c.upcastMax) : slot;
  return Math.max(0, Math.floor((top - spell.level) / (c.upcastEvery ?? 1)));
}

// Multiplica dados e valores fixos ("1d4+1" ×3 → "3d4+3").
export const timesFormula = (formula: string, k: number) =>
  scaleDice(formula, k).replace(/([+-])(\d+)(?!d)/g, (_, sign: string, n: string) => `${sign}${Number(n) * k}`);

// Raios ou dardos da magia no círculo `slot` (Rajada Mística: pelo nível do personagem).
export function spellProjectiles(
  spell: Pick<Spell, 'level'>,
  c: SpellCombat,
  characterLevel: number,
  slot = spell.level,
): { count: number; kind: 'ray' | 'dart' | 'beam' } | undefined {
  if (spell.level === 0) return c.beams ? { count: cantripTier(characterLevel), kind: 'beam' } : undefined;
  if (!c.projectiles) return undefined;
  return { count: c.projectiles.base + Math.max(0, slot - spell.level), kind: c.projectiles.kind };
}

// Dano da magia lançada no círculo `slot` (truques: pelo nível do personagem). Raios fazem
// um ataque e um dano cada (o valor é de um raio); dardos acertam juntos (o valor é a soma).
export function spellDamage(spell: Spell, c: SpellCombat, characterLevel: number, slot = spell.level): string {
  if (!c.damage) return '';
  if (spell.level === 0) {
    if (c.beams) return c.damage;
    const tier = cantripTier(characterLevel);
    return c.cantripDice?.[tier - 1] ?? scaleDice(c.damage, tier);
  }
  let dmg = c.damage;
  if (c.upcastSteps) dmg = [...c.upcastSteps].reverse().find(([lvl]) => slot >= lvl)?.[1] ?? c.damage;
  else if (c.upcast) dmg = addDice(c.damage, c.upcast, upcastTimes(spell, c, slot));
  const p = spellProjectiles(spell, c, characterLevel, slot);
  return p?.kind === 'dart' ? timesFormula(dmg, p.count) : dmg;
}

// Cura (ou PV temporários) da magia lançada no círculo `slot`, já com o modificador de conjuração.
export function spellHealing(spell: Spell, c: SpellCombat, slot = spell.level, castingMod?: number): string {
  if (!c.heal) return '';
  // Sem dano, o aumento por círculo é da cura (Curar Ferimentos); com dano, só quando é
  // valor fixo dos dois (Armadura de Agathys: PV temporários e dano sobem 5).
  const up = c.upcast && (!c.damage || /^\d+$/.test(c.upcast)) ? c.upcast : '';
  const base = up ? addDice(c.heal, up, upcastTimes(spell, c, slot)) : c.heal;
  if (!c.healMod || !castingMod) return base;
  return castingMod > 0 ? addDice(base, String(castingMod), 1) : `${base}${castingMod}`;
}
