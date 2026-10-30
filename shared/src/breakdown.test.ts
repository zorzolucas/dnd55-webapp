import { describe, expect, it } from 'vitest';
import { newCharacterSheet, type CharacterSheet, type InventoryItem } from './character';
import { sumParts, type BonusPart } from './equipment';
import { deriveStats } from './rules';
import { SKILL_KEYS, ABILITIES } from './data';

const item = (name: string, p: Partial<InventoryItem> = {}): InventoryItem => ({
  id: name,
  name,
  quantity: 1,
  weight: 0,
  equipped: true,
  attuned: true,
  notes: '',
  ...p,
});

function hero(p: Partial<CharacterSheet> = {}): CharacterSheet {
  const s = newCharacterSheet('Bruna', 'fighter');
  s.abilities = { str: 16, dex: 14, con: 14, int: 10, wis: 12, cha: 8 };
  s.armorTraining = { light: true, medium: true, heavy: true, shields: true };
  return { ...s, ...p };
}

const kinds = (parts: BonusPart[]) => parts.map((p) => [p.kind, p.n, p.name ?? p.ability ?? ''].join(' '));

// Toda parcela mostrada tem que somar o valor que a ficha usa.
function expectConsistent(sheet: CharacterSheet) {
  const d = deriveStats(sheet);
  const b = d.breakdown;
  expect(sumParts(b.armorClass)).toBe(d.armorClass);
  expect(sumParts(b.initiative)).toBe(d.initiative);
  expect(sumParts(b.speed)).toBe(d.speed);
  expect(sumParts(b.passives.perception)).toBe(d.passivePerception);
  for (const a of ABILITIES) {
    expect(sumParts(b.saves[a])).toBe(d.saves[a].bonus);
    expect(sumParts(b.checks[a])).toBe(d.modifiers[a] + d.checkBonus + d.d20Penalty);
  }
  for (const s of SKILL_KEYS) expect(sumParts(b.skills[s])).toBe(d.skills[s].bonus);
  if (d.spellSaveDc !== undefined) {
    expect(sumParts(b.spellSaveDc!)).toBe(d.spellSaveDc);
    expect(sumParts(b.spellAttack!)).toBe(d.spellAttack);
  }
  d.attacks.forEach((a) => expect(sumParts(a.hitParts)).toBe(a.toHit));
  return d;
}

describe('de onde vem cada bônus', () => {
  it('CA com armadura média, escudo +1, Anel de Proteção e estilo Defesa', () => {
    const d = expectConsistent(
      hero({
        acMode: 'auto',
        acBonus: 1,
        features: [{ id: 'f', name: 'Defense', source: '', description: '' }],
        abilities: { str: 16, dex: 18, con: 14, int: 10, wis: 12, cha: 8 },
        inventory: [item('Half Plate'), item('Shield +1'), item('Ring of Protection')],
      }),
    );
    expect(kinds(d.breakdown.armorClass)).toEqual([
      'armor 15 Half Plate',
      'ability 2 dex',
      'shield 2 Shield +1',
      'magic 1 Shield +1',
      'item 1 Ring of Protection',
      'feature 1 Defense',
      'manual 1 ',
    ]);
    expect(d.breakdown.armorClass[1].max).toBe(2);
    expect(d.armorClass).toBe(23);
  });

  it('Defesa sem Armadura do Bárbaro e CA digitada à mão', () => {
    const barb = hero({ classes: [{ classId: 'barbarian', level: 3, subclass: '' }], acMode: 'auto' });
    expect(kinds(expectConsistent(barb).breakdown.armorClass)).toEqual([
      'feature 10 Unarmored Defense (Barbarian)',
      'ability 2 dex',
      'ability 2 con',
    ]);
    const manual = expectConsistent(hero({ acMode: 'manual', armorClass: 17 }));
    expect(kinds(manual.breakdown.armorClass)).toEqual(['typed 17 ']);
  });

  it('salvaguardas, perícias com especialização, itens e exaustão', () => {
    const d = expectConsistent(
      hero({
        exhaustion: 1,
        skills: { stealth: 'expertise' },
        inventory: [item('Cloak of Protection'), item('Stone of Good Luck (Luckstone)')],
      }),
    );
    expect(kinds(d.breakdown.saves.str)).toEqual([
      'ability 3 str',
      'proficiency 2 ',
      'item 1 Cloak of Protection',
      'item 1 Stone of Good Luck (Luckstone)',
      'exhaustion -2 ',
    ]);
    expect(kinds(d.breakdown.skills.stealth)).toEqual([
      'ability 2 dex',
      'expertise 4 ',
      'item 1 Stone of Good Luck (Luckstone)',
      'exhaustion -2 ',
    ]);
    // A passiva não sofre a exaustão.
    expect(d.breakdown.passives.perception.some((p) => p.kind === 'exhaustion')).toBe(false);
  });

  it('ataque com arma +1 e Braceletes de Arquearia, e o dano', () => {
    const sheet = hero({
      inventory: [item('Longbow +1', { attuned: false }), item('Bracers of Archery')],
      attacks: [
        {
          id: 'a',
          itemId: 'Longbow +1',
          name: 'Longbow +1',
          ability: 'dex',
          proficient: true,
          bonus: 0,
          itemBonus: true,
          damage: '1d8',
          damageType: 'Perfurante',
          mastery: '',
          notes: '',
        },
      ],
    });
    const d = expectConsistent(sheet);
    expect(kinds(d.attacks[0].hitParts)).toEqual(['ability 2 dex', 'proficiency 2 ', 'magic 1 Longbow +1']);
    expect(kinds(d.attacks[0].damageParts)).toEqual(['dice 0 ', 'ability 2 dex', 'magic 1 Longbow +1', 'item 2 Bracers of Archery']);
    expect(d.attacks[0].damage).toBe('1d8+5');
  });

  it('conjuração e deslocamento com armadura pesada sem Força', () => {
    const d = expectConsistent(
      hero({
        classes: [{ classId: 'wizard', level: 5, subclass: '' }],
        abilities: { str: 8, dex: 14, con: 14, int: 18, wis: 12, cha: 8 },
        inventory: [item('Plate')],
      }),
    );
    expect(kinds(d.breakdown.spellSaveDc!)).toEqual(['base 8 ', 'ability 4 int', 'proficiency 3 ']);
    expect(kinds(d.breakdown.speed)).toEqual(['base 30 ', 'heavyArmor -10 ']);
  });
});
