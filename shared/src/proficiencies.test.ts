import { describe, expect, it } from 'vitest';
import {
  allocate,
  allocateExpertise,
  CLASS_ORDERS,
  grantSources,
  grantsFrom,
  ORIGIN_LANGUAGES,
  resolveAbilityGrant,
  resolveSpellGrant,
  spellGrantsFrom,
  SUBCLASS_FEATURE_GRANTS,
  subclassGrants,
  TOOL_GROUP_KEYS,
  type CatalogSpell,
  type ProfSource,
} from './index';

const warlock: ProfSource = {
  id: 'class',
  label: 'Classe: Bruxo',
  fixed: [],
  choice: { count: 2, from: ['skill:arcana', 'skill:deception', 'skill:history', 'skill:insight', 'skill:stealth'] },
};
const wayfarer = grantSources('background', 'Antecedente: Wayfarer', { fixed: ['skill:insight', 'skill:stealth', "tool:Thieves' Tools"], choices: [] });
const human: ProfSource = { id: 'species', label: 'Espécie: Human', fixed: [], choice: { count: 1, from: ['skill:insight', 'skill:perception', 'skill:arcana'] } };

describe('distribuição de proficiências', () => {
  it('trava as do antecedente e limita cada área', () => {
    const a = allocate([warlock, ...wayfarer, human], {
      class: ['skill:insight', 'skill:arcana', 'skill:deception', 'skill:history'],
      species: ['skill:arcana', 'skill:perception'],
    });
    expect(a.owner['skill:insight']).toBe('background');
    expect(a.owner["tool:Thieves' Tools"]).toBe('background@tool');
    // Arcanismo ficou com a espécie (vem antes da classe).
    expect(a.sources.find((s) => s.id === 'species')!.chosen).toEqual(['skill:arcana']);
    expect(a.sources.find((s) => s.id === 'class')!.chosen).toEqual(['skill:deception', 'skill:history']);
    expect(a.total).toEqual({ skill: 5, tool: 1, lang: 0 });
    expect(a.missing).toBe(0);
  });

  it('repetida vira escolha livre do mesmo tipo', () => {
    const a = allocate(
      [...wayfarer, ...grantSources('class-tools', 'Classe: Ladino', { fixed: ["tool:Thieves' Tools"], choices: [] })],
      { 'extra:tool': ['skill:arcana', 'tool:Forgery Kit'] },
    );
    const extra = a.sources.find((s) => s.id === 'extra:tool')!;
    expect(extra.chosen).toEqual(['tool:Forgery Kit']);
    expect(a.missing).toBe(0);
  });

  it('idiomas de origem: Comum + 2 padrão', () => {
    const a = allocate(grantSources('languages', 'Origem', ORIGIN_LANGUAGES), { languages: ['lang:Elvish', 'lang:Abyssal', 'lang:Dwarvish'] });
    expect(a.keys).toEqual(['lang:Common', 'lang:Dwarvish', 'lang:Elvish']);
  });

  it('customização completa mantém os totais por tipo', () => {
    const a = allocate([warlock, ...wayfarer], { custom: ['skill:medicine', 'skill:nature', 'skill:athletics', 'skill:survival', 'skill:religion', 'tool:Lute'] }, true);
    expect(a.total).toEqual({ skill: 4, tool: 1, lang: 0 });
    expect(a.keys).toEqual(['skill:medicine', 'skill:nature', 'skill:athletics', 'skill:survival', 'tool:Lute']);
    expect(a.missing).toBe(0);
  });

  it('especialização só em perícias proficientes e sem repetir', () => {
    const e = allocateExpertise(
      [
        { id: 'exp:a', label: 'Ladino: Expertise', count: 2 },
        { id: 'exp:b', label: 'Mago: Scholar', count: 1, from: ['arcana', 'history'] },
      ],
      { 'exp:a': ['arcana', 'medicine', 'stealth'], 'exp:b': ['arcana', 'history'] },
      ['arcana', 'stealth', 'history'],
    );
    expect(e.sources[0].chosen).toEqual(['arcana', 'stealth']);
    expect(e.sources[1].chosen).toEqual(['history']);
    expect(e.missing).toBe(0);
  });
});

describe('dados do 5etools: proficiências, magias e atributos de talentos', () => {
  it('lê ferramentas e escolhas mistas', () => {
    expect(grantsFrom([{ anyArtisansTool: 1 }, { anyMusicalInstrument: 1 }], 'tool')).toEqual({
      fixed: [],
      choices: [{ from: [...TOOL_GROUP_KEYS.artisan, ...TOOL_GROUP_KEYS.music], count: 1 }],
    });
    expect(grantsFrom([{ "thieves' tools": true, anyArtisansTool: 1 }], 'tool').fixed).toEqual(["tool:Thieves' Tools"]);
    const skilled = grantsFrom([{ choose: [{ from: ['anySkill', 'anyTool'], count: 3 }] }]);
    expect(skilled.choices[0].count).toBe(3);
    expect(skilled.choices[0].from).toContain('skill:arcana');
    expect(skilled.choices[0].from).toContain('tool:Lute');
    expect(grantsFrom([{ common: true, elvish: true, anyStandard: 1 }], 'lang').fixed).toEqual(['lang:Common', 'lang:Elvish']);
  });

  it('Magic Initiate: lista, atributo, 2 truques e 1 magia de 1º círculo', () => {
    const opts = spellGrantsFrom(
      ['Cleric', 'Wizard'].map((c) => ({
        name: `${c} Spells`,
        ability: { choose: ['int', 'wis', 'cha'] },
        innate: { _: { daily: { '1': [{ choose: `level=1|class=${c}` }] } } },
        known: { _: [{ choose: `level=0|class=${c}`, count: 2 }] },
      })),
    )!;
    expect(opts.map((o) => o.name)).toEqual(['Cleric Spells', 'Wizard Spells']);
    expect(opts[1].choices).toEqual([
      { levels: [0], classes: ['wizard'], schools: [], count: 2, atLevel: 1, note: '' },
      { levels: [1], classes: ['wizard'], schools: [], count: 1, atLevel: 1, note: '1×/descanso longo' },
    ]);
    const spell = (name: string, level: number, cls: string): CatalogSpell =>
      ({ name, source: 'XPHB', level, classes: [`${cls}|XPHB`], school: 'Evocação' }) as CatalogSpell;
    const book = [spell('Fire Bolt', 0, 'Wizard'), spell('Light', 0, 'Wizard'), spell('Sacred Flame', 0, 'Cleric'), spell('Shield', 1, 'Wizard')];
    const st = { option: 1, ability: 'int' as const, spells: { 0: ['Fire Bolt|XPHB', 'Sacred Flame|XPHB'], 1: ['Shield|XPHB'] } };
    const r = resolveSpellGrant(opts, st, book, 1, 'Magic Initiate (Wizard)');
    // Sacred Flame não é da lista do Mago: falta um truque.
    expect(r.spells.map((x) => x.spell.name)).toEqual(['Fire Bolt', 'Shield']);
    expect(r.spells[1].note).toBe('Magic Initiate (Wizard) · 1×/descanso longo');
    expect(r.missing).toBe(1);
    expect(r.ability).toBe('int');
  });

  it('Ability Score Improvement: +2 em um ou +1 em dois', () => {
    const alts = [
      { fixed: {}, choose: { from: ['str', 'dex', 'con'] as const, count: 1, amount: 2 }, max: 20 },
      { fixed: {}, choose: { from: ['str', 'dex', 'con'] as const, count: 2, amount: 1 }, max: 20 },
    ].map((a) => ({ ...a, choose: { ...a.choose, from: [...a.choose.from] } }));
    expect(resolveAbilityGrant(alts, { alt: 0, abilities: ['dex', 'con'] }).bonus).toEqual({ dex: 2 });
    expect(resolveAbilityGrant(alts, { alt: 1, abilities: ['dex', 'con'] }).bonus).toEqual({ dex: 1, con: 1 });
    expect(resolveAbilityGrant(alts, { alt: 1, abilities: ['dex'] }).missing).toBe(1);
  });
});

describe('características de classe e subclasse que dão treinamento', () => {
  it('Lâmina Maldita: armas marciais, armadura média e escudos (nível 1 na 2014, 3 no modo compatível)', () => {
    const [hex] = subclassGrants('The Hexblade|XGE', 1);
    expect(hex).toMatchObject({ level: 1, weapons: ['Armas marciais'], armor: ['medium', 'shields'] });
    expect(subclassGrants('The Hexblade|XGE', 3)[0].level).toBe(3);
    expect(subclassGrants('Bladesinging|TCE', 3)[0].level).toBe(3);
    expect(subclassGrants(undefined, 3)).toEqual([]);
  });

  it('domínios, colégios e especializações com armas e armaduras', () => {
    const training = (key: string) => {
      const fs = SUBCLASS_FEATURE_GRANTS[key];
      return { weapons: fs.flatMap((f) => f.weapons ?? []), armor: fs.flatMap((f) => f.armor ?? []) };
    };
    expect(training('War Domain|PHB')).toEqual({ weapons: ['Armas marciais'], armor: ['heavy'] });
    expect(training('Life Domain|PHB')).toEqual({ weapons: [], armor: ['heavy'] });
    expect(training('Nature Domain|PHB').armor).toEqual(['heavy']);
    expect(training('College of Valor|XPHB')).toEqual({ weapons: ['Armas marciais'], armor: ['medium', 'shields'] });
    expect(training('College of Swords|XGE')).toEqual({ weapons: ['Cimitarra'], armor: ['medium'] });
    expect(training('Bladesinging|TCE').armor).toEqual(['light']);
    expect(training('Battle Smith|TCE').weapons).toEqual(['Armas marciais']);
    // 2024: Vida e Guerra não dão armadura pesada (vem da Ordem Divina: Protetor).
    expect(SUBCLASS_FEATURE_GRANTS['Life Domain|XPHB']).toBeUndefined();
    expect(CLASS_ORDERS.cleric?.options.find((o) => o.name === 'Protector')?.grant).toMatchObject({ weapons: ['Armas marciais'], armor: ['heavy'] });
    expect(CLASS_ORDERS.druid?.options.find((o) => o.name === 'Warden')?.grant).toMatchObject({ armor: ['medium'] });
  });
});
