import { describe, expect, it } from 'vitest';
import { adjustDamageFormula, import5etools, pre55Adjustment, stripTags } from './import5etools';
import { averageDice, crProficiencyBonus, crXp, deriveMonster, fivetoolsTokenUrl, monsterImage, newMonster, rollDice, rolledDice, speedLabel, splitRollable } from './monster';

// Formato do 5etools (MM 2024), resumido.
const goblin = {
  name: 'Goblin Warrior',
  source: 'XMM',
  page: 142,
  size: ['S'],
  type: { type: 'fey', tags: ['goblinoid'] },
  alignment: ['C', 'N'],
  ac: [15],
  hp: { average: 10, formula: '3d6' },
  speed: { walk: 30 },
  str: 8,
  dex: 15,
  con: 10,
  int: 10,
  wis: 8,
  cha: 8,
  skill: { stealth: '+6', 'sleight of hand': '+4' },
  senses: ['Darkvision 60 ft.'],
  passive: 9,
  languages: ['Common', 'Goblin'],
  cr: '1/4',
  gear: ['scimitar|xphb', { item: 'dagger|xphb', quantity: 2 }],
  action: [
    {
      name: 'Scimitar',
      entries: ['{@atkr m} {@hit 4}, reach 5 ft. {@h}5 ({@damage 1d6 + 2}) Slashing damage.'],
    },
  ],
  bonus: [{ name: 'Nimble Escape', entries: ['The goblin takes the {@action Disengage|XPHB} or {@action Hide|XPHB} action.'] }],
};

const dragon = {
  name: 'Adult Red Dragon',
  source: 'XMM',
  size: ['H'],
  type: { type: 'dragon', tags: ['chromatic'] },
  alignment: ['C', 'E'],
  ac: [{ ac: 19, from: ['natural armor'] }],
  hp: { average: 256, formula: '19d12 + 133' },
  speed: { walk: 40, climb: 40, fly: 80 },
  initiative: { proficiency: 2 },
  str: 27,
  dex: 10,
  con: 25,
  int: 16,
  wis: 13,
  cha: 23,
  save: { dex: '+6', wis: '+7' },
  skill: { perception: '+13' },
  immune: ['fire'],
  conditionImmune: ['frightened'],
  resist: [{ resist: ['bludgeoning', 'piercing'], note: 'from nonmagical attacks', cond: true }],
  cr: { cr: '17', xpLair: 20000 },
  spellcasting: [
    {
      name: 'Spellcasting',
      type: 'spellcasting',
      headerEntries: ['The dragon casts one of the following spells (spell save {@dc 20}):'],
      will: ['{@spell Command|XPHB}'],
      daily: { '1e': ['{@spell Fireball|XPHB}', '{@spell Scrying|XPHB}'] },
      ability: 'cha',
      displayAs: 'action',
    },
  ],
  action: [
    { name: 'Multiattack', entries: ['The dragon makes three Rend attacks.'] },
    { name: 'Fire Breath {@recharge 5}', entries: ['{@actSave dex} {@dc 21}. {@actSaveFail} 59 ({@damage 17d6}) Fire damage.'] },
  ],
  legendaryActionsLair: 4,
  legendary: [{ name: 'Pounce', entries: ['The dragon moves up to half its Speed.'] }],
};

describe('importação do 5etools', () => {
  it('converte um monstro do MM 2024', () => {
    const { monsters, errors } = import5etools({ monster: [goblin] });
    expect(errors).toEqual([]);
    const m = monsters[0];
    expect(m).toMatchObject({
      name: 'Goblin Warrior',
      size: ['S'],
      type: 'Fada (goblinoid)',
      alignment: 'Caótico e Neutro',
      ac: 15,
      hp: { average: 10, formula: '3d6' },
      skills: { stealth: 6, sleightOfHand: 4 },
      senses: 'Visão no Escuro 60 pés',
      passivePerception: 9,
      languages: 'Common, Goblin',
      gear: 'scimitar, dagger (2)',
      cr: '1/4',
      origin: { kind: '5etools', source: 'XMM', page: 142 },
    });
    expect(m.actions[0].text).toBe('Melee Attack Roll: +4, reach 5 ft. Hit: 5 (1d6 + 2) Slashing damage.');
    expect(m.bonusActions[0].text).toBe('The goblin takes the Disengage or Hide action.');
  });

  it('converte defesas, conjuração, iniciativa e ações lendárias', () => {
    const m = import5etools([dragon]).monsters[0];
    expect(m.acNote).toBe('natural armor');
    expect(m.initiativeBonus).toBe(12); // DES +0 + 2 × proficiência (+6 no ND 17)
    expect(m.saves).toEqual({ dex: 6, wis: 7 });
    expect(m.immunities).toBe('Fogo; Amedrontado');
    expect(m.resistances).toBe('Concussão, Perfurante from nonmagical attacks');
    expect(m.crNote).toBe('XP 20.000 no covil');
    expect(m.actions.map((a) => a.name)).toEqual(['Multiattack', 'Spellcasting', 'Fire Breath (Recharge 5–6)']);
    expect(m.actions[1].text).toBe(
      'The dragon casts one of the following spells (spell save DC 20):\nAt Will: Command\n1/Day Each: Fireball, Scrying',
    );
    expect(m.actions[2].text).toBe('Dexterity Saving Throw: DC 21. Failure: 59 (17d6) Fire damage.');
    expect(m.legendaryIntro).toContain('3 (4 no covil)');
    expect(speedLabel(m)).toBe('40 pés, escalada 40 pés, voo 80 pés');
  });

  it('resolve _copy dentro do arquivo e aponta erros sem travar o resto', () => {
    const r = import5etools({
      monster: [goblin, { name: 'Goblin Boss', source: 'X', _copy: { name: 'Goblin Warrior', source: 'XMM' }, cr: '1' }, { name: 'Órfão', _copy: { name: 'Nada', source: 'Y' } }],
    });
    expect(r.monsters.map((m) => [m.name, m.cr, m.ac])).toEqual([
      ['Goblin Warrior', '1/4', 15],
      ['Goblin Boss', '1', 15],
    ]);
    expect(r.errors).toHaveLength(1);
    expect(r.errors[0].name).toBe('Órfão');
    expect(import5etools({ foo: 1 }).errors).toHaveLength(1);
  });

  it('remove tags aninhadas e usa o texto exibido', () => {
    expect(stripTags('{@b {@spell fireball|XPHB|Bola de Fogo}}')).toBe('Bola de Fogo');
    expect(stripTags('{@atk mw} {@hit 5} to hit. {@h}{@damage 2d6}')).toBe('Melee Weapon Attack: +5 to hit. Hit: 2d6');
  });

  it('ajusta monstros pré-5.5 de ND 5 a 16 para personagens 5.5', () => {
    expect(pre55Adjustment('4')).toBeNull();
    expect(pre55Adjustment('1/2')).toBeNull();
    expect(pre55Adjustment('17')).toBeNull();
    expect(adjustDamageFormula('2d6 + 6', pre55Adjustment('5')!)).toBe('2d6 + 7');
    expect(adjustDamageFormula('1d6', pre55Adjustment('10')!)).toBe('1d6 + 1');
    expect(adjustDamageFormula('2d10 + 6', pre55Adjustment('11')!)).toBe('3d10 + 6');

    const dragon = {
      name: 'Young Red Dragon',
      source: 'MM',
      size: ['L'],
      type: 'dragon',
      ac: [18],
      hp: { average: 178, formula: '17d10 + 85' },
      speed: { walk: 40 },
      str: 23, dex: 10, con: 21, int: 14, wis: 11, cha: 19,
      cr: '10',
      action: [
        { name: 'Bite', entries: ['{@atk mw} {@hit 10} to hit. {@h}17 ({@damage 2d10 + 6}) piercing damage plus 3 ({@damage 1d6}) fire damage.'] },
        { name: 'Fire Breath', entries: ['Each creature must make a {@dc 17} Dexterity saving throw, taking 56 ({@damage 16d6}) fire damage.'] },
      ],
    };
    const published = { MM: '2014-09-30', XMM: '2025-02-18' };
    const adjusted = import5etools([dragon], { adjustPre55: true, published });
    expect(adjusted.adjusted).toBe(1);
    const [bite, breath] = adjusted.monsters[0].actions.map((a) => a.text);
    expect(bite).toBe('Melee Weapon Attack: +11 to hit. Hit: 18 (2d10 + 7) piercing damage plus 4 (1d6 + 1) fire damage.');
    expect(breath).toBe('Each creature must make a DC 18 Dexterity saving throw, taking 57 (16d6 + 1) fire damage.');
    expect(adjusted.monsters[0].notes).toMatch(/pré-5\.5/);
    expect(adjusted.monsters[0].hp.average).toBe(178);

    // 5.5 e ajuste desligado: nada muda.
    expect(import5etools([{ ...dragon, source: 'XMM' }], { adjustPre55: true, published }).adjusted).toBe(0);
    expect(import5etools([dragon]).monsters[0].actions[0].text).toContain('+10 to hit');
  });
});

describe('cálculos do monstro', () => {
  it('proficiência e XP pelo ND', () => {
    expect(['0', '1/4', '4', '5', '17', '30'].map(crProficiencyBonus)).toEqual([2, 2, 2, 3, 6, 9]);
    expect(crXp('1/4')).toBe(50);
    expect(crXp('17')).toBe(18000);
  });

  it('deriva salvaguardas, iniciativa e percepção passiva', () => {
    const m = { ...newMonster(), abilities: { str: 10, dex: 14, con: 10, int: 10, wis: 12, cha: 10 }, saves: { dex: 4 }, skills: { perception: 3 } };
    const d = deriveMonster(m);
    expect(d.saves.dex).toEqual({ bonus: 4, proficient: true });
    expect(d.saves.wis).toEqual({ bonus: 1, proficient: false });
    expect(d.initiative).toBe(2);
    expect(d.initiativeScore).toBe(12);
    expect(d.passivePerception).toBe(13);
  });

  it('rola e calcula a média de fórmulas de dados', () => {
    const max = () => 0.999;
    expect(rollDice('2d6 + 3', max)).toEqual({ total: 15, detail: '2d6 (6, 6) + 3' });
    expect(rollDice('d20 - 1', () => 0)).toEqual({ total: 0, detail: '1d20 (1) - 1' });
    expect(rollDice('fireball')).toBeNull();
    expect(rolledDice(rollDice('2d6 + 1d4 - 1', max)!)).toEqual([
      { sides: 6, value: 6 },
      { sides: 6, value: 6 },
      { sides: 4, value: 4 },
    ]);
    expect(averageDice('19d12 + 133')).toBe(256);
    expect(averageDice('3d6')).toBe(10);
  });

  it('marca ataques e dados roláveis no texto', () => {
    expect(splitRollable('Melee Attack Roll: +4, reach 5 ft. Hit: 5 (1d6 + 2) Slashing damage plus 3 (1d6) Fire.')).toEqual([
      { text: 'Melee Attack Roll: ' },
      { attack: 4, text: '+4' },
      { text: ', reach 5 ft. Hit: 5 (' },
      { dice: '1d6 + 2', text: '1d6 + 2' },
      { text: ') Slashing damage plus 3 (' },
      { dice: '1d6', text: '1d6' },
      { text: ') Fire.' },
    ]);
    expect(splitRollable('+7 para acertar, 2d8+12d6').filter((p) => !('text' in p && Object.keys(p).length === 1))).toEqual([
      { attack: 7, text: '+7' },
      { dice: '2d8', text: '2d8' },
      { dice: '12d6', text: '12d6' },
    ]);
  });
});

describe('imagens do 5etools', () => {
  const IMG = 'https://cdn.jsdelivr.net/gh/5etools-mirror-3/5etools-img@main/bestiary/tokens';

  it('monta o endereço do token como o 5etools (ASCII, sem aspas)', () => {
    expect(fivetoolsTokenUrl('Goblin Warrior', 'XMM')).toBe(`${IMG}/XMM/Goblin%20Warrior.webp`);
    expect(fivetoolsTokenUrl('Môrgæn', 'AI')).toBe(`${IMG}/AI/Morgaen.webp`);
    expect(fivetoolsTokenUrl('Rosavalda "Rose" Durst', 'CoS')).toBe(`${IMG}/CoS/Rosavalda%20Rose%20Durst.webp`);
  });

  it('a importação grava o token quando o 5etools tem um', () => {
    const [withToken, without] = import5etools({ monster: [{ ...goblin, hasToken: true }, { ...goblin, name: 'Outro' }] }).monsters;
    expect(withToken.image).toBe(`${IMG}/XMM/Goblin%20Warrior.webp`);
    expect(without.image).toBe('');
  });

  it('monstros importados antes do campo usam o token pelo nome; criados no app, nenhum', () => {
    const old = { ...newMonster(), name: 'Goblin Boss', origin: { kind: '5etools' as const, source: 'XMM' } };
    expect(monsterImage(old)).toBe(`${IMG}/XMM/Goblin%20Boss.webp`);
    expect(monsterImage({ ...old, image: '' })).toBe('');
    expect(monsterImage(newMonster())).toBe('');
  });
});
