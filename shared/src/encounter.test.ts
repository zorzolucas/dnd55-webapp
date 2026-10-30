import { describe, expect, it } from 'vitest';
import { newCharacterSheet, type CharacterSheet } from './character';
import {
  addCombatants,
  applyEncounterAction,
  applyHpChange,
  encounterDifficulty,
  xpMultiplier2014,
  healthOf,
  newEncounterState,
  numberedNames,
  type Combatant,
  type SheetAccess,
} from './encounter';

const monster = (id: string, initiative: number | null, hp = 10, initiativeBonus = 0): Combatant => ({
  id,
  kind: 'monster',
  refId: 'm',
  name: id,
  initiative,
  initiativeBonus,
  ac: 12,
  hp: { current: hp, max: 10, temp: 0 },
  conditions: [],
  hidden: false,
  cr: '1',
  image: '',
  notes: '',
});

const noSheets: SheetAccess = { get: () => undefined, set: () => {} };
const seq = (...values: number[]) => () => (values.shift()! - 1) / 20; // d20 com resultados fixos

describe('PV', () => {
  it('dano consome temporários primeiro e cura não passa do máximo', () => {
    expect(applyHpChange({ current: 10, max: 12, temp: 5 }, 'damage', 7)).toEqual({ current: 8, max: 12, temp: 0 });
    expect(applyHpChange({ current: 2, max: 12, temp: 0 }, 'damage', 9)).toEqual({ current: 0, max: 12, temp: 0 });
    expect(applyHpChange({ current: 10, max: 12, temp: 0 }, 'heal', 9).current).toBe(12);
    expect(applyHpChange({ current: 5, max: 12, temp: 4 }, 'temp', 3).temp).toBe(4);
  });

  it('estado que os jogadores veem', () => {
    expect(healthOf({ current: 10, max: 10 })).toBe('unhurt');
    expect(healthOf({ current: 6, max: 10 })).toBe('hurt');
    expect(healthOf({ current: 5, max: 10 })).toBe('bloodied');
    expect(healthOf({ current: 0, max: 10 })).toBe('down');
  });
});

describe('ordem e turnos', () => {
  it('rola iniciativa, ordena com desempate pelo bônus e avança rodadas pulando monstros caídos', () => {
    let s = addCombatants(newEncounterState(), [monster('a', null, 10, 1), monster('b', null, 10, 5), monster('c', null, 0)]);
    s = applyEncounterAction(s, { type: 'rollInitiative', scope: 'all', ids: [] }, noSheets, seq(10, 6, 3));
    // a: 11, b: 11 (bônus maior vem antes), c: 3
    expect(s.combatants.map((c) => [c.id, c.initiative])).toEqual([['b', 11], ['a', 11], ['c', 3]]);

    s = applyEncounterAction(s, { type: 'start' }, noSheets);
    expect([s.round, s.turnId]).toEqual([1, 'b']);
    s = applyEncounterAction(s, { type: 'next' }, noSheets);
    expect(s.turnId).toBe('a');
    s = applyEncounterAction(s, { type: 'next' }, noSheets); // c está a 0 PV
    expect([s.round, s.turnId]).toEqual([2, 'b']);
    s = applyEncounterAction(s, { type: 'prev' }, noSheets);
    expect([s.round, s.turnId]).toEqual([1, 'a']);
    expect(s.log.at(-1)?.text).toBe('Rodada 2.');
  });

  it('remover quem está na vez passa a vez para o próximo', () => {
    let s = addCombatants(newEncounterState(), [monster('a', 20), monster('b', 15), monster('c', 10)]);
    s = applyEncounterAction(s, { type: 'start' }, noSheets);
    s = applyEncounterAction(s, { type: 'next' }, noSheets);
    s = applyEncounterAction(s, { type: 'remove', id: 'b' }, noSheets);
    expect(s.turnId).toBe('c');
    expect(s.combatants).toHaveLength(2);
  });

  it('mudar a iniciativa reordena e mover desempata', () => {
    let s = addCombatants(newEncounterState(), [monster('a', 12), monster('b', 12)]);
    s = applyEncounterAction(s, { type: 'move', id: 'b', dir: -1 }, noSheets);
    expect(s.combatants.map((c) => c.id)).toEqual(['b', 'a']);
    s = applyEncounterAction(s, { type: 'update', id: 'a', initiative: 18 }, noSheets);
    expect(s.combatants.map((c) => c.id)).toEqual(['a', 'b']);
  });
});

describe('personagens', () => {
  it('dano no combate vai para a ficha e deixa inconsciente a 0 PV', () => {
    const sheets = new Map<string, CharacterSheet>([['ch', { ...newCharacterSheet('Lia'), hp: { max: 10, current: 4, temp: 2 } }]]);
    const access: SheetAccess = { get: (id) => sheets.get(id), set: (id, s) => void sheets.set(id, s) };
    const pc: Combatant = { ...monster('pc', 15), kind: 'character', refId: 'ch', name: 'Lia' };
    let s = addCombatants(newEncounterState(), [pc]);
    s = applyEncounterAction(s, { type: 'hp', id: 'pc', mode: 'damage', amount: 9 }, access);
    expect(sheets.get('ch')!.hp).toEqual({ max: 10, current: 0, temp: 0 });
    expect(sheets.get('ch')!.conditions).toEqual(['unconscious']);
    expect(s.log.at(-1)?.text).toBe('Lia sofreu 9 de dano e caiu!');
    s = applyEncounterAction(s, { type: 'hp', id: 'pc', mode: 'heal', amount: 3 }, access);
    expect(sheets.get('ch')!.hp.current).toBe(3);
    expect(sheets.get('ch')!.conditions).toEqual([]);
    s = applyEncounterAction(s, { type: 'condition', id: 'pc', condition: 'prone', on: true }, access);
    expect(sheets.get('ch')!.conditions).toEqual(['prone']);
  });
});

describe('nomes e dificuldade', () => {
  it('numera monstros repetidos', () => {
    expect(numberedNames([], 'Goblin', 1)).toEqual(['Goblin']);
    expect(numberedNames([], 'Goblin', 2)).toEqual(['Goblin 1', 'Goblin 2']);
    expect(numberedNames(['Goblin 1', 'Goblin 2', 'Orc'], 'Goblin', 1)).toEqual(['Goblin 3']);
    expect(numberedNames(['Goblin'], 'Goblin', 2)).toEqual(['Goblin 2', 'Goblin 3']);
  });

  it('orçamento de XP de 2024', () => {
    // 4 personagens de nível 3: baixa 600, moderada 900, alta 1600.
    const d = encounterDifficulty([3, 3, 3, 3], [450, 450]);
    expect(d.budget).toEqual({ easy: 300, low: 600, moderate: 900, high: 1600, deadly: 2400, extreme: 3200 });
    expect(d.difficulty).toBe('moderate');
    expect(encounterDifficulty([3, 3, 3, 3], [1800]).difficulty).toBe('deadly');
    expect(encounterDifficulty([3, 3, 3, 3], [250]).difficulty).toBe('easy');
    expect(encounterDifficulty([3, 3, 3, 3], [100]).difficulty).toBe('trivial');
    expect(encounterDifficulty([3, 3, 3, 3], [2900]).difficulty).toBe('extreme');
    expect(encounterDifficulty([3, 3, 3, 3], [5000]).difficulty).toBe('extreme');
  });

  it('dificuldade do DMG 2014: limiares e multiplicador por quantidade', () => {
    // 4 personagens de nível 3: fácil 300, média 600, difícil 900, mortal 1.600.
    const two = encounterDifficulty([3, 3, 3, 3], [200, 200], '2014');
    expect(two).toMatchObject({ rawXp: 400, multiplier: 1.5, xp: 600, difficulty: 'moderate' });
    expect(two.thresholds).toMatchObject({ easy: 300, moderate: 600, high: 900, deadly: 1600 });
    expect(encounterDifficulty([3, 3, 3, 3], [450], '2014').difficulty).toBe('easy');
    expect(encounterDifficulty([3, 3, 3, 3], [250], '2014').difficulty).toBe('trivial');
    expect(encounterDifficulty([3, 3, 3, 3], [50, 50, 50, 50, 50, 50, 50, 50], '2014')).toMatchObject({ xp: 1000, difficulty: 'high' });
    // Grupo pequeno sobe um degrau; grande desce.
    expect(xpMultiplier2014(1, 2)).toBe(1.5);
    expect(xpMultiplier2014(1, 6)).toBe(0.5);
    expect(xpMultiplier2014(15, 4)).toBe(4);
  });
});
