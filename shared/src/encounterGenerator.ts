import { difficultyLevels, encounterDifficulty, xpMultiplier2014, DIFFICULTY_LEVELS, type DifficultyLevel, type EncounterDifficulty } from './encounter';
import type { Edition } from './data';
import { crToNumber, crXp } from './monster';

// Gerador de encontros pelo orçamento de XP do Dungeon Master's Guide 2024:
// o grupo tem um orçamento por dificuldade (soma por personagem) e o XP dos
// monstros, somado sem multiplicadores, deve caber nele. Na 2014 vale o XP
// ajustado pelo multiplicador de quantidade do DMG 2014. O gerador sorteia
// várias composições e fica com as que chegam mais perto do alvo.

// Monstro candidato, venha do bestiário do mestre ou do catálogo do 5etools.
export interface MonsterCandidate {
  id: string; // id no bestiário, ou "nome|fonte" no catálogo
  name: string;
  cr: string;
  type: string; // texto do statblock ("Humanoide (goblinoide)", "Fera Média"...)
  source?: string;
  environments?: string[];
  is55?: boolean;
}

export type GeneratorDifficulty = DifficultyLevel;

// Formato do encontro: um chefe sozinho, chefe com capangas, grupo misto ou horda.
export const ENCOUNTER_SHAPES = {
  any: 'Qualquer',
  solo: 'Chefe sozinho',
  leader: 'Chefe e capangas',
  group: 'Grupo variado',
  horde: 'Horda',
} as const;
export type EncounterShape = keyof typeof ENCOUNTER_SHAPES;

// Tipos de criatura, em português como o importador escreve.
export const CREATURE_TYPES = {
  aberration: 'Aberração',
  beast: 'Fera',
  celestial: 'Celestial',
  construct: 'Constructo',
  dragon: 'Dragão',
  elemental: 'Elemental',
  fey: 'Fada',
  fiend: 'Corruptor',
  giant: 'Gigante',
  humanoid: 'Humanoide',
  monstrosity: 'Monstruosidade',
  ooze: 'Limo',
  plant: 'Planta',
  undead: 'Morto-vivo',
} as const;
export type CreatureType = keyof typeof CREATURE_TYPES;

const TYPE_STEMS: [CreatureType, string[]][] = [
  ['undead', ['morto-vivo', 'mortos-vivos', 'undead']],
  ['aberration', ['aberra']],
  ['beast', ['fera', 'beast']],
  ['celestial', ['celestia']],
  ['construct', ['constructo', 'construct']],
  ['dragon', ['dragão', 'dragões', 'dragon']],
  ['elemental', ['elementa']],
  ['fey', ['fada', 'fey']],
  ['fiend', ['corruptor', 'fiend', 'demônio', 'diabo']],
  ['giant', ['gigante', 'giant']],
  ['humanoid', ['humanoide', 'humanoid']],
  ['monstrosity', ['monstruosidade', 'monstrosit']],
  ['ooze', ['limo', 'ooze']],
  ['plant', ['planta', 'plant']],
];

// "Enxame de Feras Miúdas" → beast; "Humanoide (goblinoide)" → humanoid.
export function creatureTypeOf(type: string): CreatureType | null {
  const t = type.toLowerCase();
  let best: { key: CreatureType; at: number } | null = null;
  for (const [key, stems] of TYPE_STEMS) {
    for (const s of stems) {
      const at = t.indexOf(s);
      if (at >= 0 && (!best || at < best.at)) best = { key, at };
    }
  }
  return best?.key ?? null;
}

export interface GeneratorOptions {
  levels: number[]; // um nível por personagem
  difficulty: GeneratorDifficulty;
  edition?: Edition; // padrão 5.5
  shape: EncounterShape;
  maxMonsters: number;
  minCr?: string;
  maxCr?: string; // padrão: depende do nível do grupo e da dificuldade
  types?: CreatureType[];
  environments?: string[];
  only55?: boolean;
  // Monstros que o mestre quer no encontro: entram ao menos uma vez e o
  // gerador decide quantos de cada.
  required?: string[];
  // Quantos de cada monstro (pelo id): o mínimo entra sempre, o máximo é o teto.
  quantities?: Record<string, { min?: number; max?: number }>;
}

export interface GeneratedEncounter {
  monsters: { monster: MonsterCandidate; count: number }[];
  result: EncounterDifficulty;
  target: number;
}

export interface GeneratorOutput {
  options: GeneratedEncounter[];
  pool: number; // quantos candidatos passaram nos filtros
  message?: string; // por que não deu (ou não deu exatamente)
}


// ND máximo padrão: monstros muito acima do grupo derrubam um personagem num turno.
export function defaultMaxCr(levels: number[], difficulty: GeneratorDifficulty): number {
  const avg = levels.reduce((a, b) => a + b, 0) / Math.max(1, levels.length);
  // Fácil: nível − 1; Baixa: nível; Moderada: +1 ... Épica: +4.
  return Math.max(1, Math.round(avg) + DIFFICULTY_LEVELS.indexOf(difficulty) - 1);
}

export function filterCandidates(pool: MonsterCandidate[], o: GeneratorOptions): MonsterCandidate[] {
  const min = o.minCr !== undefined ? crToNumber(o.minCr) : -1;
  const max = o.maxCr !== undefined ? crToNumber(o.maxCr) : defaultMaxCr(o.levels, o.difficulty);
  const types = o.types?.length ? new Set(o.types) : null;
  const envs = o.environments?.length ? new Set(o.environments) : null;
  return pool.filter((m) => {
    const cr = crToNumber(m.cr);
    if (crXp(m.cr) <= 0 || cr < min || cr > max) return false;
    if (types && !types.has(creatureTypeOf(m.type)!)) return false;
    if (envs && !(m.environments ?? []).some((e) => envs.has(e))) return false;
    if (o.only55 && m.is55 === false) return false;
    return true;
  });
}

type Pick = Map<MonsterCandidate, number>;
const xpOf = (p: Pick) => [...p].reduce((sum, [m, n]) => sum + crXp(m.cr) * n, 0);
const countOf = (p: Pick) => [...p.values()].reduce((a, b) => a + b, 0);
// O que conta contra o orçamento: o XP somado (2024) ou ajustado pela quantidade (2014).
type Cost = (p: Pick) => number;
const costFor = (o: GeneratorOptions): Cost =>
  o.edition === '2014' ? (p) => Math.round(xpOf(p) * xpMultiplier2014(countOf(p), o.levels.length)) : xpOf;
const plus = (p: Pick, m: MonsterCandidate, n: number): Pick => new Map(p).set(m, (p.get(m) ?? 0) + n);
const randInt = (rng: () => number, lo: number, hi: number) => lo + Math.floor(rng() * (hi - lo + 1));
const choose = <T>(rng: () => number, list: T[]) => list[Math.floor(rng() * list.length)];
// Teto de cópias de cada monstro (sem quantidade definida, só o limite de monstros).
type Cap = (m: MonsterCandidate) => number;
const capFor = (o: GeneratorOptions): Cap => (m) => o.quantities?.[m.id]?.max ?? Infinity;
const minOf = (o: GeneratorOptions, m: MonsterCandidate) => Math.max(0, o.quantities?.[m.id]?.min ?? 0);

// Acrescenta monstros até gastar o orçamento (ou o limite de monstros).
function fill(p: Pick, pool: MonsterCandidate[], target: number, maxMonsters: number, maxKinds: number, rng: () => number, cost: Cost, cap: Cap) {
  for (let guard = 0; guard < 50; guard++) {
    const slots = maxMonsters - countOf(p);
    if (cost(p) >= target || slots <= 0) return;
    const kinds = p.size >= maxKinds ? [...p.keys()] : pool;
    const fits = kinds.filter((m) => (p.get(m) ?? 0) < cap(m) && cost(plus(p, m, 1)) <= target);
    if (!fits.length) return;
    const m = choose(rng, fits);
    const room = Math.min(slots, cap(m) - (p.get(m) ?? 0));
    let most = 1;
    while (most < room && cost(plus(p, m, most + 1)) <= target) most++;
    p.set(m, (p.get(m) ?? 0) + randInt(rng, 1, most));
  }
}

function attempt(
  pool: MonsterCandidate[],
  required: MonsterCandidate[],
  o: GeneratorOptions,
  target: number,
  floor: number,
  rng: () => number,
): Pick {
  const cost = costFor(o);
  const cap = capFor(o);
  const p: Pick = new Map(required.map((m) => [m, Math.max(1, minOf(o, m))]));
  const shape = o.shape === 'any' ? choose(rng, ['solo', 'leader', 'group', 'horde'] as const) : o.shape;
  const sorted = [...pool].sort((a, b) => crXp(b.cr) - crXp(a.cr));
  if (required.length) {
    // Primeiro só os escolhidos; se não fecham a dificuldade (limite de monstros),
    // completa com outros dos filtros.
    const reach = Math.min(
      o.maxMonsters * Math.max(...required.map((m) => crXp(m.cr))),
      required.reduce((sum, m) => sum + Math.min(cap(m), o.maxMonsters) * crXp(m.cr), 0),
    );
    if (reach >= floor) {
      fill(p, required, target, o.maxMonsters, required.length, rng, cost, cap);
      return p;
    }
    // Deixa vagas para os complementos.
    fill(p, required, target, randInt(rng, required.length, Math.max(required.length, o.maxMonsters - 1)), required.length, rng, cost, cap);
    fill(p, pool, target, o.maxMonsters, required.length + 2, rng, cost, cap);
    return p;
  }
  if (shape === 'solo') {
    // O mais forte que cabe, às vezes um degrau abaixo para variar.
    const fits = sorted.filter((m) => cost(new Map([[m, 1]])) <= target);
    const top = fits.filter((m) => crXp(m.cr) >= crXp(fits[0]?.cr ?? '0') * 0.6);
    if (top.length) p.set(choose(rng, top), 1);
    return p;
  }
  if (shape === 'leader') {
    const leaders = sorted.filter((m) => crXp(m.cr) <= target * 0.7 && crXp(m.cr) >= target * 0.3);
    if (leaders.length) p.set(choose(rng, leaders), 1);
    const leaderXp = xpOf(p);
    const minions = pool.filter((m) => crXp(m.cr) <= Math.max(1, leaderXp / 3));
    fill(p, minions.length ? minions : pool, target, o.maxMonsters, 2, rng, cost, cap);
    return p;
  }
  if (shape === 'horde') {
    const small = pool.filter((m) => crXp(m.cr) <= target / 5);
    fill(p, small.length ? small : pool, target, o.maxMonsters, 2, rng, cost, cap);
    return p;
  }
  fill(p, pool, target, o.maxMonsters, 3, rng, cost, cap);
  return p;
}

const key = (p: Pick) =>
  [...p]
    .map(([m, n]) => `${m.id}x${n}`)
    .sort()
    .join(',');

// Gera até `count` encontros diferentes, do mais próximo do alvo ao menos.
export function generateEncounters(
  candidates: MonsterCandidate[],
  o: GeneratorOptions,
  count = 3,
  rng: () => number = Math.random,
): GeneratorOutput {
  if (!o.levels.length) return { options: [], pool: 0, message: 'Informe ao menos um personagem.' };
  const budget = encounterDifficulty(o.levels, [], o.edition).budget;
  const target = budget[o.difficulty];
  // Abaixo disso o encontro cai para a dificuldade anterior.
  const levels = difficultyLevels(o.edition);
  const i = levels.indexOf(o.difficulty);
  const floor = i <= 0 ? (o.edition === '2014' ? encounterDifficulty(o.levels, [], '2014').thresholds!.easy : target / 2) : budget[levels[i - 1]];
  const cost = costFor(o);

  // Escolhidos à mão e os que têm quantidade mínima entram sempre.
  const wanted = new Set([...(o.required ?? []), ...Object.keys(o.quantities ?? {}).filter((id) => (o.quantities![id].min ?? 0) > 0)]);
  const required = [...wanted]
    .map((id) => candidates.find((m) => m.id === id))
    .filter((m): m is MonsterCandidate => !!m);
  const pool = filterCandidates(candidates, o);
  if (!required.length && !pool.length) {
    return { options: [], pool: 0, message: 'Nenhum monstro passou nos filtros. Afrouxe o ND, o tipo ou o ambiente.' };
  }
  const start: Pick = new Map(required.map((m) => [m, Math.max(1, minOf(o, m))]));
  const requiredXp = cost(start);
  if (countOf(start) > o.maxMonsters) {
    return { options: [], pool: pool.length, message: 'Há mais monstros escolhidos do que o limite de monstros.' };
  }

  const seen = new Map<string, { p: Pick; score: number }>();
  for (let i = 0; i < 400; i++) {
    const p = attempt(pool, required, o, target, floor, rng);
    if (!p.size) continue;
    const xp = cost(p);
    // Melhor: dentro da faixa e perto do alvo; passar do alvo pesa mais que ficar abaixo.
    const miss = xp > target ? (xp - target) * 3 : xp < floor ? (floor - xp) * 2 + (target - floor) : target - xp;
    const score = miss / target + (countOf(p) > o.maxMonsters ? 10 : 0);
    const k = key(p);
    if (!seen.has(k)) seen.set(k, { p, score });
  }
  const ranked = [...seen.values()].sort((a, b) => a.score - b.score).slice(0, count);
  const options = ranked.map(({ p }) => ({
    monsters: [...p]
      .sort(([a], [b]) => crXp(b.cr) - crXp(a.cr))
      .map(([monster, n]) => ({ monster, count: n })),
    result: encounterDifficulty(o.levels, [...p].flatMap(([m, n]) => Array(n).fill(crXp(m.cr))), o.edition),
    target,
  }));
  let message: string | undefined;
  if (requiredXp > target) {
    message = 'Os monstros escolhidos já passam do orçamento desta dificuldade.';
  } else if (!options.length || options.every((x) => x.result.xp < floor)) {
    message = 'Não deu para chegar perto do orçamento com estes filtros. Aumente o ND máximo ou o limite de monstros.';
  }
  return { options, pool: pool.length, message };
}
