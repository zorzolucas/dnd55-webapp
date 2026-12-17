import { describe, expect, it } from 'vitest';
import { MAP_KINDS, generateMap, newMapDoc, playerView, type Cell, type GeneratedMap } from './mapGenerator';

const walkable = (c: Cell) => c !== '#' && c !== 't' && c !== 'r';

// Quantas células andáveis dá para alcançar a partir da primeira (portas secretas contam).
function reachable(map: GeneratedMap): { reached: number; total: number } {
  const total = map.cells.flat().filter(walkable).length;
  const start = map.cells.flatMap((row, y) => row.map((c, x) => [x, y, c] as const)).find(([, , c]) => walkable(c));
  if (!start) return { reached: 0, total };
  const seen = new Set([`${start[0]},${start[1]}`]);
  const stack: [number, number][] = [[start[0], start[1]]];
  while (stack.length) {
    const [x, y] = stack.pop()!;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx;
      const ny = y + dy;
      const c = map.cells[ny]?.[nx];
      if (c && walkable(c) && !seen.has(`${nx},${ny}`)) {
        seen.add(`${nx},${ny}`);
        stack.push([nx, ny]);
      }
    }
  }
  return { reached: seen.size, total };
}

describe('gerador de mapas', () => {
  it('a mesma semente gera o mesmo mapa; outra semente, outro', () => {
    const a = generateMap(newMapDoc('abc'));
    expect(generateMap(newMapDoc('abc'))).toEqual(a);
    expect(generateMap(newMapDoc('xyz'))).not.toEqual(a);
  });

  it('masmorra: as salas pedidas, numeradas, todas ligadas, com portas', () => {
    for (const seed of ['a', 'b', 'c', 'd', 'e', 'f']) {
      const map = generateMap(newMapDoc(seed, { kind: 'dungeon', size: 'medium', rooms: 8 }));
      expect(map.areas.length).toBeGreaterThanOrEqual(6);
      expect(map.areas.map((a) => a.n)).toEqual(map.areas.map((_, i) => i + 1));
      const { reached, total } = reachable(map);
      expect(reached).toBe(total);
      expect(map.cells.flat().some((c) => c === 'd' || c === 's')).toBe(true);
    }
  });

  it('caverna e ermos: uma região só e áreas no chão', () => {
    for (const kind of MAP_KINDS) {
      for (const seed of ['1', '2', '3']) {
        const map = generateMap(newMapDoc(seed, { kind, rooms: 5 }));
        if (kind !== 'wilderness') {
          const { reached, total } = reachable(map);
          expect(reached).toBe(total);
        }
        for (const a of map.areas) expect(walkable(map.cells[a.y][a.x])).toBe(true);
      }
    }
  });

  it('visão dos jogadores esconde portas secretas e armadilhas', () => {
    const map = generateMap(newMapDoc('segredos', { secrets: true, rooms: 12, size: 'large' }));
    expect(map.cells.flat()).toContain('x');
    const pv = playerView(map).cells.flat();
    expect(pv).not.toContain('x');
    expect(pv).not.toContain('s');
    const plain = generateMap(newMapDoc('segredos', { secrets: false, rooms: 12, size: 'large' })).cells.flat();
    expect(plain).not.toContain('x');
    expect(plain).not.toContain('s');
  });
});
