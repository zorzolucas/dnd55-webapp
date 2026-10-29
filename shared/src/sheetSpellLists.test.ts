import { describe, expect, it } from 'vitest';
import {
  buildCharacterCatalog,
  countsForClass,
  newCharacterSheet,
  sheetSpellLists,
  spellAccess,
  spellOnSheetLists,
  type CatalogClass,
  type CharacterCatalogFiles,
} from './index';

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
const spell = (name: string, level: number, classes: string[], school = 'Evocação', source = 'XPHB') => ({
  name,
  level,
  classes,
  school,
  source,
});

describe('sheetSpellLists', () => {
  it('libera a lista da classe até o círculo do nível', () => {
    const sheet = newCharacterSheet('Mago', 'wizard');
    sheet.classes = [{ classId: 'wizard', subclass: '', level: 5 }];
    const lists = sheetSpellLists(sheet, classes);
    expect(lists).toEqual([{ listClass: 'Wizard|XPHB', maxLevel: 3, cantrips: 3, spells: 6 }]);
    expect(spellOnSheetLists(spell('a', 3, ['Wizard|XPHB']), lists)).toBe(true);
    expect(spellOnSheetLists(spell('b', 4, ['Wizard|XPHB']), lists)).toBe(false);
    expect(spellOnSheetLists(spell('c', 1, ['Cleric|XPHB']), lists)).toBe(false);
  });

  it('subclasse conjuradora usa a lista do Mago; sem ela, nada', () => {
    const sheet = newCharacterSheet('Guerreiro', 'fighter');
    sheet.classes = [{ classId: 'fighter', subclass: '', level: 3 }];
    expect(sheetSpellLists(sheet, classes)).toEqual([]);
    sheet.classes = [{ classId: 'fighter', subclass: 'Eldritch Knight', level: 3 }];
    expect(sheetSpellLists(sheet, classes)).toEqual([{ listClass: 'Wizard|XPHB', maxLevel: 1, cantrips: 2, spells: 3 }]);
  });
});

// additionalSpells no formato do 5etools, lidos pelo catálogo.
const sub = (name: string, className: string, extra: object) => ({
  name,
  shortName: name,
  source: 'PHB',
  className,
  classSource: 'PHB',
  subclassFeatures: [],
  ...extra,
});
const caster = (name: string, progression: string) => ({
  name,
  source: 'PHB',
  hd: { number: 1, faces: 8 },
  proficiency: ['int', 'wis'],
  spellcastingAbility: 'int',
  casterProgression: progression,
  cantripProgression: Array(20).fill(3),
  spellsKnownProgression: Array(20).fill(8),
  classTableGroups: [{ rowsSpellProgression: progression === 'full' ? full : third }],
  classFeatures: [],
});
const books = { book: [{ id: 'PHB', name: "Player's Handbook", published: '2014-08-19' }] };
const files: CharacterCatalogFiles = {
  classFiles: [
    {
      class: [{ ...caster('Fighter', ''), casterProgression: undefined, spellcastingAbility: undefined }],
      subclass: [
        sub('Eldritch Knight', 'Fighter', {
          spellcastingAbility: 'int',
          casterProgression: '1/3',
          cantripProgression: Array(20).fill(2),
          spellsKnownProgression: Array(20).fill(3),
          subclassTableGroups: [{ rowsSpellProgression: third }],
          additionalSpells: [{ expanded: { '3': [{ all: 'level=0|class=Wizard' }, { all: 'level=1|class=Wizard' }] } }],
        }),
      ],
    },
    {
      class: [caster('Warlock', 'full')],
      subclass: [
        sub('The Fiend', 'Warlock', { additionalSpells: [{ expanded: { s1: ['burning hands', 'command'], s3: ['fireball'] } }] }),
        sub('The Genie', 'Warlock', {
          additionalSpells: [
            { name: 'Dao', expanded: { s1: ['sanctuary'] } },
            { name: 'Efreeti', expanded: { s1: ['burning hands'] } },
          ],
        }),
      ],
    },
    {
      class: [
        {
          ...caster('Bard', 'full'),
          additionalSpells: [{ name: 'Magical Secrets', known: { '10': [{ choose: 'level=0;1;2;3;4;5' }, { choose: 'level=0;1;2;3;4;5' }] } }],
        },
      ],
      subclass: [],
    },
    {
      class: [caster('Sorcerer', 'full')],
      subclass: [
        sub('Divine Soul', 'Sorcerer', {
          additionalSpells: ['Good', 'Evil'].map((name, i) => ({
            name,
            known: { '1': [i ? 'inflict wounds' : 'cure wounds'] },
            expanded: { '1': [{ all: 'level=0|class=Cleric' }, { all: 'level=1|class=Cleric' }] },
          })),
        }),
      ],
    },
  ],
  races: {},
  backgrounds: {},
  feats: {},
  optionalFeatures: {},
  items: {},
  itemsBase: {},
  books,
  adventures: { adventure: [] },
};

describe('acesso a magias por classe e subclasse', () => {
  const { catalog, details } = buildCharacterCatalog(files);
  const lists = (classId: string, subclass: string, level: number, spellOption?: string) => {
    const sheet = newCharacterSheet('x', classId as never, '2014');
    sheet.classes = [{ classId: classId as never, subclass, level, ...(spellOption ? { spellOption } : {}) }];
    return sheetSpellLists(sheet, catalog.classes);
  };

  it('Cavaleiro Arcano 2014: abjuração e evocação, mais uma de qualquer escola no 3, 8, 14 e 20', () => {
    const ek = lists('fighter', 'Eldritch Knight', 8);
    expect(ek).toEqual([
      { listClass: 'Wizard|PHB', maxLevel: 1, cantrips: 2, spells: 3, schools: ['Abjuração', 'Evocação'], freeSchool: 2 },
    ]);
    const shield = spell('Shield', 1, ['Wizard|PHB'], 'Abjuração', 'PHB');
    const sleep = spell('Sleep', 1, ['Wizard|PHB'], 'Encantamento', 'PHB');
    const grease = spell('Grease', 1, ['Wizard|PHB'], 'Conjuração', 'PHB');
    const blade = spell('Blade Ward', 0, ['Wizard|PHB'], 'Abjuração', 'PHB');
    const light = spell('Light', 0, ['Wizard|PHB'], 'Evocação', 'PHB');
    expect(spellAccess(ek, [])(shield)).toBe('list');
    expect(spellAccess(ek, [])(sleep)).toBe('pick');
    // Truques são de qualquer escola.
    expect(spellAccess(ek, [])(spell('Minor Illusion', 0, ['Wizard|PHB'], 'Ilusão', 'PHB'))).toBe('list');
    expect(spellAccess(ek, [blade, light, sleep])(grease)).toBe('pick');
    expect(spellAccess(ek, [sleep, grease])(spell('Charm Person', 1, ['Wizard|PHB'], 'Encantamento', 'PHB'))).toBe('full');
    expect(lists('fighter', 'Eldritch Knight', 3)[0].freeSchool).toBe(1);
  });

  it('Bruxo 2014: lista expandida do patrono por círculo; Gênio pela opção escolhida', () => {
    const fiend = lists('warlock', 'The Fiend', 5);
    const fireball = spell('Fireball', 3, ['Sorcerer|PHB', 'Wizard|PHB'], 'Evocação', 'PHB');
    expect(spellOnSheetLists(fireball, fiend)).toBe(true);
    expect(spellOnSheetLists(fireball, lists('warlock', 'The Fiend', 4))).toBe(false); // ainda sem o 3º círculo
    expect(spellOnSheetLists(fireball, lists('warlock', '', 5))).toBe(false);
    const sanctuary = spell('Sanctuary', 1, ['Cleric|PHB'], 'Abjuração', 'PHB');
    const hands = spell('Burning Hands', 1, ['Sorcerer|PHB', 'Wizard|PHB'], 'Evocação', 'PHB');
    expect(spellOnSheetLists(sanctuary, lists('warlock', 'The Genie', 1, 'Dao'))).toBe(true);
    expect(spellOnSheetLists(hands, lists('warlock', 'The Genie', 1, 'Dao'))).toBe(false);
    expect(spellOnSheetLists(hands, lists('warlock', 'The Genie', 1, 'Efreeti'))).toBe(true);
    expect(details.get('Warlock|PHB')!.subclasses['The Genie|PHB'].spellOptions?.map((o) => o.name)).toEqual(['Dao', 'Efreeti']);
  });

  it('Alma Divina: lista do Clérigo e magia da Afinidade escolhida', () => {
    const cure = spell('Cure Wounds', 1, ['Cleric|PHB'], 'Abjuração', 'PHB');
    expect(spellOnSheetLists(cure, lists('sorcerer', 'Divine Soul', 1))).toBe(true);
    expect(spellOnSheetLists(cure, lists('sorcerer', '', 1))).toBe(false);
    // Sem Afinidade escolhida, a lista repetida nas opções entra uma vez.
    expect(lists('sorcerer', 'Divine Soul', 1)[0].extras).toHaveLength(2);
    const d = details.get('Sorcerer|PHB')!.subclasses['Divine Soul|PHB'];
    expect(d.spellOptions).toEqual([
      { name: 'Good', spells: [{ level: 1, spells: ['Cure Wounds'] }] },
      { name: 'Evil', spells: [{ level: 1, spells: ['Inflict Wounds'] }] },
    ]);
  });

  it('Segredos Mágicos 2014: duas magias de qualquer lista no nível 10', () => {
    const fireball = spell('Fireball', 3, ['Sorcerer|PHB', 'Wizard|PHB'], 'Evocação', 'PHB');
    const bolt = spell('Lightning Bolt', 3, ['Sorcerer|PHB', 'Wizard|PHB'], 'Evocação', 'PHB');
    const shield = spell('Shield', 1, ['Sorcerer|PHB', 'Wizard|PHB'], 'Abjuração', 'PHB');
    expect(spellAccess(lists('bard', '', 9), [])(fireball)).toBeUndefined();
    const bard = lists('bard', '', 10);
    expect(spellAccess(bard, [])(fireball)).toBe('pick');
    expect(bard[0].extras?.map((e) => e.count)).toEqual([1, 1]);
    expect(spellAccess(bard, [fireball])(bolt)).toBe('pick');
    expect(spellAccess(bard, [fireball, bolt])(shield)).toBe('full');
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
