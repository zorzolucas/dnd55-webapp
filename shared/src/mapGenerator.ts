import { z } from 'zod';

// Gerador de mapas em grade (1 quadrado = 1,5 m / 5 pés), sem IA. A mesma semente e as
// mesmas opções geram sempre o mesmo mapa, então o documento salvo guarda só os parâmetros
// e as notas das áreas, não a grade.

export const MAP_KINDS = ['dungeon', 'cave', 'wilderness'] as const;
export type MapKind = (typeof MAP_KINDS)[number];

export const MAP_SIZES = { small: [30, 20], medium: [40, 28], large: [56, 40] } as const;
export type MapSize = keyof typeof MAP_SIZES;

export const mapDocSchema = z.object({
  schemaVersion: z.literal(1),
  kind: z.enum(MAP_KINDS).default('dungeon'),
  seed: z.string().min(1).max(40),
  size: z.enum(['small', 'medium', 'large']).default('medium'),
  rooms: z.number().int().min(3).max(20).default(8), // masmorra: salas; caverna/ermos: áreas numeradas
  density: z.number().int().min(1).max(3).default(2), // caverna: quanto fecha; ermos: árvores e pedras
  secrets: z.boolean().default(true), // portas secretas e armadilhas (só na versão do mestre)
  notes: z.record(z.string(), z.string().max(2000)).default({}), // número da área → nota do mestre
});
export type MapDoc = z.infer<typeof mapDocSchema>;
export type MapDocInput = z.input<typeof mapDocSchema>;

export const newMapDoc = (seed: string, patch: Partial<MapDocInput> = {}): MapDoc =>
  mapDocSchema.parse({ schemaVersion: 1, seed, ...patch });

// Células: parede, chão, porta, porta secreta, armadilha, água, árvore, pedra.
export type Cell = '#' | '.' | 'd' | 's' | 'x' | 'w' | 't' | 'r';

export interface MapArea {
  n: number; // número na legenda
  x: number; // centro, em células
  y: number;
  rect?: { x: number; y: number; w: number; h: number }; // salas da masmorra
}

export interface GeneratedMap {
  width: number;
  height: number;
  cells: Cell[][]; // [y][x]
  areas: MapArea[];
}

// ---- Aleatório com semente ----

function hashSeed(seed: string): number {
  let h = 1779033703 ^ seed.length;
  for (let i = 0; i < seed.length; i++) {
    h = Math.imul(h ^ seed.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  return h >>> 0;
}

export function seededRandom(seed: string): () => number {
  let a = hashSeed(seed);
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const randInt = (rnd: () => number, min: number, max: number) => min + Math.floor(rnd() * (max - min + 1));

export function randomSeed(): string {
  return Math.random().toString(36).slice(2, 8);
}

// ---- Gerador ----

const grid = (w: number, h: number, c: Cell): Cell[][] => Array.from({ length: h }, () => Array<Cell>(w).fill(c));

export function generateMap(doc: MapDoc): GeneratedMap {
  const [width, height] = MAP_SIZES[doc.size];
  const rnd = seededRandom(`${doc.kind}:${doc.seed}:${doc.size}:${doc.rooms}:${doc.density}`);
  const map =
    doc.kind === 'dungeon'
      ? dungeon(width, height, doc.rooms, rnd)
      : doc.kind === 'cave'
        ? cave(width, height, doc.rooms, doc.density, rnd)
        : wilderness(width, height, doc.rooms, doc.density, rnd);
  if (doc.secrets) addSecrets(map, rnd);
  return map;
}

// Masmorra: salas sem sobreposição, ligadas por corredores (árvore mínima + alguns ciclos).
function dungeon(width: number, height: number, wanted: number, rnd: () => number): GeneratedMap {
  const cells = grid(width, height, '#');
  const rooms: { x: number; y: number; w: number; h: number }[] = [];
  const maxSide = Math.max(5, Math.round(Math.min(width, height) / 3.2));
  for (let tries = 0; tries < 600 && rooms.length < wanted; tries++) {
    const w = randInt(rnd, 3, maxSide);
    const h = randInt(rnd, 3, Math.max(3, maxSide - 1));
    const x = randInt(rnd, 1, width - w - 1);
    const y = randInt(rnd, 1, height - h - 1);
    // 2 células de folga entre salas, para sobrar parede e corredor.
    if (rooms.some((r) => x < r.x + r.w + 2 && x + w + 2 > r.x && y < r.y + r.h + 2 && y + h + 2 > r.y)) continue;
    rooms.push({ x, y, w, h });
  }
  for (const r of rooms) for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) cells[y][x] = '.';

  const center = (r: (typeof rooms)[number]) => ({ x: r.x + Math.floor(r.w / 2), y: r.y + Math.floor(r.h / 2) });
  const dist = (a: number, b: number) => {
    const ca = center(rooms[a]);
    const cb = center(rooms[b]);
    return Math.abs(ca.x - cb.x) + Math.abs(ca.y - cb.y);
  };
  // Prim: liga cada sala à mais próxima já conectada.
  const edges: [number, number][] = [];
  const inTree = new Set([0]);
  while (inTree.size < rooms.length) {
    let best: [number, number] | null = null;
    for (const a of inTree)
      for (let b = 0; b < rooms.length; b++)
        if (!inTree.has(b) && (!best || dist(a, b) < dist(best[0], best[1]))) best = [a, b];
    edges.push(best!);
    inTree.add(best![1]);
  }
  // Uns ciclos para o mapa não ser só uma árvore.
  for (let i = 0; i < Math.floor(rooms.length / 4); i++) {
    const a = randInt(rnd, 0, rooms.length - 1);
    const b = randInt(rnd, 0, rooms.length - 1);
    if (a !== b) edges.push([a, b]);
  }
  const carve = (x: number, y: number) => {
    if (cells[y][x] === '#') cells[y][x] = 'd'; // marca provisória de corredor
  };
  for (const [a, b] of edges) {
    const p = center(rooms[a]);
    const q = center(rooms[b]);
    const horizontalFirst = rnd() < 0.5;
    const corner = horizontalFirst ? { x: q.x, y: p.y } : { x: p.x, y: q.y };
    for (const [from, to] of [
      [p, corner],
      [corner, q],
    ]) {
      const dx = Math.sign(to.x - from.x);
      const dy = Math.sign(to.y - from.y);
      let x = from.x;
      let y = from.y;
      carve(x, y);
      while (x !== to.x || y !== to.y) {
        x += dx;
        y += dy;
        carve(x, y);
      }
    }
  }
  // Porta onde o corredor encosta numa sala, entre duas paredes; o resto do corredor vira chão.
  const inRoom = (x: number, y: number) => rooms.some((r) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h);
  const at = (x: number, y: number) => (x < 0 || y < 0 || x >= width || y >= height ? '#' : cells[y][x]);
  const doors: [number, number][] = [];
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      if (cells[y][x] !== 'd') continue;
      const touchesRoom = [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ].some(([dx, dy]) => inRoom(x + dx, y + dy));
      const walledH = at(x - 1, y) === '#' && at(x + 1, y) === '#';
      const walledV = at(x, y - 1) === '#' && at(x, y + 1) === '#';
      if (touchesRoom && (walledH || walledV)) doors.push([x, y]);
    }
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) if (cells[y][x] === 'd') cells[y][x] = '.';
  for (const [x, y] of doors) cells[y][x] = 'd';

  // Numeração de cima para baixo, da esquerda para a direita.
  const sorted = [...rooms].sort((a, b) => a.y - b.y || a.x - b.x);
  return {
    width,
    height,
    cells,
    areas: sorted.map((r, i) => ({ n: i + 1, ...center(r), rect: r })),
  };
}

// Caverna: autômato celular, fica só a maior região conectada.
function cave(width: number, height: number, areas: number, density: number, rnd: () => number): GeneratedMap {
  const fill = [0.42, 0.46, 0.5][density - 1];
  let cells = grid(width, height, '#');
  for (let y = 1; y < height - 1; y++) for (let x = 1; x < width - 1; x++) cells[y][x] = rnd() < fill ? '#' : '.';
  const walls = (c: Cell[][], x: number, y: number) => {
    let n = 0;
    for (let dy = -1; dy <= 1; dy++)
      for (let dx = -1; dx <= 1; dx++) {
        const yy = y + dy;
        const xx = x + dx;
        if (yy < 0 || xx < 0 || yy >= height || xx >= width || c[yy][xx] === '#') n++;
      }
    return n;
  };
  for (let i = 0; i < 5; i++) {
    const next = grid(width, height, '#');
    for (let y = 1; y < height - 1; y++) for (let x = 1; x < width - 1; x++) next[y][x] = walls(cells, x, y) >= 5 ? '#' : '.';
    cells = next;
  }
  keepLargestRegion(cells);
  return { width, height, cells, areas: spreadAreas(cells, areas, rnd) };
}

// Ermos: campo aberto com árvores, pedras e um riacho.
function wilderness(width: number, height: number, areas: number, density: number, rnd: () => number): GeneratedMap {
  const cells = grid(width, height, '.');
  // Bosques: pontos de semente que crescem em manchas.
  const groves = 3 + density * 3;
  for (let g = 0; g < groves; g++) {
    let x = randInt(rnd, 0, width - 1);
    let y = randInt(rnd, 0, height - 1);
    for (let i = 0; i < 6 + density * 6; i++) {
      if (x >= 0 && y >= 0 && x < width && y < height) cells[y][x] = 't';
      x += randInt(rnd, -1, 1);
      y += randInt(rnd, -1, 1);
    }
  }
  for (let i = 0; i < density * 6; i++) cells[randInt(rnd, 0, height - 1)][randInt(rnd, 0, width - 1)] = 'r';
  // Riacho: atravessa o mapa de cima para baixo serpenteando.
  let x = randInt(rnd, Math.floor(width / 4), Math.floor((3 * width) / 4));
  for (let y = 0; y < height; y++) {
    for (const xx of [x, x + 1]) if (xx >= 0 && xx < width) cells[y][xx] = 'w';
    x = Math.min(width - 2, Math.max(1, x + randInt(rnd, -1, 1)));
  }
  return { width, height, cells, areas: spreadAreas(cells, areas, rnd) };
}

function keepLargestRegion(cells: Cell[][]) {
  const h = cells.length;
  const w = cells[0].length;
  const region = cells.map((row) => row.map(() => -1));
  const sizes: number[] = [];
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      if (cells[y][x] === '#' || region[y][x] >= 0) continue;
      const id = sizes.length;
      let size = 0;
      const stack = [[x, y]];
      region[y][x] = id;
      while (stack.length) {
        const [cx, cy] = stack.pop()!;
        size++;
        for (const [dx, dy] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ]) {
          const nx = cx + dx;
          const ny = cy + dy;
          if (nx >= 0 && ny >= 0 && nx < w && ny < h && cells[ny][nx] !== '#' && region[ny][nx] < 0) {
            region[ny][nx] = id;
            stack.push([nx, ny]);
          }
        }
      }
      sizes.push(size);
    }
  const biggest = sizes.indexOf(Math.max(...sizes, 0));
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (region[y][x] !== biggest) cells[y][x] = '#';
}

// Áreas numeradas espalhadas pelo chão (amostragem do ponto mais distante).
function spreadAreas(cells: Cell[][], count: number, rnd: () => number): MapArea[] {
  const floor: [number, number][] = [];
  cells.forEach((row, y) => row.forEach((c, x) => c === '.' && floor.push([x, y])));
  if (!floor.length) return [];
  const picked: [number, number][] = [floor[Math.floor(rnd() * floor.length)]];
  while (picked.length < Math.min(count, floor.length)) {
    let best = floor[0];
    let bestD = -1;
    for (const p of floor) {
      const d = Math.min(...picked.map((q) => Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1])));
      if (d > bestD) {
        bestD = d;
        best = p;
      }
    }
    picked.push(best);
  }
  return picked
    .sort((a, b) => a[1] - b[1] || a[0] - b[0])
    .map(([x, y], i) => ({ n: i + 1, x, y }));
}

// Portas secretas (1 em 6 portas) e armadilhas (umas poucas, no chão).
function addSecrets(map: GeneratedMap, rnd: () => number) {
  const floor: [number, number][] = [];
  map.cells.forEach((row, y) =>
    row.forEach((c, x) => {
      if (c === 'd' && rnd() < 1 / 6) row[x] = 's';
      if (c === '.') floor.push([x, y]);
    }),
  );
  const traps = Math.max(1, Math.round(floor.length / 250));
  for (let i = 0; i < traps && floor.length; i++) {
    const [x, y] = floor.splice(Math.floor(rnd() * floor.length), 1)[0];
    if (!map.areas.some((a) => a.x === x && a.y === y)) map.cells[y][x] = 'x';
  }
}

// Visão dos jogadores: porta secreta vira parede e armadilha vira chão.
export function playerView(map: GeneratedMap): GeneratedMap {
  return {
    ...map,
    cells: map.cells.map((row) => row.map((c) => (c === 's' ? '#' : c === 'x' ? '.' : c))),
  };
}

// ---- API ----

export const mapCreateSchema = z.object({
  name: z.string().trim().min(1).max(120),
  campaignId: z.string().nullable().default(null),
  data: mapDocSchema,
});
export const mapUpdateSchema = mapCreateSchema.extend({ version: z.number().int() });

export interface MapSummary {
  id: string;
  name: string;
  kind: MapKind;
  campaignId: string | null;
  campaignName: string | null;
  updatedAt: string;
}

export interface MapDto extends MapSummary {
  ownerId: string;
  version: number;
  data: MapDoc;
}
