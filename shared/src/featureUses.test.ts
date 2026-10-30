import { describe, expect, it } from 'vitest';
import { newCharacterSheet, type CharacterSheet, type InventoryItem } from './character';
import { equipItem } from './equipment';
import { bindFeatureWeapon, featureUsage, weaponAbilityOptions } from './featureUses';
import { deriveStats } from './rules';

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

const feature = (name: string, description = '') => ({ id: name, name, source: '', description });

function sheetWith(classId: string, p: Partial<CharacterSheet> = {}, level = 5): CharacterSheet {
  const s = newCharacterSheet('Teste', classId);
  s.classes = [{ classId, subclass: '', level }];
  s.abilities = { str: 10, dex: 12, con: 14, int: 16, wis: 14, cha: 18 };
  s.weaponProficiencies = 'Armas simples e marciais';
  return { ...s, ...p };
}

const armed = (s: CharacterSheet, ...names: string[]) =>
  names.reduce((acc, n) => equipItem({ ...acc, inventory: [...acc.inventory, item(n)] }, n, true), s);

const sources = (s: CharacterSheet, i = 0) => weaponAbilityOptions(s, s.attacks[i]).map((o) => `${o.source}:${o.ability}`);

const PACT_2024 =
  'As a Bonus Action, you can conjure a pact weapon in your hand. Whenever you attack with the bonded weapon, you can use your Charisma modifier for the attack and damage rolls instead of using Strength or Dexterity.';

describe('atributo alternativo em ataques com arma', () => {
  it('Pacto da Lâmina 5.5: Carisma nas armas corpo a corpo, não nas de distância', () => {
    const s = armed(sheetWith('warlock', { features: [feature('Pact of the Blade', PACT_2024)] }), 'Longsword', 'Shortbow');
    expect(sources(s, 0)).toEqual(['Pact of the Blade:cha']);
    expect(sources(s, 1)).toEqual([]);
  });

  it('Pacto da Lâmina 2014 não dá Carisma; Lâmina Maldita dá, sem Duas Mãos', () => {
    const base = sheetWith('warlock', { edition: '2014', features: [feature('Pact of the Blade')] });
    expect(sources(armed(base, 'Longsword'))).toEqual([]);
    const hex = armed({ ...base, features: [feature('Hex Warrior')] }, 'Longsword', 'Greatsword');
    expect(sources(hex, 0)).toEqual(['Hex Warrior:cha']);
    expect(sources(hex, 1)).toEqual([]);
    // Com o Pacto da Lâmina, qualquer arma de pacto.
    const both = armed({ ...base, features: [feature('Hex Warrior'), feature('Pact of the Blade')] }, 'Greatsword');
    expect(sources(both)).toEqual(['Hex Warrior:cha']);
  });

  it('subclasse sem a característica gravada também conta (Lâmina Maldita digitada)', () => {
    const s = sheetWith('warlock', { edition: '2014' });
    s.classes = [{ classId: 'warlock', subclass: 'The Hexblade', level: 3 }];
    expect(sources(armed(s, 'Rapier'))).toEqual(['Hex Warrior:cha']);
  });

  it('Ferreiro de Batalha: Inteligência só em arma mágica', () => {
    const s = sheetWith('artificer', { features: [feature('Battle Ready')] });
    expect(sources(armed(s, 'Longsword'))).toEqual([]);
    expect(sources(armed(s, 'Longsword +1'))).toEqual(['Battle Ready:int']);
  });

  it('Bordão Místico: atributo de conjuração em Clava e Bordão', () => {
    const s = sheetWith('druid');
    s.spellcasting.spells = [{ id: 'sh', name: 'Shillelagh', level: 0, prepared: false, notes: '' }];
    const a = armed(s, 'Quarterstaff', 'Dagger');
    expect(sources(a, 0)).toEqual(['Shillelagh:wis']);
    expect(sources(a, 1)).toEqual([]);
  });

  it('Golpe Certeiro só na 5.5; Monge usa Destreza nas armas de monge', () => {
    const s = sheetWith('monk');
    s.spellcasting.spells = [{ id: 'ts', name: 'True Strike', level: 0, prepared: false, notes: '' }];
    const a = armed(s, 'Spear', 'Longsword');
    // Monge não conjura: o Golpe Certeiro precisa de um atributo de conjuração.
    expect(sources(a, 0)).toEqual(['Martial Arts:dex']);
    expect(sources(a, 1)).toEqual([]);
    expect(sources({ ...a, spellcasting: { ...a.spellcasting, ability: 'wis' } }, 1)).toEqual(['True Strike:wis']);
    expect(sources({ ...a, edition: '2014', spellcasting: { ...a.spellcasting, ability: 'wis' } }, 1)).toEqual([]);
    expect(sources(armed({ ...s, edition: '2014' }, 'Shortsword'))).toEqual(['Martial Arts:dex']);
  });
});

describe('características usáveis', () => {
  it('lê ação, usos e recarga do texto', () => {
    const s = sheetWith('fighter');
    expect(
      featureUsage(s, feature('Second Wind', 'As a Bonus Action, you can regain Hit Points. You can use this feature twice. You regain one expended use when you finish a Short Rest.')),
    ).toEqual({ activation: 'bonus', uses: 2, recharge: 'short' });
    expect(featureUsage(s, feature('Darkvision', 'You can see in dim light within 60 feet.'))).toBeUndefined();
    expect(
      featureUsage(s, feature('Bardic Inspiration', 'As a Bonus Action... You can confer a Bardic Inspiration die a number of times equal to your Charisma modifier. You regain all expended uses when you finish a Long Rest.')),
    ).toMatchObject({ uses: 4, recharge: 'long' });
  });

  it('usos pela tabela da classe (Fúria, Canalizar Divindade)', () => {
    expect(featureUsage(sheetWith('barbarian', {}, 6), feature('Rage', 'As a Bonus Action you can enter a Rage.'))).toMatchObject({ uses: 4 });
    expect(featureUsage(sheetWith('cleric', {}, 6), feature('Channel Divinity'))).toMatchObject({ uses: 3, recharge: 'short' });
    expect(featureUsage(sheetWith('cleric', { edition: '2014' }, 6), feature('Channel Divinity'))).toMatchObject({ uses: 2 });
  });

  it('o jogador pode mostrar ou esconder uma característica', () => {
    const s = sheetWith('fighter');
    expect(featureUsage(s, { ...feature('Darkvision'), usable: true })).toEqual({ activation: 'other' });
    expect(featureUsage(s, { ...feature('Second Wind', 'As a Bonus Action'), usable: false })).toBeUndefined();
  });

  it('vincular a arma do Pacto da Lâmina troca o atributo do ataque e desfaz no anterior', () => {
    let s = armed(sheetWith('warlock', { features: [feature('Pact of the Blade', PACT_2024)] }), 'Longsword', 'Mace');
    s = { ...s, weaponProficiencies: 'Armas simples' };
    s.attacks = s.attacks.map((a, i) => ({ ...a, proficient: i === 1 }));
    expect(featureUsage(s, s.features[0])?.bind).toEqual({ ability: 'cha', source: 'Pact of the Blade', proficient: true });
    const [sword, mace] = s.attacks;
    s = bindFeatureWeapon(s, 'Pact of the Blade', sword.id);
    expect(s.attacks.map((a) => a.ability)).toEqual(['cha', 'str']);
    expect(s.attacks[0].proficient).toBe(true); // o vínculo dá proficiência
    expect(deriveStats(s).attacks[0].toHit).toBe(4 + 3); // CAR +4, proficiência +3
    s = bindFeatureWeapon(s, 'Pact of the Blade', mace.id);
    expect(s.attacks.map((a) => a.ability)).toEqual(['str', 'cha']);
    expect(s.attacks[0].proficient).toBe(false); // Espada Longa volta a não ter proficiência
    expect(s.features[0].attackId).toBe(mace.id);
    s = bindFeatureWeapon(s, 'Pact of the Blade', '');
    expect(s.attacks.map((a) => a.ability)).toEqual(['str', 'str']);
    expect(s.features[0].attackId).toBeUndefined();
  });
});
