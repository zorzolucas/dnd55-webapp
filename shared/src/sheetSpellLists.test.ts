import { describe, expect, it } from 'vitest';
import { countsForClass, newCharacterSheet, sheetSpellLists, spellOnSheetLists, type CatalogClass } from './index';

// Classes mínimas: só o que a conjuração usa.
const full = Array.from({ length: 20 }, (_, i) => {
  const lvl = Math.min(9, Math.ceil((i + 1) / 2));
  return Array.from({ length: 9 }, (_, k) => (k < lvl ? 2 : 0));
});
const third = Array.from({ length: 20 }, (_, i) => Array.from({ length: 9 }, (_, k) => (i >= 2 && k === 0 ? 2 : 0)));
const cls = (c: Partial<CatalogClass>) =>
  ({ legacy: false, superseded: false, subclasses: [], ...c }) as CatalogClass;
const classes = [
  cls({
    name: 'Wizard',
    source: 'XPHB',
    classId: 'wizard',
    spellcasting: { ability: 'int', progression: 'full', slots: full, cantrips: Array(20).fill(3), spells: Array(20).fill(6) },
  }),
  cls({
    name: 'Fighter',
    source: 'XPHB',
    classId: 'fighter',
    subclasses: [
      {
        name: 'Eldritch Knight',
        shortName: 'Eldritch Knight',
        source: 'XPHB',
        legacy: false,
        superseded: false,
        picks: [],
        spellcasting: { ability: 'int', progression: '1/3', slots: third, cantrips: Array(20).fill(2), spells: Array(20).fill(3) },
      },
    ],
  }),
];

describe('sheetSpellLists', () => {
  it('libera a lista da classe até o círculo do nível', () => {
    const sheet = newCharacterSheet('Mago', 'wizard');
    sheet.classes = [{ classId: 'wizard', subclass: '', level: 5 }];
    const lists = sheetSpellLists(sheet, classes);
    expect(lists).toEqual([{ listClass: 'Wizard|XPHB', maxLevel: 3, cantrips: 3, spells: 6 }]);
    expect(spellOnSheetLists({ classes: ['Wizard|XPHB'], level: 3 }, lists)).toBe(true);
    expect(spellOnSheetLists({ classes: ['Wizard|XPHB'], level: 4 }, lists)).toBe(false);
    expect(spellOnSheetLists({ classes: ['Cleric|XPHB'], level: 1 }, lists)).toBe(false);
  });

  it('subclasse conjuradora usa a lista do Mago; sem ela, nada', () => {
    const sheet = newCharacterSheet('Guerreiro', 'fighter');
    sheet.classes = [{ classId: 'fighter', subclass: '', level: 3 }];
    expect(sheetSpellLists(sheet, classes)).toEqual([]);
    sheet.classes = [{ classId: 'fighter', subclass: 'Eldritch Knight', level: 3 }];
    expect(sheetSpellLists(sheet, classes)).toEqual([{ listClass: 'Wizard|XPHB', maxLevel: 1, cantrips: 2, spells: 3 }]);
  });
});

describe('countsForClass', () => {
  it('ignora magias de espécie, talento e subclasse', () => {
    expect(countsForClass({ notes: '' })).toBe(true);
    expect(countsForClass({ notes: 'Concentração · Ritual' })).toBe(true);
    expect(countsForClass({ notes: 'Sempre preparada · Concentração' })).toBe(false);
    expect(countsForClass({ notes: 'Raça: Genasi (Fogo)' })).toBe(false);
    expect(countsForClass({ notes: 'Magic Initiate (Wizard), INT' })).toBe(false);
  });
});
