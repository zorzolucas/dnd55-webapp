import { describe, expect, it } from 'vitest';
import { import5etools } from './import5etools';
import { buildMonsterCatalog, editionVisible, groupCatalogMonsters, monsterKey } from './monsterCatalog';

const base = { size: ['M'], ac: [12], hp: { average: 10, formula: '3d8' }, str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 };
const files = [
  {
    monster: [
      { ...base, name: 'Goblin', source: 'MM', cr: '1/4', type: { type: 'humanoid', tags: ['goblinoid'] }, environment: ['forest', 'planar, acheron'], reprintedAs: ['Goblin Warrior|XMM'] },
      { ...base, name: 'Gnoll Fang', source: 'MPMM', cr: '4', type: 'fiend' },
      { ...base, name: 'Ogre Bolt', source: 'MPMM', _copy: { name: 'Goblin', source: 'MM' }, cr: '7' },
    ],
  },
  {
    monster: [
      { ...base, name: 'Goblin Warrior', source: 'XMM', cr: '1/4', type: 'fey', legendary: [{ name: 'X', entries: ['y'] }] },
      { ...base, name: 'Shadow Spirit', source: 'XPHB', type: 'undead', summonedBySpell: 'Summon Undead|XPHB' },
    ],
  },
];
const published = { MM: '2014-09-30', VGM: '2016-11-15', MPMM: '2022-01-18', XMM: '2025-02-18', XPHB: '2024-09-17' };

describe('catálogo de monstros', () => {
  const { index, raw } = buildMonsterCatalog({ bestiaryFiles: files, published, books: { MM: 'Monster Manual (2014)' } });
  const by = (name: string) => index.monsters.find((m) => m.name === name)!;

  it('classifica 5.5, compatível e substituído', () => {
    expect(by('Goblin Warrior').edition).toBe('55');
    expect(by('Gnoll Fang').edition).toBe('compat');
    expect(by('Goblin')).toMatchObject({ edition: 'legacy', reprintedAs: 'Goblin Warrior|XMM', type: 'humanoid', tags: 'goblinoid', environments: ['forest', 'planar'] });
    expect(by('Shadow Spirit')).toMatchObject({ summon: true, cr: '—' });
    expect(by('Goblin Warrior').legendary).toBe(true);
    const visible = (f: Parameters<typeof editionVisible>[1]) => index.monsters.filter((m) => editionVisible(m, f)).map((m) => m.name);
    expect(visible('55compat')).not.toContain('Goblin');
    expect(visible('others')).toEqual(['Goblin']);
    expect(visible('55')).toEqual(['Goblin Warrior', 'Shadow Spirit']);
  });

  it('mesa 2014: só livros 2014, sem o que ganhou versão 2014 mais nova', () => {
    const old = { ...base, name: 'Gnoll Old', source: 'VGM', cr: '4', type: 'fiend', reprintedAs: ['Gnoll Fang|MPMM'] };
    const { index } = buildMonsterCatalog({ bestiaryFiles: [...files, { monster: [old] }], published, books: {} });
    const visible = index.monsters.filter((m) => editionVisible(m, '2014')).map((m) => m.name);
    expect(index.monsters.find((m) => m.name === 'Gnoll Old')).toMatchObject({ edition: 'legacy', supersededLegacy: true });
    expect(by('Goblin').supersededLegacy).toBeUndefined();
    expect(visible).toEqual(['Gnoll Fang', 'Goblin', 'Ogre Bolt']);
  });

  it('mesa 2014 não ajusta monstros pré-5.5 e marca a edição', () => {
    const r = import5etools([raw.get('Ogre Bolt|MPMM')], { edition: '2014', adjustPre55: true, published });
    expect(r.adjusted).toBe(0);
    expect(r.monsters[0].edition).toBe('2014');
  });

  it('resolve _copy e entrega o JSON para a conversão', () => {
    const ogre = raw.get('Ogre Bolt|MPMM');
    expect(ogre._copy).toBeUndefined();
    expect(by('Ogre Bolt')).toMatchObject({ type: 'humanoid', cr: '7', edition: 'compat' });
    const r = import5etools([raw.get(monsterKey(by('Ogre Bolt')))], { adjustPre55: true, published });
    expect(r.monsters[0].name).toBe('Ogre Bolt');
    expect(r.adjusted).toBe(1);
  });

  it('agrupa em seções por tipo, ND e livro', () => {
    expect(groupCatalogMonsters(index.monsters, 'type').map((g) => g.title)).toEqual(['Corruptores', 'Fadas', 'Humanoides', 'Mortos-vivos']);
    expect(groupCatalogMonsters(index.monsters, 'cr').map((g) => [g.title, g.items.length])).toEqual([
      ['ND 0', 1],
      ['ND 1/8 a 1', 2],
      ['ND 2 a 4', 1],
      ['ND 5 a 10', 1],
    ]);
    expect(groupCatalogMonsters(index.monsters, 'source', index.books)[0].title).toBe('Monster Manual (2014) (MM)');
  });
});

describe('tipo base do bestiário', () => {
  it('reconhece o tipo em português, inglês, plural e enxame', async () => {
    const { monsterTypeKey } = await import('./monsterCatalog');
    expect(
      ['Fada (goblinoid)', 'Enxame de Feras de tamanho Miúdo', 'Morto-vivo (wizard)', 'dragon', 'humanoide', 'Corruptor (demon)', 'Sei lá'].map(
        monsterTypeKey,
      ),
    ).toEqual(['fey', 'beast', 'undead', 'dragon', 'humanoid', 'fiend', 'other']);
  });
});
