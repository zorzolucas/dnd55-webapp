import { describe, expect, it } from 'vitest';
import { characterSheetSchema, newCharacterSheet } from './character';
import type { Ability } from './data';
import {
  abilityModifier,
  classLabel,
  deriveStats,
  isStandardArray,
  pointBuyCost,
  proficiencyBonus,
  roll4d6DropLowest,
  suggestedMaxHp,
  raceBonus,
  raceBonusSlots,
  validateBackgroundBonus,
  validateMaxScores,
} from './rules';

describe('modificadores e proficiência', () => {
  it('calcula modificador de atributo', () => {
    expect(abilityModifier(6)).toBe(-2);
    expect(abilityModifier(10)).toBe(0);
    expect(abilityModifier(11)).toBe(0);
    expect(abilityModifier(20)).toBe(5);
    expect(abilityModifier(1)).toBe(-5);
  });

  it('bônus de proficiência pelo nível total', () => {
    expect([1, 4, 5, 8, 9, 13, 17, 20].map(proficiencyBonus)).toEqual([2, 2, 3, 3, 4, 5, 6, 6]);
  });
});

describe('ficha', () => {
  const wizPal = () => {
    const c = newCharacterSheet('Elira', 'wizard');
    c.classes = [
      { classId: 'wizard', subclass: '', level: 3 },
      { classId: 'paladin', subclass: '', level: 1 },
    ];
    c.abilities = { str: 10, dex: 14, con: 12, int: 17, wis: 13, cha: 8 };
    c.skills = { arcana: 'proficient', perception: 'expertise' };
    return c;
  };

  it('multiclasse: nível 4, proficiência +2, salvaguardas da 1ª classe', () => {
    const d = deriveStats(wizPal());
    expect(d.level).toBe(4);
    expect(d.proficiencyBonus).toBe(2);
    expect(d.saves.int).toEqual({ proficient: true, bonus: 5, disadvantage: false });
    expect(d.saves.cha.proficient).toBe(false);
    expect(classLabel(wizPal())).toBe('Mago 3 / Paladino 1');
  });

  it('perícias, passivas, iniciativa e magia', () => {
    const d = deriveStats(wizPal());
    expect(d.skills.arcana.bonus).toBe(5);
    expect(d.skills.perception.bonus).toBe(5); // +1 SAB + 2×2
    expect(d.passivePerception).toBe(15);
    expect(d.initiative).toBe(2);
    expect(d.spellSaveDc).toBe(13);
    expect(d.spellAttack).toBe(5);
  });

  it('exaustão 2024 penaliza testes de d20 e deslocamento, não passivas', () => {
    const c = wizPal();
    c.exhaustion = 2;
    const d = deriveStats(c);
    expect(d.skills.arcana.bonus).toBe(1);
    expect(d.passivePerception).toBe(15);
    expect(d.speed).toBe(20);
  });

  it('PV sugerido: dado máximo no 1º nível, média fixa depois', () => {
    // Mago d6: 6 + 2×4 = 14; Paladino d10: 6; CON +1 × 4 = 4 → 24
    expect(suggestedMaxHp(wizPal())).toBe(24);
  });

  it('ataque com proficiência e dano com modificador', () => {
    const c = wizPal();
    c.attacks = [
      characterSheetSchema.shape.attacks.unwrap().element.parse({
        id: 'a',
        name: 'Adaga',
        ability: 'dex',
        damage: '1d4',
      }),
    ];
    expect(deriveStats(c).attacks[0]).toMatchObject({ id: 'a', toHit: 4, damage: '1d4+2', crit: '2d4+2', equipped: true, disadvantage: [] });
  });
});

describe('criação', () => {
  const array = { str: 15, dex: 14, con: 13, int: 12, wis: 10, cha: 8 };

  it('valida standard array e point buy', () => {
    expect(isStandardArray(array)).toBe(true);
    expect(isStandardArray({ ...array, cha: 9 })).toBe(false);
    expect(pointBuyCost(array)).toBe(27);
    expect(pointBuyCost({ ...array, str: 16 })).toBeNull();
  });

  it('valida bônus de antecedente', () => {
    expect(validateBackgroundBonus(array, { str: 2, dex: 1 })).toBeNull();
    expect(validateBackgroundBonus(array, { str: 1, dex: 1, con: 1 })).toBeNull();
    expect(validateBackgroundBonus(array, { str: 2, dex: 2 })).not.toBeNull();
    expect(validateBackgroundBonus({ ...array, str: 19 }, { str: 2, dex: 1 })).not.toBeNull();
  });

  it('bônus de raça 2014: fixos, escolhas sem repetir e origem customizada (Tasha)', () => {
    const halfElf = { fixed: { cha: 2 }, choices: [{ from: ['str', 'dex', 'con', 'int', 'wis'] as Ability[], amount: 1 }, { from: ['str', 'dex', 'con', 'int', 'wis'] as Ability[], amount: 1 }] };
    const slots = raceBonusSlots(halfElf, false);
    expect(slots.map((s) => [s.amount, s.fixed ?? ''])).toEqual([[2, 'cha'], [1, ''], [1, '']]);
    expect(raceBonus(slots, ['', 'dex', 'con'])).toEqual({ bonus: { cha: 2, dex: 1, con: 1 }, missing: 0 });
    expect(raceBonus(slots, ['', 'dex', 'dex']).missing).toBe(1);
    expect(raceBonus(slots, ['', 'cha', '']).missing).toBe(2); // CAR não está na lista
    // Tasha: o +2 do Carisma pode ir para a Força.
    const free = raceBonusSlots(halfElf, true);
    expect(raceBonus(free, ['str', 'dex', 'cha']).bonus).toEqual({ str: 2, dex: 1, cha: 1 });
    expect(validateMaxScores({ ...array, str: 19 }, { str: 2 })).not.toBeNull();
  });

  it('exaustão 2014: sem penalidade no d20, deslocamento pela metade no nível 2', () => {
    const c = { ...newCharacterSheet('X', 'fighter', '2014'), exhaustion: 2 };
    const d = deriveStats(c);
    expect(d.d20Penalty).toBe(0);
    expect(d.speed).toBe(15);
    expect(d.exhaustionEffects).toBe('Desvantagem em testes de atributo; Deslocamento pela metade');
    expect(deriveStats({ ...c, edition: '55' }).speed).toBe(20);
  });

  it('4d6 descarta o menor', () => {
    const seq = [0, 0.99, 0.5, 0.2]; // 1, 6, 4, 2
    let i = 0;
    expect(roll4d6DropLowest(() => seq[i++])).toBe(12);
  });
});
