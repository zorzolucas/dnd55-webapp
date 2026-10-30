import { describe, expect, it } from 'vitest';
import {
  applyCatalogChoices,
  buildCharacterCatalog,
  buildItemCatalog,
  buildSpellCatalog,
  catalogSpellcasting,
  contentVisible,
  meetsRequirements,
  multiclassSlots,
  newCharacterSheet,
  resolveCopies,
  resolveWeaponChoices,
  weaponChoiceFilter,
  type CharacterCatalogFiles,
  type RequirementContext,
} from './index';

// Amostras mínimas no formato do 5etools (textos inventados para o teste).
const books = {
  book: [
    { id: 'PHB', name: "Player's Handbook (2014)", published: '2014-08-19' },
    { id: 'XPHB', name: "Player's Handbook (2024)", published: '2024-09-17' },
    { id: 'TCE', name: "Tasha's Cauldron of Everything", published: '2020-11-17' },
  ],
};

const fighterFile = {
  class: [
    {
      name: 'Fighter',
      source: 'XPHB',
      edition: 'one',
      hd: { number: 1, faces: 10 },
      proficiency: ['str', 'con'],
      primaryAbility: [{ str: true }, { dex: true }],
      startingProficiencies: {
        skills: [{ choose: { from: ['athletics', 'animal handling', 'perception'], count: 2 } }],
        weapons: ['simple', 'martial'],
        armor: ['light', 'medium', 'heavy', 'shield'],
      },
      itemMasteriesProgression: { '1': 3, '4': 4 },
      featProgression: [{ name: 'Fighting Style', category: ['FS'], progression: { '1': 1 } }],
      startingEquipment: {
        defaultData: [
          { A: [{ item: 'chain mail|xphb' }, { item: 'greatsword|xphb' }, { value: 400 }], B: [{ value: 15500 }] },
          { A: [{ equipmentType: 'weaponMartial', quantity: 2 }], B: [{ equipmentType: 'weaponSimpleMelee' }] },
        ],
      },
      classFeatures: [
        'Second Wind|Fighter|XPHB|1',
        { classFeature: 'Fighter Subclass|Fighter|XPHB|3', gainSubclassFeature: true },
        'Ability Score Improvement|Fighter|XPHB|4',
      ],
      subclassTitle: 'Fighter Subclass',
    },
  ],
  subclass: [
    {
      name: 'Rune Knight',
      shortName: 'Rune Knight',
      source: 'TCE',
      className: 'Fighter',
      classSource: 'PHB',
      subclassFeatures: ['Rune Knight|Fighter||Rune Knight|TCE|3'],
    },
    {
      name: 'Rune Knight',
      shortName: 'Rune Knight',
      source: 'TCE',
      className: 'Fighter',
      classSource: 'XPHB',
      _copy: { name: 'Rune Knight', source: 'TCE', shortName: 'Rune Knight', className: 'Fighter', classSource: 'PHB' },
    },
  ],
  classFeature: [
    { name: 'Second Wind', source: 'XPHB', className: 'Fighter', classSource: 'XPHB', level: 1, entries: ['Heal a bit.'] },
    { name: 'Fighter Subclass', source: 'XPHB', className: 'Fighter', classSource: 'XPHB', level: 3, entries: ['Pick one.'] },
    { name: 'Ability Score Improvement', source: 'XPHB', className: 'Fighter', classSource: 'XPHB', level: 4, entries: ['Take a feat.'] },
  ],
  subclassFeature: [
    {
      name: 'Rune Knight',
      source: 'TCE',
      className: 'Fighter',
      classSource: 'PHB',
      subclassShortName: 'Rune Knight',
      subclassSource: 'TCE',
      level: 3,
      entries: ['Runes!', { type: 'refSubclassFeature', subclassFeature: 'Rune Carver|Fighter||Rune Knight|TCE|3' }],
    },
    {
      name: 'Rune Carver',
      source: 'TCE',
      className: 'Fighter',
      classSource: 'PHB',
      subclassShortName: 'Rune Knight',
      subclassSource: 'TCE',
      level: 3,
      entries: ['Carve {@b two} runes.'],
    },
  ],
};

const files: CharacterCatalogFiles = {
  classFiles: [fighterFile],
  races: {
    race: [
      { name: 'Elf', source: 'PHB', reprintedAs: ['Elf|XPHB'], size: ['M'], speed: 30, ability: [{ dex: 2 }], entries: [] },
      {
        name: 'Elf',
        source: 'XPHB',
        edition: 'one',
        size: ['M'],
        speed: 30,
        darkvision: 60,
        skillProficiencies: [{ choose: { from: ['insight', 'perception'] } }],
        entries: [{ type: 'entries', name: 'Keen Senses', entries: ['You notice things.'] }],
      },
    ],
    subrace: [{ name: 'Drow', source: 'PHB', raceName: 'Elf', raceSource: 'PHB', ability: [{ cha: 1 }], darkvision: 120 }],
  },
  backgrounds: {
    background: [
      {
        name: 'Sage',
        source: 'XPHB',
        edition: 'one',
        ability: [{ choose: { weighted: { from: ['con', 'int', 'wis'], weights: [2, 1] } } }],
        feats: [{ 'magic initiate; wizard|xphb': true }],
        skillProficiencies: [{ arcana: true, history: true }],
        toolProficiencies: [{ "calligrapher's supplies": true }],
        startingEquipment: [{ A: [{ item: 'quarterstaff|xphb' }, { value: 800 }], B: [{ value: 5000 }] }],
      },
    ],
  },
  feats: {
    feat: [
      { name: 'Magic Initiate', source: 'XPHB', category: 'O', repeatable: true, entries: ['Learn spells.'] },
      { name: 'Defense', source: 'XPHB', category: 'FS', entries: ['+1 AC in armor.'] },
      { name: 'Great Weapon Master', source: 'XPHB', category: 'G', prerequisite: [{ level: 4, ability: [{ str: 13 }] }], entries: ['Hit hard.'] },
    ],
  },
  optionalFeatures: {
    optionalfeature: [
      { name: 'Pact of the Blade', source: 'XPHB', featureType: ['EI'], entries: ['Blade.'] },
      {
        name: 'Agonizing Blast',
        source: 'XPHB',
        featureType: ['EI'],
        prerequisite: [
          {
            spell: [{ choose: 'level=0|class=Warlock', entry: 'a Warlock Cantrip That Deals Damage', entrySummary: 'Warlock Cantrip That Deals Damage' }],
            level: { level: 2, class: { name: 'Warlock', source: 'XPHB' } },
          },
        ],
        entries: ['Boom.'],
      },
      {
        name: 'Thirsting Blade',
        source: 'XPHB',
        featureType: ['EI'],
        prerequisite: [{ level: { level: 5, class: { name: 'Warlock', source: 'XPHB' } }, optionalfeature: ['pact of the blade|xphb'] }],
        entries: ['Two attacks.'],
      },
      { name: 'Armor of Shadows', source: 'XPHB', featureType: ['EI'], additionalSpells: [{ innate: { _: ['mage armor|xphb'] } }], entries: ['Mage Armor.'] },
      {
        name: 'Pact of the Tome',
        source: 'XPHB',
        featureType: ['EI'],
        additionalSpells: [
          {
            ability: 'cha',
            known: { _: [{ choose: 'level=0', count: 3 }] },
            prepared: { _: [{ choose: 'level=1|components & miscellaneous=ritual', count: 2 }] },
          },
        ],
        entries: ['Book.'],
      },
      {
        name: 'Fist of Four Thunders',
        source: 'PHB',
        featureType: ['ED'],
        additionalSpells: [{ innate: { _: { resource: { '2': ['thunderwave'] } } }, resourceName: 'Ki', ability: 'wis' }],
        entries: ['Thunderwave.'],
      },
    ],
  },
  items: { item: [] },
  itemsBase: {
    baseitem: [
      { name: 'Chain Mail', source: 'XPHB', type: 'HA|XPHB', weight: 55, value: 7500, ac: 16, armor: true },
      {
        name: 'Greatsword',
        source: 'XPHB',
        type: 'M|XPHB',
        weight: 6,
        value: 5000,
        weaponCategory: 'martial',
        property: ['H|XPHB', '2H|XPHB'],
        mastery: ['Graze|XPHB'],
        dmg1: '2d6',
        dmgType: 'S',
        weapon: true,
      },
      { name: 'Quarterstaff', source: 'XPHB', type: 'M|XPHB', weight: 4, value: 20, weaponCategory: 'simple', dmg1: '1d6', dmgType: 'B', weapon: true },
      { name: 'Shortbow', source: 'XPHB', type: 'R|XPHB', weight: 2, value: 2500, weaponCategory: 'simple', property: ['A|XPHB', '2H|XPHB'], dmg1: '1d6', dmgType: 'P', weapon: true },
    ],
  },
  books,
  adventures: { adventure: [] },
};

describe('catálogo de criação do 5etools', () => {
  const { catalog, details } = buildCharacterCatalog(files);
  const fighter = catalog.classes[0];

  it('resolve _copy com _mod', () => {
    const out = resolveCopies([
      { name: 'A', source: 'X', entries: ['um'] },
      { name: 'B', source: 'Y', _copy: { name: 'A', source: 'X', _mod: { entries: { mode: 'appendArr', items: 'dois' } } } },
    ]);
    expect(out[1]).toMatchObject({ name: 'B', source: 'Y', entries: ['um', 'dois'] });
    expect(out[1]._copy).toBeUndefined();
  });

  it('monta a classe com perícias, armaduras, maestria, escolhas e equipamento', () => {
    expect(fighter).toMatchObject({ classId: 'fighter', hitDie: 10, saves: ['str', 'con'], legacy: false, subclassLevel: 3 });
    expect(fighter.skillChoices).toEqual({ from: ['athletics', 'animalHandling', 'perception'], count: 2 });
    expect(fighter.armor).toEqual({ light: true, medium: true, heavy: true, shields: true });
    expect(fighter.masteries?.slice(0, 5)).toEqual([3, 3, 3, 4, 4]);
    expect(fighter.picks.map((p) => [p.name, p.counts[3]])).toEqual([
      ['Fighting Style', 1],
      ['Aumento de Atributo ou talento', 1],
    ]);
    const [a, b] = fighter.equipment[0];
    expect(a.items.map((i) => i.name)).toEqual(['Chain Mail', 'Greatsword']);
    expect(a.gp).toBe(4);
    expect(a.items[0].armor).toEqual({ kind: 'heavy', ac: 16 });
    expect(a.items[1].weapon).toMatchObject({ damage: '2d6', damageType: 'Cortante', mastery: 'Graze' });
    expect(b.gp).toBe(155);
  });

  it('arma à escolha: filtra pela categoria, troca pela escolhida e entra equipada com ataque', () => {
    const [a, b] = fighter.equipment[1];
    expect(a.items).toEqual([{ name: 'Arma marcial à escolha', quantity: 2, choice: 'weaponMartial' }]);
    expect(b.items[0].choice).toBe('weaponSimpleMelee');
    const weapons = buildItemCatalog(files);
    const fits = (choice: string) => weapons.filter((w) => w.weapon && weaponChoiceFilter(choice)!(w.weapon)).map((w) => w.name);
    expect(fits('weaponMartial')).toEqual(['Greatsword']);
    expect(fits('weaponSimpleMelee')).toEqual(['Quarterstaff']);
    expect(fits('weaponSimpleRanged')).toEqual(['Shortbow']);
    expect(fits('weaponSimple')).toEqual(['Quarterstaff', 'Shortbow']);
    expect(weaponChoiceFilter('toolArtisan')).toBeUndefined();

    // Uma escolha por unidade; arma fora da categoria (ou sem escolha) deixa o rótulo.
    const picks: Record<string, string> = { '0:0': 'Greatsword', '0:1': 'Quarterstaff' };
    const items = resolveWeaponChoices(a.items, (i, u) => picks[`${i}:${u}`], weapons);
    expect(items.map((i) => [i.name, i.quantity])).toEqual([
      ['Greatsword', 1],
      ['Arma marcial à escolha', 1],
    ]);
    expect(items[0].weapon).toMatchObject({ damage: '2d6', category: 'martial' });

    const sheet = newCharacterSheet('Bruna', 'fighter');
    sheet.abilities = { str: 16, dex: 12, con: 14, int: 10, wis: 10, cha: 8 };
    const out = applyCatalogChoices(sheet, {
      cls: fighter,
      level: 1,
      feats: [],
      optional: [],
      spells: [],
      alwaysPrepared: [],
      equipment: resolveWeaponChoices(a.items, () => 'Greatsword', weapons),
      gp: 0,
      masteries: [],
    });
    expect(out.inventory.map((i) => [i.name, i.quantity, i.equipped])).toEqual([['Greatsword', 2, true]]);
    expect(out.attacks).toMatchObject([{ name: 'Greatsword', damage: '2d6', proficient: true }]);
  });

  it('liga subclasses pré-5.5 à classe 5.5 como adaptadas, com referências viradas características', () => {
    expect(fighter.subclasses).toHaveLength(1);
    expect(fighter.subclasses[0]).toMatchObject({ name: 'Rune Knight', source: 'TCE', legacy: true, adapted: true });
    const d = details.get('Fighter|XPHB')!;
    expect(d.features.map((f) => f.name)).toEqual(['Second Wind', 'Ability Score Improvement']);
    expect(d.subclasses['Rune Knight|TCE'].features).toEqual([
      { name: 'Rune Knight', level: 3, text: 'Runes!' },
      { name: 'Rune Carver', level: 3, text: 'Carve two runes.' },
    ]);
  });

  it('espécies: subraça mesclada, bônus antigo só informativo e filtro pré-5.5', () => {
    const drow = catalog.species.find((s) => s.name === 'Elf (Drow)')!;
    // Na 2014 os bônus da raça e da sub-raça somam.
    expect(drow).toMatchObject({ legacy: true, darkvision: 120, abilityText: 'DES +2, CAR +1' });
    expect(drow.abilities).toEqual([{ fixed: { dex: 2, cha: 1 }, choices: [] }]);
    const old = catalog.species.find((s) => s.name === 'Elf' && s.source === 'PHB')!;
    const novo = catalog.species.find((s) => s.name === 'Elf' && s.source === 'XPHB')!;
    // Espécie com versão 5.5 nunca aparece na versão antiga, nem em compatibilidade.
    expect(contentVisible(old, 'compat')).toBe(false);
    expect(contentVisible(old, '55')).toBe(false);
    expect(contentVisible(novo, '55')).toBe(true);
    expect(contentVisible(drow, 'compat')).toBe(false);
    // Subclasse pré-5.5 só no modo de compatibilidade.
    expect(contentVisible(fighter.subclasses[0], '55')).toBe(false);
    expect(contentVisible(fighter.subclasses[0], 'compat')).toBe(true);
    // Mesa 2014: só o material pré-5.5, inclusive o que ganhou versão 5.5.
    expect(contentVisible(old, '2014')).toBe(true);
    expect(contentVisible(drow, '2014')).toBe(true);
    expect(contentVisible(novo, '2014')).toBe(false);
    expect(contentVisible({ ...old, supersededLegacy: true }, '2014')).toBe(false);
    expect(novo.traits).toEqual([{ name: 'Keen Senses', text: 'You notice things.' }]);
  });

  it('2014: subclasse do PHB reimpressa no PHB 2024 continua na mesa 2014', () => {
    const phbFighter = {
      class: [{ ...fighterFile.class[0], source: 'PHB', edition: 'classic', classFeatures: [], reprintedAs: ['Fighter|XPHB'] }],
      subclass: [
        // uid de subclasse: nome curto|classe|livro da classe|livro.
        { name: 'Champion', shortName: 'Champion', source: 'PHB', className: 'Fighter', classSource: 'PHB', reprintedAs: ['Champion|Fighter|XPHB|XPHB'] },
      ],
    };
    const c = buildCharacterCatalog({ ...files, classFiles: [phbFighter] }).catalog.classes.find((x) => x.source === 'PHB')!;
    const champion = c.subclasses.find((s) => s.name === 'Champion')!;
    expect(champion).toMatchObject({ legacy: true, superseded: true, supersededLegacy: false });
    expect(contentVisible(champion, '2014')).toBe(true);
    expect(contentVisible(champion, 'compat')).toBe(false);
  });

  it('homebrew: Caravaneer no Artífice 2014 e, adaptado, no modo compatível do 2024', () => {
    const artificer = (source: string, edition: string) => ({
      ...fighterFile.class[0],
      name: 'Artificer',
      source,
      edition,
      classFeatures: [{ classFeature: `Artificer Specialist|Artificer|${source}|3`, gainSubclassFeature: true }],
    });
    const { catalog: cat, details: det } = buildCharacterCatalog({
      ...files,
      classFiles: [{ class: [artificer('TCE', 'classic'), artificer('EFA', 'one')] }],
    });
    const caravaneer = (source: string) =>
      cat.classes.find((c) => c.source === source)!.subclasses.find((s) => s.name === 'Caravaneer')!;
    expect(contentVisible(caravaneer('TCE'), '2014')).toBe(true);
    expect(caravaneer('EFA')).toMatchObject({ legacy: true, adapted: true });
    expect(contentVisible(caravaneer('EFA'), '55')).toBe(false);
    expect(contentVisible(caravaneer('EFA'), 'compat')).toBe(true);
    expect(cat.books.PoTavern).toBe("Po's Tavern Homebrew");
    const sub = det.get('Artificer|TCE')!.subclasses['Caravaneer|PoTavern'];
    expect(sub.features.map((f) => [f.level, f.name])).toEqual([
      [3, 'Tool Proficiency'],
      [3, 'Caravaneer Spells'],
      [3, 'Arcane Caravan'],
      [3, 'Sentient Host'],
      [5, 'Zone of Hospitality'],
      [9, 'Improved Arcane Caravan'],
      [15, 'Superior Arcane Caravan'],
    ]);
    expect(sub.features[2].text).toContain('2d4 + 2');
    expect(sub.spells.map((s) => s.level)).toEqual([3, 5, 9, 13, 17]);
    expect(sub.spells[0].spells).toEqual(['Fire Bolt', 'Fog Cloud', 'Healing Word']);
  });

  it('antecedente 2024 com atributos, talento e perícias', () => {
    expect(catalog.backgrounds[0]).toMatchObject({
      abilities: ['con', 'int', 'wis'],
      feat: 'Magic Initiate (Wizard)',
      featRef: { name: 'magic initiate', source: 'XPHB' },
      skills: ['arcana', 'history'],
      tools: "Calligrapher's Supplies",
    });
    expect(catalog.feats.find((f) => f.name === 'Great Weapon Master')!.prerequisite).toBe('Nível 4+, FOR 13+');
    expect(catalog.books.TCE).toBe("Tasha's Cauldron of Everything");
  });

  it('pré-requisitos em texto legível e conferíveis', () => {
    const opt = (n: string) => catalog.optionalFeatures.find((o) => o.name === n)!;
    expect(opt('Agonizing Blast').prerequisite).toBe('Warlock Cantrip That Deals Damage, Warlock 2+');
    expect(opt('Thirsting Blade').prerequisite).toBe('Warlock 5+, Pact Of The Blade');
    const ctx: RequirementContext = {
      level: 5,
      classLevels: { warlock: 3, fighter: 2 },
      subclasses: [],
      species: 'human',
      feats: [],
      features: [],
      optionalFeatures: ['pact of the blade'],
      spells: [],
      cantripClasses: ['warlock'],
      spellcaster: true,
      armor: [],
    };
    // Nível 5 de personagem, mas só 3 de Bruxo: Thirsting Blade (Bruxo 5) fica de fora.
    expect(meetsRequirements(opt('Thirsting Blade').requires, ctx)).toBe(false);
    expect(meetsRequirements(opt('Thirsting Blade').requires, { ...ctx, classLevels: { warlock: 5 } })).toBe(true);
    expect(meetsRequirements(opt('Thirsting Blade').requires, { ...ctx, classLevels: { warlock: 5 }, optionalFeatures: [] })).toBe(false);
    expect(meetsRequirements(opt('Agonizing Blast').requires, ctx)).toBe(true);
    expect(meetsRequirements(opt('Agonizing Blast').requires, { ...ctx, cantripClasses: [] })).toBe(false);
    const gwm = catalog.feats.find((f) => f.name === 'Great Weapon Master')!;
    expect(meetsRequirements(gwm.requires, { ...ctx, level: 3 })).toBe(false);
    expect(meetsRequirements(gwm.requires, { ...ctx, abilities: { str: 12, dex: 10, con: 10, int: 10, wis: 10, cha: 10 } })).toBe(false);
    expect(meetsRequirements(gwm.requires, ctx)).toBe(true);
  });

  it('magias de invocações, pactos e disciplinas', () => {
    const opt = (n: string) => catalog.optionalFeatures.find((o) => o.name === n)!;
    expect(opt('Armor of Shadows').spells?.[0].fixed).toEqual([{ name: 'mage armor', atLevel: 1, note: '' }]);
    expect(opt('Pact of the Tome').spells?.[0]).toMatchObject({
      ability: 'cha',
      choices: [{ count: 3, levels: [0] }, { count: 2, levels: [1], ritual: true }],
    });
    expect(opt('Fist of Four Thunders').spells?.[0].fixed).toEqual([{ name: 'thunderwave', atLevel: 1, note: '2 Ki' }]);
    expect(opt('Thirsting Blade').spells).toBeUndefined();
  });

  it('espaços de magia de multiclasse', () => {
    const caster = (progression: string) => ({ ...fighter, spellcasting: { progression } });
    // Mago 3 + Paladino 3 (meio, arredonda para cima) = conjurador 5.
    expect(multiclassSlots([{ cls: caster('full'), level: 3 }, { cls: caster('1/2'), level: 3 }]).slice(0, 4)).toEqual([4, 3, 2, 0]);
    // Guerreiro 4 (Cavaleiro Arcano, 1/3) + Bruxo 2 (pacto fica de fora) = conjurador 1.
    expect(multiclassSlots([{ cls: fighter, subclass: { ...fighter.subclasses[0], spellcasting: { progression: '1/3' } }, level: 4 }, { cls: caster('pact'), level: 2 }])[0]).toBe(2);
  });

  it('aplica as escolhas na ficha: características, talentos, equipamento, ataques e CA', () => {
    const sheet = newCharacterSheet('Bruna', 'fighter');
    sheet.abilities = { str: 16, dex: 12, con: 14, int: 10, wis: 10, cha: 8 };
    sheet.armorTraining = fighter.armor;
    const out = applyCatalogChoices(sheet, {
      cls: fighter,
      detail: details.get('Fighter|XPHB'),
      subclass: fighter.subclasses[0],
      level: 3,
      species: catalog.species.find((s) => s.name === 'Elf' && s.source === 'XPHB'),
      background: catalog.backgrounds[0],
      originFeat: catalog.feats[0],
      originFeatName: 'Magic Initiate (Wizard)',
      feats: [{ pick: 'Fighting Style', feat: catalog.feats.find((f) => f.name === 'Defense')! }],
      optional: [],
      spells: [],
      alwaysPrepared: [],
      equipment: fighter.equipment[0][0].items,
      gp: 4,
      masteries: ['Greatsword'],
    });
    expect(out.features.map((f) => `${f.name} (${f.source})`)).toEqual([
      'Keen Senses (Espécie: Elf)',
      'Magic Initiate (Wizard) (Talento de origem)',
      'Second Wind (Guerreiro 1)',
      'Rune Knight (Rune Knight 3)',
      'Rune Carver (Rune Knight 3)',
      'Defense (Fighting Style)',
    ]);
    expect(out.originFeat).toBe('Magic Initiate (Wizard)');
    expect(out.armorClass).toBe(17); // Cota de Malha 16 + estilo Defesa
    expect(out.currency.gp).toBe(4);
    expect(out.weaponMasteries).toEqual(['Greatsword']);
    expect(out.attacks).toMatchObject([{ name: 'Greatsword', ability: 'str', damage: '2d6', damageType: 'Cortante', mastery: 'Graze' }]);
    expect(out.inventory.map((i) => [i.name, i.equipped])).toEqual([
      ['Chain Mail', true],
      ['Greatsword', true],
    ]);
  });
});

describe('magias do 5etools', () => {
  const spells = buildSpellCatalog({
    spellFiles: [
      {
        spell: [
          {
            name: 'Fireball',
            source: 'XPHB',
            level: 3,
            school: 'V',
            time: [{ number: 1, unit: 'action' }],
            range: { type: 'point', distance: { type: 'feet', amount: 150 } },
            components: { v: true, s: true, m: 'a ball of guano' },
            duration: [{ type: 'instant' }],
            entries: ['Boom for {@damage 8d6}.'],
          },
          {
            name: 'Hex',
            source: 'XPHB',
            level: 1,
            school: 'E',
            time: [{ number: 1, unit: 'bonus' }],
            range: { type: 'point', distance: { type: 'feet', amount: 90 } },
            components: { v: true },
            duration: [{ type: 'timed', duration: { type: 'hour', amount: 1 }, concentration: true }],
            entries: ['Curse.'],
          },
        ],
      },
    ],
    sources: { XPHB: { Fireball: { class: [{ name: 'Wizard', source: 'XPHB' }] }, Hex: { class: [{ name: 'Warlock', source: 'XPHB' }] } } },
    books,
    adventures: {},
  });

  it('converte tempo, alcance, componentes, duração e listas de classe', () => {
    expect(spells[0]).toMatchObject({ name: 'Hex', castingTime: '1 ação bônus', duration: 'Concentração, até 1 hora', concentration: true, classes: ['Warlock|XPHB'] });
    expect(spells[1]).toMatchObject({
      name: 'Fireball',
      school: 'Evocação',
      castingTime: '1 ação',
      range: '150 pés',
      components: 'V, S, M (a ball of guano)',
      duration: 'Instantânea',
      text: 'Boom for 8d6.',
    });
  });

  it('regras 2014: bônus de raça, raça que exige sub-raça, Humano Variante e Aumento de Atributo', () => {
    const { catalog } = buildCharacterCatalog({
      ...files,
      races: {
        race: [
          { name: 'Elf', source: 'PHB', size: ['M'], speed: 30, ability: [{ dex: 2 }], entries: [] },
          { name: 'Human', source: 'PHB', size: ['M'], speed: 30, entries: [] },
          { name: 'Goliath', source: 'MPMM', size: ['M'], speed: 30, lineage: 'VRGR', entries: [] },
        ],
        subrace: [
          { name: 'High', source: 'PHB', raceName: 'Elf', raceSource: 'PHB', ability: [{ int: 1 }] },
          { source: 'PHB', raceName: 'Human', raceSource: 'PHB', ability: [{ str: 1, dex: 1, con: 1, int: 1, wis: 1, cha: 1 }] },
          {
            name: 'Variant',
            source: 'PHB',
            raceName: 'Human',
            raceSource: 'PHB',
            ability: [{ choose: { from: ['str', 'dex', 'con', 'int', 'wis', 'cha'], count: 2 } }],
            feats: [{ any: 1 }],
          },
        ],
      },
    });
    const sp = (name: string) => catalog.species.find((s) => s.name === name)!;
    expect(sp('Elf').requiresSubrace).toBe(true);
    expect(sp('Elf (High)')).toMatchObject({ abilities: [{ fixed: { dex: 2, int: 1 }, choices: [] }] });
    expect(sp('Elf (High)').requiresSubrace).toBeUndefined();
    expect(sp('Human').abilities[0].fixed).toEqual({ str: 1, dex: 1, con: 1, int: 1, wis: 1, cha: 1 });
    expect(sp('Human').requiresSubrace).toBeUndefined();
    // Variante: substitui o +1 em tudo por +1 em dois e ganha um talento qualquer.
    expect(sp('Human (Variant)').abilities).toEqual([{ fixed: {}, choices: [{ from: expect.any(Array), amount: 1 }, { from: expect.any(Array), amount: 1 }] }]);
    expect(sp('Human (Variant)').featChoice).toEqual({ categories: [], count: 1 });
    expect(sp('Goliath').abilities.map((o) => o.choices.map((c) => c.amount))).toEqual([[2, 1], [1, 1, 1]]);

    const asi = catalog.feats.find((f) => f.name === 'Ability Score Improvement' && f.legacy)!;
    expect(asi).toMatchObject({ source: 'PHB', category: '', repeatable: true });
    expect(asi.abilities.map((a) => a.choose)).toEqual([
      { from: expect.any(Array), count: 1, amount: 2 },
      { from: expect.any(Array), count: 2, amount: 1 },
    ]);
  });

  it('2014: sub-raça que a reimpressão absorveu continua (Aasimar Caído VGM, Goblin de Dankwood)', () => {
    const { catalog } = buildCharacterCatalog({
      ...files,
      races: {
        race: [
          { name: 'Aasimar', source: 'VGM', reprintedAs: ['Aasimar|MPMM', 'Aasimar|XPHB'], size: ['M'], speed: 30, ability: [{ cha: 2 }], entries: [] },
          { name: 'Aasimar', source: 'MPMM', reprintedAs: ['Aasimar|XPHB'], size: ['M'], speed: 30, lineage: 'VRGR', entries: [] },
          { name: 'Aasimar', source: 'XPHB', edition: 'one', size: ['M'], speed: 30, entries: [] },
          { name: 'Elf', source: 'PHB', reprintedAs: ['Elf|XPHB'], size: ['M'], speed: 30, ability: [{ dex: 2 }], entries: [] },
          { name: 'Goblin', source: 'VGM', reprintedAs: ['Goblin|MPMM'], size: ['S'], speed: 30, ability: [{ dex: 2, con: 1 }], entries: [] },
          {
            name: 'Goblin (Dankwood)',
            source: 'AWM',
            _copy: { name: 'Goblin', source: 'VGM', _preserve: { reprintedAs: true } },
            ability: [{ dex: 2, wis: 1 }],
          },
        ],
        subrace: [
          {
            name: 'Fallen',
            source: 'VGM',
            raceName: 'Aasimar',
            raceSource: 'VGM',
            reprintedAs: ['Aasimar|MPMM', 'Aasimar|XPHB'],
            ability: [{ str: 1 }],
            entries: [{ type: 'entries', name: 'Necrotic Shroud', entries: ['Wings!'] }],
          },
          { name: 'Eladrin', source: 'MTF', raceName: 'Elf', raceSource: 'PHB', reprintedAs: ['Eladrin|MPMM'], ability: [{ int: 1 }] },
        ],
      },
    });
    const sp = (name: string, source: string) => catalog.species.find((s) => s.name === name && s.source === source)!;
    const fallen = sp('Aasimar (Fallen)', 'VGM');
    expect(fallen).toMatchObject({ abilityText: 'CAR +2, FOR +1' });
    expect(fallen.traits.map((t) => t.name)).toContain('Necrotic Shroud');
    expect(contentVisible(fallen, '2014')).toBe(true);
    // Na 5.5 o Aasimar XPHB já traz a Revelação Celestial.
    expect(contentVisible(fallen, 'compat')).toBe(false);
    expect(contentVisible(sp('Aasimar', 'VGM'), '2014')).toBe(false);
    expect(contentVisible(sp('Aasimar', 'MPMM'), '2014')).toBe(true);
    // Sub-raça com espécie própria na reimpressão some.
    expect(contentVisible(sp('Elf (Eladrin)', 'MTF'), '2014')).toBe(false);
    const dankwood = sp('Goblin (Dankwood)', 'AWM');
    expect(contentVisible(dankwood, '2014')).toBe(true);
    expect(contentVisible(dankwood, 'compat')).toBe(true);
    expect(contentVisible(sp('Goblin', 'VGM'), '2014')).toBe(false);
  });

  it('2014: conjurador que prepara nível ÷ n + modificador', () => {
    const { catalog } = buildCharacterCatalog(files);
    const paladin = {
      ...catalog.classes[0],
      spellcasting: { ability: 'cha' as const, progression: '1/2', preparedDivisor: 2, slots: Array(20).fill([2, 0, 0, 0, 0, 0, 0, 0, 0]) },
    };
    expect(catalogSpellcasting(paladin, undefined, 5, { cha: 16 })?.spells).toBe(5);
    expect(catalogSpellcasting(paladin, undefined, 2, { cha: 8 })?.spells).toBe(1);
  });

  it('espaços de magia por nível, inclusive de subclasse conjuradora e pacto', () => {
    const { catalog } = buildCharacterCatalog(files);
    expect(catalogSpellcasting(catalog.classes[0], undefined, 3)).toBeUndefined();
    const warlock = {
      ...catalog.classes[0],
      spellcasting: { ability: 'cha' as const, progression: 'pact', cantrips: [2], spells: [2], pact: [{ slots: 1, level: 1 }] },
    };
    expect(catalogSpellcasting(warlock, undefined, 1)).toMatchObject({ cantrips: 2, spells: 2, maxLevel: 1, listClass: 'Fighter|XPHB' });
    const ek = { ...catalog.classes[0].subclasses[0], spellcasting: { ability: 'int' as const, progression: '1/3', slots: Array(20).fill([2, 0, 0, 0, 0, 0, 0, 0, 0]) } };
    expect(catalogSpellcasting(catalog.classes[0], ek, 3)).toMatchObject({ ability: 'int', maxLevel: 1, listClass: 'Wizard|XPHB' });
  });
});
