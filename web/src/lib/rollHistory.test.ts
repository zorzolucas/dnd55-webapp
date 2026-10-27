import { describe, expect, it } from 'vitest';
import { keptDie, rollParts, type RollRecord } from './rollHistory';

const base: RollRecord = { id: 1, at: 0, type: 'attack', source: 'Lia', label: 'Ataque: Espada', total: 0, outcome: 'normal' };

describe('histórico de rolagens', () => {
  it('fica com o d20 certo na vantagem e na desvantagem', () => {
    expect(keptDie({ rolls: [17], mode: 'normal', bonus: 5 })).toBe(17);
    expect(keptDie({ rolls: [4, 17], mode: 'advantage', bonus: 5 })).toBe(17);
    expect(keptDie({ rolls: [4, 17], mode: 'disadvantage', bonus: 5 })).toBe(4);
  });

  it('separa dado, descartado e modificador', () => {
    expect(rollParts({ ...base, total: 22, d20: { rolls: [17], mode: 'normal', bonus: 5 } })).toEqual({
      dice: 'd20',
      rolls: [17],
      dropped: -1,
      modifier: '+ 5',
    });
    expect(rollParts({ ...base, total: 3, d20: { rolls: [4, 17], mode: 'disadvantage', bonus: -1 } })).toEqual({
      dice: '2d20',
      rolls: [4, 17],
      dropped: 1,
      modifier: '- 1',
    });
    expect(rollParts({ ...base, total: 12, d20: { rolls: [12, 12], mode: 'advantage', bonus: 0 } })).toMatchObject({ dropped: 1, modifier: '' });
    expect(rollParts({ ...base, type: 'damage', total: 15, detail: '2d6 (6, 6) + 3' })).toEqual({
      dice: '2d6 (6, 6) + 3',
      rolls: [],
      dropped: -1,
      modifier: '',
    });
  });
});
