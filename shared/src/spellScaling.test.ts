import { describe, expect, it } from 'vitest';
import type { Spell } from './character';
import { critFormula, spellCombat, spellDamage, spellHealing, spellProjectiles } from './equipment';
import { upcastNotes } from './spellScaling';

const spell = (p: Partial<Spell>): Spell => ({ id: 's', name: 'X', level: 1, prepared: true, notes: '', ...p });
const at = (s: Spell, slot: number, level = 5) => spellDamage(s, spellCombat(s), level, slot);

describe('magias em círculos superiores', () => {
  it('aumento a cada dois círculos (Arma Espiritual 2014) e com máximo (Chuva de Espinhos 2014)', () => {
    const weapon = spell({
      name: 'Spiritual Weapon',
      level: 2,
      source: 'PHB',
      upcast: '1d8',
      description:
        'make a melee spell attack against a creature within 5 feet of the weapon. On a hit, the target takes force damage equal to 1d8 + your spellcasting ability modifier.\n\nAt Higher Levels. When you cast this spell using a spell slot of 3rd level or higher, the damage increases by 1d8 for every two slot levels above 2nd.',
      damage: '1d8',
    });
    expect([2, 3, 4, 5, 6, 9].map((n) => at(weapon, n))).toEqual(['1d8', '1d8', '2d8', '2d8', '3d8', '4d8']);

    const thorns = spell({
      name: 'Hail of Thorns',
      source: 'PHB',
      upcast: '1d10',
      damage: '1d10',
      description:
        'A creature takes 1d10 piercing damage on a failed save.\n\nAt Higher Levels. If you cast this spell using a spell slot of 2nd level or higher, the damage increases by 1d10 for each slot level above 1st (to a maximum of 6d10).',
    });
    expect([1, 3, 6, 9].map((n) => at(thorns, n))).toEqual(['1d10', '3d10', '6d10', '6d10']);
  });

  it('dano que muda por faixa de círculo (Arma Elemental) e notas de bônus', () => {
    const ew = spell({
      name: 'Elemental Weapon',
      level: 3,
      source: 'XPHB',
      damage: '1d4',
      upcast: '2d4', // o 5etools marca assim; vale a tabela do texto
      description:
        'the weapon has a +1 bonus to attack rolls and deals an extra 1d4 damage of the chosen type when it hits.\n\nUsing a Higher-Level Spell Slot. If you use a level 5-6 spell slot, the bonus to attack rolls increases to +2, and the extra damage increases to 2d4. If you use a level 7+ spell slot, the bonus increases to +3, and the extra damage increases to 3d4.',
    });
    expect([3, 4, 5, 6, 7, 9].map((n) => at(ew, n))).toEqual(['1d4', '1d4', '2d4', '2d4', '3d4', '3d4']);
    expect(upcastNotes(ew, 7)).toEqual([{ text: 'Bônus +{n}', params: { n: 3 } }]);
    // Dano extra num acerto: o crítico dobra.
    expect(spellCombat(ew).onHit).toBe(true);
  });

  it('Vida Falsa soma 5 PV temporários por círculo', () => {
    const fl = spell({
      name: 'False Life',
      description: 'You gain 2d4 + 4 Temporary Hit Points.\n\nUsing a Higher-Level Spell Slot. You gain 5 additional Temporary Hit Points for each spell slot level above 1.',
    });
    expect(spellHealing(fl, spellCombat(fl), 3)).toBe('2d4+14');
  });

  it('truque que troca o dado (Bordão Místico 2024) e o de dois dados (Dobrar os Mortos)', () => {
    const sh = spell({
      name: 'Shillelagh',
      level: 0,
      damage: '1d8',
      description: 'the weapon deals 1d8 Force damage.\n\nCantrip Upgrade. The damage die changes when you reach levels 5 (d10), 11 (d12), and 17 (2d6).',
    });
    expect([1, 5, 11, 17].map((l) => at(sh, 0, l))).toEqual(['1d8', '1d10', '1d12', '2d6']);
    const toll = spell({
      name: 'Toll the Dead',
      level: 0,
      description:
        'The target must succeed on a Wisdom saving throw or take 1d8 Necrotic damage.\n\nCantrip Upgrade. The damage increases by one die when you reach levels 5 (2d8 or 2d12), 11 (3d8 or 3d12), and 17 (4d8 or 4d12).',
    });
    expect(at(toll, 0, 11)).toBe('3d8');
  });

  it('raios e dardos: Raio Ardente faz um ataque por raio; Mísseis Mágicos somam os dardos', () => {
    const ray = spell({
      name: 'Scorching Ray',
      level: 2,
      description:
        'You hurl three fiery rays. Make a ranged spell attack for each ray. On a hit, the target takes 2d6 Fire damage.\n\nUsing a Higher-Level Spell Slot. You create one additional ray for each spell slot level above 2.',
    });
    const c = spellCombat(ray);
    expect(spellProjectiles(ray, c, 5, 4)).toEqual({ count: 5, kind: 'ray' });
    expect(spellDamage(ray, c, 5, 4)).toBe('2d6');
    expect(critFormula(spellDamage(ray, c, 5, 4))).toBe('4d6');

    const mm = spell({
      name: 'Magic Missile',
      description:
        'You create three glowing darts of magical force. A dart deals 1d4 + 1 Force damage to its target.\n\nUsing a Higher-Level Spell Slot. The spell creates one more dart for each spell slot level above 1.',
    });
    expect(spellDamage(mm, spellCombat(mm), 5, 1)).toBe('3d4+3');
    expect(spellDamage(mm, spellCombat(mm), 5, 3)).toBe('5d4+5');

    const eb = spell({ name: 'Eldritch Blast', level: 0, description: 'On a hit, the target takes 1d10 Force damage. The spell creates two beams at level 5.' });
    expect(spellProjectiles(eb, spellCombat(eb), 11)).toEqual({ count: 3, kind: 'beam' });
  });

  it('crítico de magia dobra também os dados do círculo maior', () => {
    const smite = spell({
      name: 'Divine Smite',
      upcast: '1d8',
      description: 'The target takes an extra 2d8 Radiant damage from the attack.\n\nUsing a Higher-Level Spell Slot. The damage increases by 1d8 for each spell slot level above 1.',
    });
    const c = spellCombat(smite);
    expect(c.onHit).toBe(true);
    expect(critFormula(spellDamage(smite, c, 5, 3))).toBe('8d8');
  });

  it('notas: alvos, área, duração, invocações e tabelas por círculo', () => {
    const hold = spell({
      name: 'Hold Person',
      level: 2,
      description: 'x\n\nUsing a Higher-Level Spell Slot. You can target one additional Humanoid for each spell slot level above 2.',
    });
    expect(upcastNotes(hold, 2)).toEqual([]);
    expect(upcastNotes(hold, 3)).toEqual([{ text: '+1 alvo' }]);
    expect(upcastNotes(hold, 5)).toEqual([{ text: '+{n} alvos', params: { n: 3 } }]);

    const fog = spell({ name: 'Fog Cloud', description: 'x\n\nUsing a Higher-Level Spell Slot. The fog\'s radius increases by 20 feet for each spell slot level above 1.' });
    expect(upcastNotes(fog, 3)).toEqual([{ text: 'Área +{n} pés', params: { n: 40 } }]);

    const summon = spell({
      name: 'Summon Beast',
      level: 2,
      description: 'x\n\nUsing a Higher-Level Spell Slot. Use the spell slot\'s level for the spell\'s level in the stat block.',
    });
    expect(upcastNotes(summon, 4)).toEqual([{ text: 'Estatísticas da criatura no {n}º círculo', params: { n: 4 } }]);

    const hex = spell({ name: 'Hex', description: 'x' });
    expect(upcastNotes({ ...hex, source: 'XPHB' }, 2)).toEqual([{ text: 'Concentração até 4 horas' }]);
    expect(upcastNotes({ ...hex, source: 'PHB' }, 2)).toEqual([]);
    expect(upcastNotes({ ...hex, source: 'PHB' }, 5)).toEqual([{ text: 'Concentração até 24 horas' }]);

    const sleep = spell({
      name: 'Sleep',
      source: 'PHB',
      description: 'Roll 5d8; the total is how many hit points of creatures this spell can affect.\n\nAt Higher Levels. When you cast this spell using a spell slot of 2nd level or higher, roll an additional 2d8 for each slot level above 1st.',
    });
    expect(upcastNotes(sleep, 3)).toEqual([{ text: 'PV afetados: {f}', params: { f: '9d8' } }]);
  });
});
