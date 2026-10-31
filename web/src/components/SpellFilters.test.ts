import { describe, expect, it } from 'vitest';
import type { CatalogSpell, Spell } from '@dnd55/shared';
import { matchSpell, NO_SPELL_FILTER, spellKinds } from './SpellFilters';

const book = (p: Partial<CatalogSpell>): CatalogSpell =>
  ({ name: 'X', source: 'XPHB', level: 1, school: 'Evocação', classes: [], text: '', ...p }) as CatalogSpell;

describe('filtros de magias', () => {
  it('tipo de rolagem', () => {
    expect(spellKinds({ attack: 'ranged', damage: '1d10' })).toEqual(['attack', 'damage']);
    expect(spellKinds({ save: 'dex' })).toEqual(['save']);
    expect(spellKinds({ heal: '2d8' })).toEqual(['heal']);
    expect(spellKinds({})).toEqual(['utility']);
  });

  it('escola, círculo e tipo', () => {
    const fireBolt = book({ name: 'Fire Bolt', level: 0, attack: 'ranged', damage: '1d10' });
    const cure = book({ name: 'Cure Wounds', school: 'Abjuração', text: 'regains a number of Hit Points equal to 2d8 plus your spellcasting ability modifier' });
    expect(matchSpell(NO_SPELL_FILTER, fireBolt)).toBe(true);
    expect(matchSpell({ ...NO_SPELL_FILTER, school: 'Evocação' }, cure)).toBe(false);
    expect(matchSpell({ ...NO_SPELL_FILTER, level: '0' }, fireBolt)).toBe(true);
    expect(matchSpell({ ...NO_SPELL_FILTER, level: '1' }, fireBolt)).toBe(false);
    expect(matchSpell({ ...NO_SPELL_FILTER, kind: 'attack' }, fireBolt)).toBe(true);
    expect(matchSpell({ ...NO_SPELL_FILTER, kind: 'heal' }, cure)).toBe(true);
    // Magia da ficha (lida pelo texto).
    const sheet: Spell = { id: '1', name: 'Shield', level: 1, prepared: true, notes: '', school: 'Abjuração' };
    expect(matchSpell({ school: 'Abjuração', level: '1', kind: 'utility' }, sheet)).toBe(true);
  });
});
