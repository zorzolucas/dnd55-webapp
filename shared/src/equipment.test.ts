import { describe, expect, it } from 'vitest';
import { newCharacterSheet, type CharacterSheet, type InventoryItem, type Spell } from './character';
import {
  addDice,
  armorEffects,
  critFormula,
  effectiveAbilities,
  equipItem,
  lookupArmor,
  setItemProps,
  withDerivedAc,
  lookupWeapon,
  spellCombat,
  spellDamage,
  spellHealing,
  slotOptions,
  spendSlot,
  pactMagic,
  recoverPactSlots,
  weaponProficient,
} from './equipment';
import { deriveStats } from './rules';
import { buildItemCatalog, buildSpellCatalog } from './catalog5etools';
import { itemGearFields } from './catalogSheet';

const item = (name: string, p: Partial<InventoryItem> = {}): InventoryItem => ({
  id: name,
  name,
  quantity: 1,
  weight: 0,
  equipped: false,
  attuned: false,
  notes: '',
  ...p,
});

function hero(p: Partial<CharacterSheet> = {}): CharacterSheet {
  const s = newCharacterSheet('Bruna', 'fighter');
  s.abilities = { str: 16, dex: 14, con: 14, int: 10, wis: 12, cha: 8 };
  s.armorTraining = { light: true, medium: true, heavy: true, shields: true };
  return { ...s, ...p };
}

describe('tabela de equipamento', () => {
  it('reconhece armaduras e armas pelo nome em inglês ou português, com bônus mágico', () => {
    expect(lookupArmor('Chain Mail')).toEqual({ kind: 'heavy', ac: 16, strength: 13, stealth: true });
    expect(lookupArmor('Studded Leather Armor')).toEqual({ kind: 'light', ac: 12 });
    expect(lookupArmor('Cota de Malha +1')).toMatchObject({ kind: 'heavy', ac: 16, bonus: 1 });
    expect(lookupArmor('Escudo')).toEqual({ kind: 'shield', ac: 2 });
    expect(lookupWeapon('Espada Longa')).toMatchObject({ damage: '1d8', versatile: '1d10', category: 'martial', mastery: 'Sap' });
    expect(lookupWeapon('Trident', '2014')).toMatchObject({ damage: '1d6', versatile: '1d8', mastery: '' });
    expect(lookupWeapon('Longbow')).toMatchObject({ ranged: true, properties: ['Munição', 'Pesada', 'Duas Mãos'] });
    expect(lookupArmor('Corda de cânhamo')).toBeUndefined();
  });

  it('proficiência em armas pelo texto da ficha', () => {
    const rapier = lookupWeapon('Rapier')!;
    const greatsword = lookupWeapon('Greatsword')!;
    const dagger = lookupWeapon('Dagger')!;
    expect(weaponProficient({ weaponProficiencies: 'Armas simples e marciais' }, 'Greatsword', greatsword)).toBe(true);
    expect(weaponProficient({ weaponProficiencies: 'Simple weapons' }, 'Greatsword', greatsword)).toBe(false);
    const rogue = { weaponProficiencies: 'Simple weapons, Martial weapons that have the Finesse or Light property' };
    expect(weaponProficient(rogue, 'Rapier', rapier)).toBe(true);
    expect(weaponProficient(rogue, 'Greatsword', greatsword)).toBe(false);
    expect(weaponProficient({ weaponProficiencies: 'Adagas, dardos, fundas' }, 'Dagger', dagger)).toBe(true);
    expect(weaponProficient({ weaponProficiencies: 'Adagas, dardos, fundas' }, 'Mace', lookupWeapon('Mace')!)).toBe(false);
    // Subclasses: Artilheiro (marciais à distância) e Lâmina Cantante 2024 (corpo a corpo sem Duas Mãos nem Pesada).
    const longbow = lookupWeapon('Longbow')!;
    const longsword = lookupWeapon('Longsword')!;
    const artillerist = { weaponProficiencies: 'Armas simples, Armas marciais à distância' };
    expect(weaponProficient(artillerist, 'Longbow', longbow)).toBe(true);
    expect(weaponProficient(artillerist, 'Longsword', longsword)).toBe(false);
    const bladesinger = { weaponProficiencies: 'Armas simples, Armas marciais corpo a corpo sem Duas Mãos nem Pesada' };
    expect(weaponProficient(bladesinger, 'Longsword', longsword)).toBe(true);
    expect(weaponProficient(bladesinger, 'Greatsword', greatsword)).toBe(false);
    expect(weaponProficient(bladesinger, 'Longbow', longbow)).toBe(false);
    // Ladino 2024 com Lâmina Maldita (multiclasse): o trecho sem limite vale para todas.
    const hexRogue = { weaponProficiencies: 'Armas simples, Armas marciais com a propriedade Acuidade ou Leve, Armas marciais' };
    expect(weaponProficient(hexRogue, 'Greatsword', greatsword)).toBe(true);
  });
});

describe('CA pelo equipamento', () => {
  it('leve soma DES, média até +2, pesada nada; escudo +2 e estilo Defesa +1', () => {
    expect(armorEffects(hero({ inventory: [item('Leather', { equipped: true })] })).armorClass).toBe(13);
    expect(armorEffects(hero({ abilities: { ...hero().abilities, dex: 18 }, inventory: [item('Breastplate', { equipped: true })] })).armorClass).toBe(16);
    const plate = hero({ inventory: [item('Plate', { equipped: true }), item('Shield', { equipped: true })] });
    expect(armorEffects(plate).armorClass).toBe(20);
    plate.features = [{ id: 'f', name: 'Defense', source: 'Fighting Style', description: '' }];
    expect(armorEffects(plate).armorClass).toBe(21);
    plate.acBonus = 1; // Anel de Proteção
    expect(armorEffects(plate).armorClass).toBe(22);
  });

  it('itens guardados não contam; sem armadura vale a Defesa sem Armadura de Bárbaro e Monge', () => {
    expect(armorEffects(hero({ inventory: [item('Plate')] })).armorClass).toBe(12);
    const barb = hero({ classes: [{ classId: 'barbarian', subclass: '', level: 1 }] });
    expect(armorEffects(barb)).toMatchObject({ armorClass: 14, base: 'barbarian' });
    const monk = hero({ classes: [{ classId: 'monk', subclass: '', level: 1 }] });
    expect(armorEffects(monk)).toMatchObject({ armorClass: 13, base: 'monk' });
    // Monge com escudo perde a Defesa sem Armadura.
    expect(armorEffects({ ...monk, inventory: [item('Shield', { equipped: true })] }).armorClass).toBe(14);
  });

  it('armadura sem treinamento: desvantagem em FOR/DES e sem magia, nas duas edições', () => {
    const wizard = hero({ armorTraining: { light: false, medium: false, heavy: false, shields: false } });
    wizard.inventory = [item('Chain Mail', { equipped: true })];
    for (const edition of ['55', '2014'] as const) {
      const d = deriveStats({ ...wizard, edition });
      expect(d.armor).toMatchObject({ disadvantageStrDex: true, noSpellcasting: true, untrained: ['heavy'] });
      expect(d.saves.dex.disadvantage).toBe(true);
      expect(d.saves.wis.disadvantage).toBe(false);
      expect(d.skills.athletics.disadvantage).toBe(true);
      expect(d.checkDisadvantage.str).toBe(true);
      expect(d.skills.perception.disadvantage).toBe(false);
    }
  });

  it('escudo sem treinamento: 5.5 só perde a CA; 2014 dá desvantagem', () => {
    const s = hero({ armorTraining: { light: true, medium: true, heavy: true, shields: false } });
    s.inventory = [item('Shield', { equipped: true })];
    expect(armorEffects(s)).toMatchObject({ armorClass: 12, shieldIgnored: true, disadvantageStrDex: false });
    expect(armorEffects({ ...s, edition: '2014' })).toMatchObject({ armorClass: 14, shieldIgnored: false, disadvantageStrDex: true });
  });

  it('Furtividade com desvantagem e −10 pés sem a FOR da armadura pesada (anão 2014 não perde)', () => {
    const weak = hero({ abilities: { ...hero().abilities, str: 12 }, inventory: [item('Chain Mail', { equipped: true })] });
    const d = deriveStats(weak);
    expect(d.skills.stealth.disadvantage).toBe(true);
    expect(d.armor.strengthRequired).toBe(13);
    expect(d.speed).toBe(20);
    expect(deriveStats({ ...weak, edition: '2014', species: 'Anão' }).speed).toBe(30);
    expect(deriveStats({ ...weak, abilities: { ...weak.abilities, str: 13 } }).speed).toBe(30);
  });

  it('CA manual continua valendo até o jogador equipar uma armadura', () => {
    const s = hero({ acMode: 'manual', armorClass: 15, inventory: [item('Scale Mail')] });
    expect(deriveStats(s).armorClass).toBe(15);
    const worn = equipItem(s, 'Scale Mail', true);
    expect(worn.acMode).toBe('auto');
    expect(worn.armorClass).toBe(16);
    expect(deriveStats(worn).armorClass).toBe(16);
  });
});

describe('equipar', () => {
  it('só uma armadura e um escudo por vez', () => {
    let s = hero({ inventory: [item('Leather', { equipped: true }), item('Shield', { equipped: true }), item('Half Plate')] });
    s = equipItem(s, 'Half Plate', true);
    expect(s.inventory.map((x) => [x.name, x.equipped])).toEqual([
      ['Leather', false],
      ['Shield', true],
      ['Half Plate', true],
    ]);
    expect(s.armorClass).toBe(19);
  });

  it('arma equipada vira ataque ligado ao item; guardada, o ataque fica marcado', () => {
    let s = hero({ weaponProficiencies: 'Armas simples e marciais', weaponMasteries: ['Longsword'] });
    s.inventory = [item('Longsword')];
    s = equipItem(s, 'Longsword', true);
    expect(s.attacks).toMatchObject([{ itemId: 'Longsword', ability: 'str', proficient: true, damage: '1d8', mastery: 'Sap' }]);
    expect(deriveStats(s).attacks[0]).toMatchObject({ toHit: 5, damage: '1d8+3', versatile: '1d10+3', crit: '2d8+3', equipped: true });
    s = equipItem(s, 'Longsword', false);
    expect(s.attacks).toHaveLength(1);
    expect(deriveStats(s).attacks[0].equipped).toBe(false);
    // Equipar de novo não duplica.
    expect(equipItem(s, 'Longsword', true).attacks).toHaveLength(1);
  });

  it('arma Pesada com FOR baixa dá desvantagem na 5.5', () => {
    let s = hero({ abilities: { ...hero().abilities, str: 10 }, inventory: [item('Greatsword')] });
    s = equipItem(s, 'Greatsword', true);
    expect(deriveStats(s).attacks[0].disadvantage).toEqual(['arma Pesada']);
    expect(deriveStats({ ...s, edition: '2014' }).attacks[0].disadvantage).toEqual([]);
  });
});

describe('dados de dano', () => {
  it('crítico dobra só os dados; dados a mais somam ao mesmo tipo', () => {
    expect(critFormula('1d8+3')).toBe('2d8+3');
    expect(critFormula('2d6+1d4+2')).toBe('4d6+2d4+2');
    expect(addDice('8d6', '1d6', 2)).toBe('10d6');
    expect(addDice('3d8', '1d6', 1)).toBe('3d8+1d6');
    expect(addDice('3d8', '1d8', 0)).toBe('3d8');
  });
});

describe('magias de ataque', () => {
  const spell = (p: Partial<Spell>): Spell => ({ id: 's', name: 'X', level: 0, prepared: true, notes: '', ...p });

  it('lê ataque, salvaguarda, dano e círculo maior do texto (fichas antigas)', () => {
    const fireBolt = spell({
      name: 'Fire Bolt',
      description: 'You hurl a mote of fire. Make a ranged spell attack against the target. On a hit, the target takes 1d10 Fire damage.',
    });
    expect(spellCombat(fireBolt)).toEqual({ attack: 'ranged', damage: '1d10', damageType: 'Fogo' });
    expect(spellDamage(fireBolt, spellCombat(fireBolt), 5)).toBe('2d10');
    expect(spellDamage(fireBolt, spellCombat(fireBolt), 17)).toBe('4d10');

    const fireball = spell({
      name: 'Fireball',
      level: 3,
      description:
        'Each creature in a 20-foot-radius Sphere makes a Dexterity saving throw, taking 8d6 Fire damage on a failed save.\n\nUsing a Higher-Level Spell Slot. The damage increases by 1d6 for each spell slot level above 3.',
    });
    const c = spellCombat(fireball);
    expect(c).toEqual({ save: 'dex', damage: '8d6', damageType: 'Fogo', upcast: '1d6' });
    expect(spellDamage(fireball, c, 5, 5)).toBe('10d6');

    expect(spellCombat(spell({ name: 'Shield', level: 1, description: 'An imperceptible barrier of magical force protects you.' }))).toEqual({});
  });

  it('magias de cura e de valor fixo', () => {
    const cure = spell({
      name: 'Cure Wounds',
      level: 1,
      description:
        'A creature you touch regains a number of Hit Points equal to 2d8 plus your spellcasting ability modifier.\n\nUsing a Higher-Level Spell Slot. The healing increases by 2d8 for each spell slot level above 1.',
    });
    const c = spellCombat(cure);
    expect(c).toEqual({ heal: '2d8', healMod: true, upcast: '2d8' });
    expect(spellHealing(cure, c, 1, 4)).toBe('2d8+4');
    expect(spellHealing(cure, c, 2, 4)).toBe('4d8+4');
    expect(spellHealing(cure, c, 1, -1)).toBe('2d8-1');

    const old = spell({ level: 1, description: 'A creature of your choice regains hit points equal to 1d4 + your spellcasting ability modifier.' });
    expect(spellCombat(old)).toEqual({ heal: '1d4', healMod: true });

    const heal = spell({ level: 6, description: 'Positive energy washes through the target, restoring 70 Hit Points.' });
    expect(spellHealing(heal, spellCombat(heal), 6, 4)).toBe('70');

    const aid = spell({
      level: 2,
      description:
        "Each target's Hit Point maximum and current Hit Points increase by 5 for the duration.\n\nUsing a Higher-Level Spell Slot. Each target's Hit Points increase by 5 for each spell slot level above 2.",
    });
    expect(spellHealing(aid, spellCombat(aid), 4)).toBe('15');

    const agathys = spell({
      level: 1,
      description:
        'You gain 5 Temporary Hit Points. If a creature hits you with a melee attack roll before the spell ends, the creature takes 5 Cold damage.\n\nUsing a Higher-Level Spell Slot. The Temporary Hit Points and the Cold damage both increase by 5 for each spell slot level above 1.',
    });
    const a = spellCombat(agathys);
    expect(a).toMatchObject({ damage: '5', damageType: 'Frio', heal: '5', tempHp: true, upcast: '5' });
    expect(spellDamage(agathys, a, 5, 3)).toBe('15');
    expect(spellHealing(agathys, a, 3)).toBe('15');

    const guardian = spell({ level: 4, description: 'makes a Dexterity saving throw, taking 20 Radiant damage on a failed save or half as much damage on a successful one.' });
    expect(spellCombat(guardian)).toEqual({ save: 'dex', damage: '20', damageType: 'Radiante' });
    // Não é dano que a magia causa.
    const meld = spell({ level: 3, description: 'Minor physical damage to the stone doesn’t harm you, but its destruction expels you and deals 50 Force damage to you.' });
    expect(spellCombat(meld)).toEqual({});
  });

  it('campos gravados pelo catálogo valem mais que o texto', () => {
    expect(spellCombat(spell({ save: 'wis', damage: '1d8', damageType: 'Necrótico', description: '' }))).toEqual({
      save: 'wis',
      damage: '1d8',
      damageType: 'Necrótico',
    });
  });

  it('o catálogo do 5etools grava ataque, salvaguarda e dano', () => {
    const [fireBolt, fireball] = buildSpellCatalog({
      spellFiles: [
        {
          spell: [
            {
              name: 'Fire Bolt',
              source: 'XPHB',
              level: 0,
              school: 'V',
              entries: ['Make a ranged spell attack. On a hit, the target takes {@damage 1d10} Fire damage.'],
              spellAttack: ['R'],
              damageInflict: ['fire'],
              scalingLevelDice: { label: 'Fire damage', scaling: { '1': '1d10', '5': '2d10', '11': '3d10', '17': '4d10' } },
            },
            {
              name: 'Fireball',
              source: 'XPHB',
              level: 3,
              school: 'V',
              entries: ['Each creature makes a Dexterity saving throw, taking {@damage 8d6} Fire damage.'],
              entriesHigherLevel: [{ type: 'entries', name: 'Using a Higher-Level Spell Slot', entries: ['The damage increases by {@scaledamage 8d6|3-9|1d6}.'] }],
              savingThrow: ['dexterity'],
              damageInflict: ['fire'],
            },
          ],
        },
      ],
      sources: {},
      books: {},
      adventures: {},
    });
    expect(fireBolt).toMatchObject({ attack: 'ranged', damage: '1d10', damageType: 'Fogo' });
    expect(fireball).toMatchObject({ save: 'dex', damage: '8d6', damageType: 'Fogo', upcast: '1d6' });
  });
});

describe('itens que dão bônus', () => {
  const worn = (name: string, p: Partial<InventoryItem> = {}) => item(name, { equipped: true, attuned: true, ...p });

  it('Anel de Proteção: +1 CA e salvaguardas, só equipado e sintonizado', () => {
    const base = deriveStats(hero({ inventory: [item('Chain Mail', { equipped: true })] }));
    const ring = deriveStats(hero({ inventory: [item('Chain Mail', { equipped: true }), worn('Anel de Proteção')] }));
    expect(ring.armorClass).toBe(base.armorClass + 1);
    expect(ring.saves.wis.bonus).toBe(base.saves.wis.bonus + 1);
    expect(ring.skills.perception.bonus).toBe(base.skills.perception.bonus);
    const unattuned = hero({ inventory: [worn('Ring of Protection', { attuned: false })] });
    expect(armorEffects(unattuned)).toMatchObject({ itemAc: 0 });
    expect(armorEffects(unattuned).items.unattuned.map((x) => x.name)).toEqual(['Ring of Protection']);
    // Guardado no inventário não conta; dois anéis iguais não acumulam.
    expect(armorEffects(hero({ inventory: [item('Ring of Protection', { attuned: true })] })).itemAc).toBe(0);
    expect(armorEffects(hero({ inventory: [worn('Ring of Protection'), { ...worn('Ring of Protection'), id: 'r2' }] })).itemAc).toBe(1);
  });

  it('Braceletes de Defesa só sem armadura nem escudo; Manto soma com eles', () => {
    expect(armorEffects(hero({ inventory: [worn('Bracers of Defense')] })).armorClass).toBe(14);
    expect(armorEffects(hero({ inventory: [worn('Bracers of Defense'), item('Shield', { equipped: true })] })).armorClass).toBe(14);
    expect(armorEffects(hero({ inventory: [worn('Bracers of Defense'), worn('Manto de Proteção')] })).armorClass).toBe(15);
  });

  it('atributos: Amuleto da Saúde fixa CON 19, Pedra Ioun soma até 20', () => {
    const s = hero({ inventory: [worn('Amulet of Health'), worn('Ioun Stone, Strength')] });
    expect(effectiveAbilities(s)).toMatchObject({ con: 19, str: 18 });
    const d = deriveStats(s);
    expect(d.modifiers.con).toBe(4);
    expect(d.saves.con.bonus).toBe(6); // guerreiro: proficiente em CON
    expect(effectiveAbilities(hero({ abilities: { ...hero().abilities, str: 19 }, inventory: [worn('Ioun Stone, Strength')] })).str).toBe(20);
    // Manoplas não fazem nada com FOR maior.
    expect(effectiveAbilities(hero({ abilities: { ...hero().abilities, str: 20 }, inventory: [worn('Gauntlets of Ogre Power')] })).str).toBe(20);
  });

  it('Pedra da Boa Sorte soma em testes, perícias, iniciativa e salvaguardas', () => {
    const base = deriveStats(hero());
    const d = deriveStats(hero({ inventory: [worn('Pedra da Boa Sorte')] }));
    expect(d.checkBonus).toBe(1);
    expect(d.skills.athletics.bonus).toBe(base.skills.athletics.bonus + 1);
    expect(d.initiative).toBe(base.initiative + 1);
    expect(d.saves.dex.bonus).toBe(base.saves.dex.bonus + 1);
    expect(d.passivePerception).toBe(base.passivePerception + 1);
  });

  it('focos +N somam no ataque de magia (e na CD, se o item diz)', () => {
    const wizard = (inv: InventoryItem[]) =>
      deriveStats({ ...hero({ inventory: inv }), classes: [{ classId: 'wizard', subclass: '', level: 1 }] });
    const base = wizard([]);
    const wand = wizard([worn('+2 Wand of the War Mage')]);
    expect(wand.spellAttack).toBe(base.spellAttack! + 2);
    expect(wand.spellSaveDc).toBe(base.spellSaveDc);
    expect(wand.spellcastingModifier).toBe(base.spellcastingModifier);
    const rod = wizard([worn('Rod of the Pact Keeper +1')]);
    expect(rod.spellSaveDc).toBe(base.spellSaveDc! + 1);
  });

  it('arma +N: o bônus vem do item e acompanha o nome', () => {
    let s = hero({ weaponProficiencies: 'Armas simples e marciais', inventory: [item('Espada Longa +1')] });
    s = equipItem(s, 'Espada Longa +1', true);
    expect(s.attacks[0]).toMatchObject({ bonus: 0, itemBonus: true });
    let atk = deriveStats(s).attacks[0];
    expect(atk.toHit).toBe(3 + 2 + 1);
    expect(atk.damage).toBe('1d8+4');
    expect(atk.itemBonus).toBe(1);
    s = { ...s, inventory: s.inventory.map((x) => ({ ...x, name: 'Espada Longa +2' })) };
    atk = deriveStats(s).attacks[0];
    expect(atk.toHit).toBe(7);
    expect(atk.damage).toBe('1d8+5');
  });

  it('Braceletes de Arquearia: +2 no dano só das armas à distância', () => {
    let s = hero({ inventory: [item('Longbow'), item('Longsword'), worn('Bracers of Archery')] });
    s = equipItem(equipItem(s, 'Longbow', true), 'Longsword', true);
    const [bow, sword] = deriveStats(s).attacks;
    expect(bow.damage).toBe('1d8+4');
    expect(sword.damage).toBe('1d8+3');
  });

  it('ataques antigos com o +N dentro do bônus passam a ler do item sem mudar o acerto', () => {
    const s = hero({
      inventory: [item('w', { name: 'Longsword +1', equipped: true })],
      attacks: [{ id: 'a', itemId: 'w', name: 'Longsword +1', ability: 'str', proficient: true, bonus: 1, damage: '1d8', damageType: '', mastery: '', notes: '' }],
    });
    const before = deriveStats(s).attacks[0].toHit;
    const after = withDerivedAc(s);
    expect(after.attacks[0]).toMatchObject({ bonus: 0, itemBonus: true });
    expect(deriveStats(after).attacks[0].toHit).toBe(before);
  });

  it('armadura que pede sintonização só dá o +N sintonizada', () => {
    const scale = (attuned: boolean) =>
      armorEffects(hero({ inventory: [item('Dragon Scale', { equipped: true, attuned, attunement: true, armor: { kind: 'medium', ac: 14, bonus: 1 } })] })).armorClass;
    expect(scale(true)).toBe(17);
    expect(scale(false)).toBe(16);
  });
});

describe('itens mágicos do catálogo', () => {
  const catalog = buildItemCatalog({
    items: {
      item: [
        { name: 'Ring of Protection', source: 'XDMG', type: 'RG|XDMG', rarity: 'rare', reqAttune: true, bonusAc: '+1', bonusSavingThrow: '+1' },
        { name: 'Amulet of Health', source: 'XDMG', wondrous: true, rarity: 'rare', reqAttune: true, ability: { static: { con: 19 } } },
        { name: 'Manual of Bodily Health', source: 'XDMG', wondrous: true, rarity: 'very rare', ability: { con: 2 } },
      ],
    },
    itemsBase: {
      baseitem: [
        { name: 'Longsword', source: 'XPHB', type: 'M|XPHB', weapon: true, weaponCategory: 'martial', dmg1: '1d8', dmgType: 'S', dmg2: '1d10', property: ['V|XPHB'], value: 1500, weight: 3 },
        { name: 'Chain Mail', source: 'XPHB', type: 'HA|XPHB', armor: true, ac: 16, strength: '13', stealth: true, value: 7500, weight: 55 },
        { name: 'Net', source: 'XPHB', type: 'R|XPHB', weapon: true, weaponCategory: 'martial' },
      ],
    },
    magicVariants: {
      magicvariant: [
        { name: '+2 Weapon', requires: [{ weapon: true }], inherits: { namePrefix: '+2 ', source: 'XDMG', rarity: 'rare', bonusWeapon: '+2', entries: ['You have a {=bonusWeapon} bonus to attack and damage rolls.'] } },
        { name: '+1 Armor', requires: [{ type: 'HA|XPHB' }], inherits: { namePrefix: '+1 ', source: 'XDMG', rarity: 'rare', bonusAc: '+1', entries: ['You have a {=bonusAc} bonus to AC.'] } },
        { name: 'Flame Tongue', requires: [{ weapon: true }], inherits: { namePrefix: '', nameSuffix: ' of Flame', source: 'XDMG', rarity: 'rare' } },
      ],
    },
    books: {},
    adventures: {},
  });
  const byName = (n: string) => catalog.find((x) => x.name === n)!;

  it('lê os bônus do 5etools (manuais ficam de fora, porque mudam o atributo de vez)', () => {
    expect(byName('Ring of Protection')).toMatchObject({ bonuses: { ac: 1, save: 1 }, attunement: true });
    expect(byName('Amulet of Health').bonuses).toEqual({ abilitySet: { con: 19 } });
    expect(byName('Manual of Bodily Health').bonuses).toBeUndefined();
    expect(itemGearFields(byName('Ring of Protection'))).toEqual({ bonuses: { ac: 1, save: 1 }, attunement: true });
  });

  it('cria armas e armaduras +N a partir dos itens base, com preço pela raridade', () => {
    const sword = byName('+2 Longsword');
    expect(sword).toMatchObject({ value: 0, rarity: 'raro', weapon: { damage: '1d8', bonus: 2 } });
    expect(sword.text).toContain('+2 bonus');
    expect(byName('+1 Chain Mail')).toMatchObject({ armor: { kind: 'heavy', ac: 16, bonus: 1 } });
    expect(catalog.find((x) => x.name === '+2 Net')).toBeUndefined();
    expect(catalog.find((x) => /Flame/.test(x.name))).toBeUndefined();
  });
});

describe('itens customizados', () => {
  it('dano, CA e bônus editados valem na ficha e levam o dano novo ao ataque', () => {
    let s = hero({ weaponProficiencies: 'Armas simples e marciais', inventory: [item('x', { name: 'Lâmina do Vovô' })] });
    s = setItemProps(s, 'x', {
      weapon: { damage: '1d10', damageType: 'Cortante', ranged: false, finesse: false, category: 'martial', mastery: '', properties: [], bonus: 1 },
      bonuses: { save: 1 },
    });
    expect(s.attacks).toHaveLength(0); // guardada: ainda sem ataque
    s = equipItem(s, 'x', true);
    let atk = deriveStats(s).attacks[0];
    expect(atk).toMatchObject({ toHit: 3 + 2 + 1, damage: '1d10+4' });
    expect(deriveStats(s).saves.wis.bonus).toBe(deriveStats(hero()).saves.wis.bonus + 1);
    s = setItemProps(s, 'x', { ...s.inventory[0], weapon: { ...s.inventory[0].weapon!, damage: '2d6', ranged: true } });
    expect(s.attacks[0]).toMatchObject({ damage: '2d6', ability: 'dex' });
    atk = deriveStats(s).attacks[0];
    expect(atk.damage).toBe('2d6+3');
  });

  it('armadura customizada vestida muda a CA', () => {
    let s = hero({ inventory: [item('x', { name: 'Couraça de Osso', equipped: true })] });
    s = setItemProps(s, 'x', { armor: { kind: 'medium', ac: 15, bonus: 1 }, bonuses: { save: 1 }, attunement: true });
    expect(s.acMode).toBe('auto');
    expect(armorEffects(s).armorClass).toBe(15 + 2); // sem sintonização: só a CA base
    s = { ...s, inventory: s.inventory.map((x) => ({ ...x, attuned: true })) };
    expect(armorEffects(s).armorClass).toBe(15 + 2 + 1);
  });
});

describe('espaços de magia', () => {
  const slots = [
    { max: 4, used: 4 },
    { max: 3, used: 1 },
    { max: 2, used: 0 },
    ...Array.from({ length: 6 }, () => ({ max: 0, used: 0 })),
  ];

  it('lista o círculo da magia e os acima que a ficha tem, com o que resta', () => {
    expect(slotOptions(slots, 1)).toEqual([
      { level: 1, left: 0, max: 4 },
      { level: 2, left: 2, max: 3 },
      { level: 3, left: 2, max: 2 },
    ]);
    expect(slotOptions(slots, 3)).toEqual([{ level: 3, left: 2, max: 2 }]);
    expect(slotOptions(slots, 4)).toEqual([]);
    expect(slotOptions(slots, 0)).toEqual([]);
  });

  it('gasta um espaço sem passar do máximo', () => {
    expect(spendSlot(slots, 2)[1]).toEqual({ max: 3, used: 2 });
    expect(spendSlot(slots, 1)[0]).toEqual({ max: 4, used: 4 });
    expect(spendSlot(slots, 2)[0]).toBe(slots[0]);
  });
});

describe('magia de pacto', () => {
  it('segue a tabela do Bruxo', () => {
    expect(pactMagic([{ classId: 'fighter', level: 5 }])).toBeUndefined();
    expect(pactMagic([{ classId: 'warlock', level: 1 }])).toEqual({ level: 1, slots: 1 });
    expect(pactMagic([{ classId: 'warlock', level: 3 }])).toEqual({ level: 2, slots: 2 });
    expect(pactMagic([{ classId: 'warlock', level: 9 }])).toEqual({ level: 5, slots: 2 });
    expect(pactMagic([{ classId: 'warlock', level: 11 }])).toEqual({ level: 5, slots: 3 });
    expect(pactMagic([{ classId: 'paladin', level: 6 }, { classId: 'warlock', level: 20 }])).toEqual({ level: 5, slots: 4 });
  });

  it('magia de 1º círculo de um Bruxo de nível 3 usa o espaço de pacto do 2º', () => {
    const slots = Array.from({ length: 9 }, (_, i) => ({ max: i === 1 ? 2 : 0, used: 0 }));
    expect(slotOptions(slots, 1)).toEqual([{ level: 2, left: 2, max: 2 }]);
    const spent = spendSlot(spendSlot(slots, 2), 2);
    expect(spent[1].used).toBe(2);
    expect(recoverPactSlots(spent, { level: 2, slots: 2 })[1].used).toBe(0);
  });
});
