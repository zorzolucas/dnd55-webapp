import { describe, expect, it } from 'vitest';
import { xpMultiplier2014 } from './encounter';
import { creatureTypeOf, defaultMaxCr, generateEncounters, type MonsterCandidate } from './encounterGenerator';

// Gerador pseudoaleatório com semente, para os testes serem estáveis.
function seeded(seed = 1) {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
}

const m = (name: string, cr: string, type = 'Humanoide'): MonsterCandidate => ({ id: name, name, cr, type });
const POOL = [
  m('Goblin', '1/4'),
  m('Hobgoblin', '1/2'),
  m('Bugbear', '1'),
  m('Lobo', '1/4', 'Fera Média'),
  m('Ogro', '2', 'Gigante Grande'),
  m('Mantícora', '3', 'Monstruosidade'),
  m('Troll', '5', 'Gigante Grande'),
  m('Dragão Jovem', '10', 'Dragão'),
];

describe('gerador de encontros', () => {
  it('reconhece tipos em português e inglês', () => {
    expect(creatureTypeOf('Humanoide (goblinoide)')).toBe('humanoid');
    expect(creatureTypeOf('Enxame de Feras Miúdas')).toBe('beast');
    expect(creatureTypeOf('Morto-vivo Médio')).toBe('undead');
    expect(creatureTypeOf('dragon')).toBe('dragon');
    expect(creatureTypeOf('other')).toBeNull();
  });

  it('fica dentro do orçamento da dificuldade e do limite de monstros', () => {
    const levels = [3, 3, 3, 3]; // moderada: 900 XP (baixa 600)
    const out = generateEncounters(POOL, { levels, difficulty: 'moderate', shape: 'any', maxMonsters: 8 }, 3, seeded(7));
    expect(out.options).toHaveLength(3);
    for (const o of out.options) {
      expect(o.target).toBe(900);
      expect(o.result.xp).toBeLessThanOrEqual(900);
      expect(o.result.xp).toBeGreaterThan(600);
      expect(o.result.difficulty).toBe('moderate');
      expect(o.monsters.reduce((a, x) => a + x.count, 0)).toBeLessThanOrEqual(8);
      // ND padrão até nível médio + 1: nada de dragão ou troll.
      expect(o.monsters.every((x) => !['Dragão Jovem', 'Troll'].includes(x.monster.name))).toBe(true);
    }
    expect(defaultMaxCr(levels, 'moderate')).toBe(4);
  });

  it('respeita tipo e formato', () => {
    const out = generateEncounters(POOL, { levels: [5, 5, 5], difficulty: 'high', shape: 'solo', maxMonsters: 6, types: ['giant'] }, 3, seeded(3));
    expect(out.options[0].monsters).toEqual([{ monster: POOL[6], count: 1 }]); // Troll: 1800 XP, alta para 3×5 (até 3300)
    expect(out.options.every((o) => o.monsters.every((x) => x.monster.type.startsWith('Gigante')))).toBe(true);
  });

  it('gera nas dificuldades além do DMG', () => {
    const out = generateEncounters(POOL, { levels: [3, 3, 3, 3], difficulty: 'deadly', shape: 'any', maxMonsters: 10 }, 3, seeded(11));
    for (const o of out.options) {
      expect(o.target).toBe(2400);
      expect(o.result.xp).toBeGreaterThan(1600);
      expect(o.result.xp).toBeLessThanOrEqual(2400);
      expect(o.result.difficulty).toBe('deadly');
    }
    const easy = generateEncounters(POOL, { levels: [3, 3, 3, 3], difficulty: 'easy', shape: 'any', maxMonsters: 10 }, 3, seeded(2));
    expect(easy.options[0].result.difficulty).toBe('easy');
    expect(defaultMaxCr([3, 3, 3, 3], 'extreme')).toBe(7);
  });

  it('usa os monstros escolhidos e decide as quantidades', () => {
    const out = generateEncounters(POOL, { levels: [2, 2, 2, 2], difficulty: 'high', shape: 'any', maxMonsters: 10, required: ['Goblin', 'Bugbear'] }, 3, seeded(5));
    const best = out.options[0];
    expect(best.monsters.map((x) => x.monster.name).sort()).toEqual(['Bugbear', 'Goblin']);
    expect(best.result.xp).toBeLessThanOrEqual(800);
    expect(best.result.xp).toBeGreaterThan(600);
  });

  it('respeita o mínimo de monstros', () => {
    // Alta para 3×5 (até 3300 XP): sem mínimo cabe um Troll sozinho; com mínimo 4, não.
    const o = { levels: [5, 5, 5], difficulty: 'high' as const, shape: 'any' as const, maxMonsters: 8, minMonsters: 4 };
    const out = generateEncounters(POOL, o, 3, seeded(3));
    expect(out.message).toBeUndefined();
    for (const g of out.options) {
      const n = g.monsters.reduce((a, x) => a + x.count, 0);
      expect(n).toBeGreaterThanOrEqual(4);
      expect(n).toBeLessThanOrEqual(8);
      expect(g.result.xp).toBeLessThanOrEqual(3300);
    }
    // Formato "chefe sozinho" não combina com mínimo: vira qualquer formato.
    const solo = generateEncounters(POOL, { ...o, shape: 'solo' }, 3, seeded(4));
    expect(solo.options[0].monsters.reduce((a, x) => a + x.count, 0)).toBeGreaterThanOrEqual(4);
    expect(generateEncounters(POOL, { ...o, minMonsters: 9 }).message).toMatch(/mínimo de monstros passa do máximo/);
    // Só Troll (1800 XP) não deixa 4 caberem em 3300 XP.
    const trolls = generateEncounters([POOL[6]], { ...o, types: ['giant'], minCr: '5' }, 3, seeded(1));
    expect(trolls.message).toMatch(/mínimo de monstros/);
  });

  it('completa com outros monstros quando os escolhidos não fecham a dificuldade', () => {
    // 4 goblins (200 XP) não chegam à moderada de 4×3 (acima de 600): entram outros.
    const out = generateEncounters(POOL, { levels: [3, 3, 3, 3], difficulty: 'moderate', shape: 'any', maxMonsters: 4, required: ['Goblin'] }, 3, seeded(9));
    const best = out.options[0];
    expect(best.monsters.some((x) => x.monster.name === 'Goblin')).toBe(true);
    expect(best.monsters.length).toBeGreaterThan(1);
    expect(best.result.difficulty).toBe('moderate');
  });

  it('explica quando não dá', () => {
    expect(generateEncounters(POOL, { levels: [1], difficulty: 'low', shape: 'any', maxMonsters: 4, types: ['undead'] }).message).toMatch(/filtros/);
    expect(generateEncounters(POOL, { levels: [1], difficulty: 'low', shape: 'any', maxMonsters: 4, required: ['Dragão Jovem'] }).message).toMatch(/passam do orçamento/);
  });

  it('2014: XP ajustado pela quantidade de monstros e faixas Fácil a Mortal', () => {
    const levels = [3, 3, 3, 3]; // limiares 2014: fácil 300, média 600, difícil 900, mortal 1.600
    const out = generateEncounters(POOL, { levels, difficulty: 'moderate', shape: 'any', maxMonsters: 8, edition: '2014' }, 3, seeded(3));
    expect(out.options.length).toBeGreaterThan(0);
    for (const o of out.options) {
      expect(o.target).toBe(899);
      expect(o.result.xp).toBeGreaterThanOrEqual(600);
      expect(o.result.xp).toBeLessThanOrEqual(899);
      expect(o.result.difficulty).toBe('moderate');
      const n = o.monsters.reduce((a, x) => a + x.count, 0);
      expect(o.result.xp).toBe(Math.round(o.result.rawXp! * xpMultiplier2014(n, 4)));
    }
  });
});
