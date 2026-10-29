import type { Attack, CharacterSheet, InventoryItem, ItemArmor, ItemWeapon, Spell } from './character';
import { termEn, termPt } from './glossary';
import type { Ability, Edition } from './data';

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
}

const hasFeature = (sheet: CharacterSheet, re: RegExp) =>
  sheet.features.some((f) => re.test(termEn(f.name)) || re.test(f.name));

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
  const m = (a: Ability) => mod(sheet.abilities[a]);
  const untrained = [armor, shield].filter((g): g is WornGear => !!g && !armorTrained(sheet, g.armor.kind)).map((g) => g.armor.kind);
  const armorUntrained = !!armor && untrained.includes(armor.armor.kind);
  const shieldUntrained = untrained.includes('shield');
  // 2014: escudo conta como armadura (desvantagem); 5.5: só perde o bônus de CA.
  const penalized = armorUntrained || (old && shieldUntrained);
  const shieldIgnored = !old && shieldUntrained;

  let ac: number;
  let base: ArmorEffects['base'] = 'armor';
  if (armor) {
    const a = armor.armor;
    const dex = a.kind === 'light' ? m('dex') : a.kind === 'medium' ? Math.min(m('dex'), 2) : 0;
    ac = a.ac + dex + (a.bonus ?? 0);
  } else {
    const classes = new Set(sheet.classes.map((k) => k.classId));
    const options: [ArmorEffects['base'], number][] = [['unarmored', 10 + m('dex')]];
    if (classes.has('barbarian')) options.push(['barbarian', 10 + m('dex') + m('con')]);
    if (classes.has('monk') && !shield) options.push(['monk', 10 + m('dex') + m('wis')]);
    if (sheet.classes.some((k) => k.classId === 'sorcerer' && /dra(c|g)on/i.test(k.subclass)))
      options.push(['draconic', old ? 13 + m('dex') : 10 + m('dex') + m('cha')]);
    [base, ac] = options.reduce((best, o) => (o[1] > best[1] ? o : best));
  }
  if (shield && !shieldIgnored) ac += shield.armor.ac + (shield.armor.bonus ?? 0);
  const defenseStyle = !!armor && hasFeature(sheet, /^(fighting style:\s*)?(defense|defesa)$/i);
  if (defenseStyle) ac += 1;
  ac += sheet.acBonus;

  // Armadura pesada sem a FOR pedida: −3 m (10 pés). Anões 2014 não perdem deslocamento.
  const dwarf2014 = old && /an[aã]o|dwarf/i.test(sheet.species);
  const strengthRequired = armor?.armor.strength && sheet.abilities.str < armor.armor.strength ? armor.armor.strength : undefined;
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
    bonus: w.bonus ?? 0,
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

// Com a CA automática, guarda o valor calculado em armorClass (usado no combate e em fichas antigas).
export function withDerivedAc(sheet: CharacterSheet): CharacterSheet {
  if (sheet.acMode !== 'auto') return sheet;
  const ac = armorEffects(sheet).armorClass;
  return ac === sheet.armorClass ? sheet : { ...sheet, armorClass: Math.min(40, ac) };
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
  const upcast =
    spell.upcast ??
    /increases? by (?:an additional )?(\d+d\d+|\d+) for each (?:spell )?slot level above/i.exec(text)?.[1] ??
    /aumenta(?:m)? em (\d+d\d+|\d+) para cada (?:c[ií]rculo|n[ií]vel)/i.exec(text)?.[1];
  if (upcast && spell.level > 0) out.upcast = upcast;
  const heal = healingFromText(text);
  if (heal) Object.assign(out, heal);
  if (spell.level === 0 && /\bbeams?\b|raios? adiciona/i.test(text)) out.beams = true;
  return out;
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

// Dano da magia lançada no círculo `slot` (truques: pelo nível do personagem).
export function spellDamage(spell: Spell, c: SpellCombat, characterLevel: number, slot = spell.level): string {
  if (!c.damage) return '';
  if (spell.level === 0) return c.beams ? c.damage : scaleDice(c.damage, cantripTier(characterLevel));
  return c.upcast ? addDice(c.damage, c.upcast, slot - spell.level) : c.damage;
}

// Cura (ou PV temporários) da magia lançada no círculo `slot`, já com o modificador de conjuração.
export function spellHealing(spell: Spell, c: SpellCombat, slot = spell.level, castingMod?: number): string {
  if (!c.heal) return '';
  // Sem dano, o aumento por círculo é da cura (Curar Ferimentos); com dano, só quando é
  // valor fixo dos dois (Armadura de Agathys: PV temporários e dano sobem 5).
  const up = c.upcast && (!c.damage || /^\d+$/.test(c.upcast)) ? c.upcast : '';
  const base = up ? addDice(c.heal, up, slot - spell.level) : c.heal;
  if (!c.healMod || !castingMod) return base;
  return castingMod > 0 ? addDice(base, String(castingMod), 1) : `${base}${castingMod}`;
}
