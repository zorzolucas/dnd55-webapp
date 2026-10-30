import { z } from 'zod';
import type { CharacterSheet } from './character';
import { CONDITIONS, CONDITION_KEYS, type Condition, type Edition } from './data';
import { deriveStats } from './rules';

// Encontro (combate) como documento JSON versionado, guardado por campanha.
// A ordem do array `combatants` é a ordem de iniciativa: rolar ou mudar a
// iniciativa reordena, e o mestre pode desempatar movendo para cima/baixo.
// Personagens apontam para a ficha: PV, CA e condições vêm dela e o dano
// sofrido no combate é gravado na ficha.

const hpSchema = z.object({
  current: z.number().int().min(-10000).max(10000),
  max: z.number().int().min(0).max(10000),
  temp: z.number().int().min(0).max(10000).default(0),
});
export type CombatHp = z.infer<typeof hpSchema>;

export const combatantSchema = z.object({
  id: z.string(),
  kind: z.enum(['character', 'monster', 'custom']),
  refId: z.string().nullable().default(null), // id da ficha ou do monstro
  name: z.string().min(1).max(120),
  initiative: z.number().int().min(-20).max(99).nullable().default(null),
  initiativeBonus: z.number().int().min(-20).max(50).default(0),
  // Para personagens é uma cópia da ficha, atualizada sempre que o combate a lê.
  ac: z.number().int().min(0).max(50).default(10),
  hp: hpSchema,
  conditions: z.array(z.enum(CONDITION_KEYS as [Condition, ...Condition[]])).default([]),
  hidden: z.boolean().default(false), // só o mestre vê (emboscadas, reforços)
  cr: z.string().max(10).default(''),
  image: z.string().max(500).default(''), // retrato do monstro, copiado ao entrar no combate
  notes: z.string().max(1000).default(''),
});
export type Combatant = z.infer<typeof combatantSchema>;

export const encounterStateSchema = z.object({
  schemaVersion: z.literal(1),
  status: z.enum(['preparing', 'active', 'ended']).default('preparing'),
  round: z.number().int().min(0).default(0),
  turnId: z.string().nullable().default(null),
  combatants: z.array(combatantSchema).max(100).default([]),
  // Últimos acontecimentos. `secret`: envolve combatente oculto, só o mestre vê.
  log: z
    .array(z.object({ round: z.number().int(), text: z.string().max(300), secret: z.boolean().default(false) }))
    .default([]),
});
export type EncounterState = z.infer<typeof encounterStateSchema>;
export type EncounterStatus = EncounterState['status'];

export const newEncounterState = (): EncounterState => encounterStateSchema.parse({ schemaVersion: 1 });

const LOG_LIMIT = 40;

// ---- Ações ----

// Pedido para incluir combatentes; o servidor busca ficha/monstro e monta o combatente.
export const addSpecSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('character'), characterId: z.string() }),
  z.object({
    kind: z.literal('monster'),
    monsterId: z.string(),
    count: z.number().int().min(1).max(20).default(1),
    hpMode: z.enum(['average', 'roll']).default('average'),
    hidden: z.boolean().default(false),
  }),
  z.object({
    kind: z.literal('custom'),
    name: z.string().min(1).max(120),
    ac: z.number().int().min(0).max(50).default(10),
    hp: z.number().int().min(0).max(10000).default(1),
    initiativeBonus: z.number().int().min(-20).max(50).default(0),
    hidden: z.boolean().default(false),
  }),
]);
export type AddSpec = z.infer<typeof addSpecSchema>;

const conditionEnum = z.enum(CONDITION_KEYS as [Condition, ...Condition[]]);

export const encounterActionSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('add'), combatants: z.array(addSpecSchema).min(1).max(20) }),
  z.object({ type: z.literal('remove'), id: z.string() }),
  z.object({
    type: z.literal('update'),
    id: z.string(),
    name: z.string().min(1).max(120).optional(),
    initiative: z.number().int().min(-20).max(99).nullable().optional(),
    ac: z.number().int().min(0).max(50).optional(),
    hpMax: z.number().int().min(0).max(10000).optional(),
    hidden: z.boolean().optional(),
    notes: z.string().max(1000).optional(),
  }),
  z.object({ type: z.literal('move'), id: z.string(), dir: z.union([z.literal(-1), z.literal(1)]) }),
  // all: todos; monsters: monstros e avulsos; missing: quem ainda não tem; ids: só estes.
  z.object({
    type: z.literal('rollInitiative'),
    scope: z.enum(['all', 'monsters', 'missing', 'ids']),
    ids: z.array(z.string()).max(100).default([]),
  }),
  z.object({
    type: z.literal('hp'),
    id: z.string(),
    mode: z.enum(['damage', 'heal', 'temp']),
    amount: z.number().int().min(0).max(10000),
  }),
  z.object({ type: z.literal('condition'), id: z.string(), condition: conditionEnum, on: z.boolean() }),
  z.object({ type: z.literal('rename'), name: z.string().min(1).max(80) }),
  z.object({ type: z.literal('start') }),
  z.object({ type: z.literal('next') }),
  z.object({ type: z.literal('prev') }),
  z.object({ type: z.literal('end') }),
  z.object({ type: z.literal('reopen') }),
]);
export type EncounterAction = z.infer<typeof encounterActionSchema>;

// Acesso às fichas dos personagens envolvidos (o servidor lê do banco e grava
// as que mudaram junto com o encontro, na mesma transação).
export interface SheetAccess {
  get(characterId: string): CharacterSheet | undefined;
  set(characterId: string, sheet: CharacterSheet): void;
}

export class EncounterError extends Error {}

// ---- Regras de PV ----

// Dano consome PV temporários primeiro; cura não passa do máximo e parte de 0.
export function applyHpChange(hp: CombatHp, mode: 'damage' | 'heal' | 'temp', amount: number): CombatHp {
  const next = { ...hp };
  if (mode === 'damage') {
    const fromTemp = Math.min(next.temp, amount);
    next.temp -= fromTemp;
    next.current = Math.max(0, next.current - (amount - fromTemp));
  } else if (mode === 'heal') {
    next.current = Math.min(next.max, Math.max(0, next.current) + amount);
  } else {
    // PV temporários não acumulam: fica o maior valor.
    next.temp = Math.max(next.temp, amount);
  }
  return next;
}

export type Health = 'unhurt' | 'hurt' | 'bloodied' | 'down';
export const HEALTH_LABEL: Record<Health, string> = {
  unhurt: 'Ileso',
  hurt: 'Ferido',
  bloodied: 'Sangrando',
  down: 'Abatido',
};

// O que os jogadores veem dos monstros, em vez dos números.
export function healthOf(hp: Pick<CombatHp, 'current' | 'max'>): Health {
  if (hp.current <= 0) return 'down';
  if (hp.current >= hp.max) return 'unhurt';
  return hp.current * 2 <= hp.max ? 'bloodied' : 'hurt';
}

// ---- Ordem e turnos ----

// Maior iniciativa primeiro; quem não tem iniciativa vai para o fim. Estável,
// para não desfazer desempates manuais.
export function sortByInitiative(list: Combatant[]): Combatant[] {
  return [...list].sort((a, b) => (b.initiative ?? -Infinity) - (a.initiative ?? -Infinity));
}

// Monstros e avulsos a 0 PV estão fora do combate e perdem a vez; personagens
// a 0 PV continuam na ordem (testes de resistência contra a morte).
export const takesTurn = (c: Combatant) => c.kind === 'character' || c.hp.current > 0;

function step(state: EncounterState, dir: 1 | -1): Pick<EncounterState, 'round' | 'turnId'> {
  const list = state.combatants;
  if (!list.length) return { round: state.round, turnId: null };
  let i = list.findIndex((c) => c.id === state.turnId);
  if (i < 0) i = dir === 1 ? -1 : 0;
  let round = state.round;
  for (let n = 0; n < list.length; n++) {
    i += dir;
    if (i >= list.length) {
      i = 0;
      round++;
    } else if (i < 0) {
      i = list.length - 1;
      round--;
    }
    if (takesTurn(list[i])) break;
  }
  if (round < 1) return { round: 1, turnId: list.find(takesTurn)?.id ?? list[0].id };
  return { round, turnId: list[i].id };
}

export function rollD20(rng: () => number = Math.random) {
  return 1 + Math.floor(rng() * 20);
}

// ---- Aplicar ações ----

function log(state: EncounterState, text: string, secret = false) {
  state.log = [...state.log, { round: state.round, text, secret }].slice(-LOG_LIMIT);
}

// Junta o que vem da ficha (PV, CA, condições, iniciativa) no combatente.
export function syncFromSheet(c: Combatant, sheet: CharacterSheet, initiativeBonus: number): Combatant {
  return {
    ...c,
    name: sheet.name,
    ac: deriveStats(sheet).armorClass,
    hp: { ...sheet.hp },
    conditions: [...(sheet.conditions as Condition[])],
    initiativeBonus,
  };
}

// Inclui combatentes já montados pelo servidor, na posição da iniciativa.
export function addCombatants(state: EncounterState, added: Combatant[]): EncounterState {
  const next = structuredClone(state);
  next.combatants = sortByInitiative([...next.combatants, ...added]);
  for (const c of added) log(next, `${c.name} entrou no combate.`, c.hidden);
  return next;
}

// "Goblin" → "Goblin 3" se já existem Goblin 1 e 2. Com um só, fica sem número.
export function numberedNames(existing: string[], base: string, count: number): string[] {
  const re = new RegExp(`^${base.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?: (\\d+))?$`);
  const taken = existing.map((n) => re.exec(n)).filter((m): m is RegExpExecArray => !!m);
  if (!taken.length && count === 1) return [base];
  const start = taken.reduce((max, m) => Math.max(max, Number(m[1] ?? 1)), 0) + 1;
  return Array.from({ length: count }, (_, i) => `${base} ${start + i}`);
}

export function applyEncounterAction(
  state: EncounterState,
  action: Exclude<EncounterAction, { type: 'add' }>,
  sheets: SheetAccess,
  rng: () => number = Math.random,
): EncounterState {
  const next = structuredClone(state);
  const find = (id: string) => {
    const c = next.combatants.find((x) => x.id === id);
    if (!c) throw new EncounterError('Combatente não encontrado.');
    return c;
  };
  // Muda PV/condições na ficha (personagem) ou no próprio combatente.
  const edit = (c: Combatant, fn: (hp: CombatHp, conditions: Condition[]) => [CombatHp, Condition[]]) => {
    const sheet = c.kind === 'character' && c.refId ? sheets.get(c.refId) : undefined;
    const [hp, conditions] = fn(sheet ? { ...sheet.hp } : c.hp, sheet ? [...(sheet.conditions as Condition[])] : c.conditions);
    if (sheet) {
      sheets.set(c.refId!, { ...sheet, hp: { ...sheet.hp, ...hp }, conditions });
    }
    c.hp = hp;
    c.conditions = conditions;
  };

  switch (action.type) {
    case 'remove': {
      const c = find(action.id);
      if (next.turnId === c.id) {
        const others = next.combatants.filter((x) => x.id !== c.id);
        const after = next.combatants.slice(next.combatants.indexOf(c) + 1).find(takesTurn);
        next.turnId = (after ?? others.find(takesTurn) ?? others[0])?.id ?? null;
      }
      next.combatants = next.combatants.filter((x) => x.id !== c.id);
      log(next, `${c.name} saiu do combate.`, c.hidden);
      break;
    }
    case 'update': {
      const c = find(action.id);
      if (action.name !== undefined && c.kind !== 'character') c.name = action.name;
      if (action.ac !== undefined && c.kind !== 'character') c.ac = action.ac;
      if (action.hpMax !== undefined && c.kind !== 'character') {
        c.hp = { ...c.hp, max: action.hpMax, current: Math.min(c.hp.current, action.hpMax) };
      }
      if (action.notes !== undefined) c.notes = action.notes;
      if (action.hidden !== undefined && action.hidden !== c.hidden) {
        c.hidden = action.hidden;
        if (!c.hidden) log(next, `${c.name} apareceu.`);
      }
      if (action.initiative !== undefined && action.initiative !== c.initiative) {
        c.initiative = action.initiative;
        next.combatants = sortByInitiative(next.combatants);
        if (c.initiative !== null) log(next, `${c.name}: iniciativa ${c.initiative}.`, c.hidden);
      }
      break;
    }
    case 'move': {
      const i = next.combatants.findIndex((x) => x.id === action.id);
      const j = i + action.dir;
      if (i < 0) throw new EncounterError('Combatente não encontrado.');
      if (j >= 0 && j < next.combatants.length) {
        [next.combatants[i], next.combatants[j]] = [next.combatants[j], next.combatants[i]];
      }
      break;
    }
    case 'rollInitiative': {
      const pick = (c: Combatant) =>
        action.scope === 'all' ||
        (action.scope === 'monsters' && c.kind !== 'character') ||
        (action.scope === 'missing' && c.initiative === null) ||
        (action.scope === 'ids' && action.ids.includes(c.id));
      const rolled: string[] = [];
      for (const c of next.combatants.filter(pick)) {
        const die = rollD20(rng);
        c.initiative = die + c.initiativeBonus;
        rolled.push(`${c.name} ${c.initiative}`);
        if (c.hidden) log(next, `Iniciativa: ${c.name} ${c.initiative} (d20: ${die}).`, true);
      }
      // Empate: maior bônus primeiro (o mestre ainda pode reordenar).
      next.combatants = sortByInitiative(
        [...next.combatants].sort((a, b) => b.initiativeBonus - a.initiativeBonus),
      );
      const visible = next.combatants.filter((c) => pick(c) && !c.hidden).map((c) => `${c.name} ${c.initiative}`);
      if (visible.length) log(next, `Iniciativa: ${visible.join(', ')}.`);
      break;
    }
    case 'hp': {
      const c = find(action.id);
      if (action.amount === 0) break;
      edit(c, (hp, conditions) => {
        const after = applyHpChange(hp, action.mode, action.amount);
        let conds = conditions;
        // 2024: personagem a 0 PV fica Inconsciente; curado, recupera a consciência.
        if (c.kind === 'character') {
          if (after.current <= 0 && hp.current > 0 && !conds.includes('unconscious')) conds = [...conds, 'unconscious'];
          if (after.current > 0 && hp.current <= 0) conds = conds.filter((k) => k !== 'unconscious');
        }
        return [after, conds];
      });
      if (c.kind === 'character' && c.refId && action.mode === 'heal' && c.hp.current > 0) {
        const sheet = sheets.get(c.refId);
        if (sheet && (sheet.deathSaves.successes || sheet.deathSaves.failures)) {
          sheets.set(c.refId, { ...sheet, deathSaves: { successes: 0, failures: 0 } });
        }
      }
      const verb =
        action.mode === 'damage'
          ? `sofreu ${action.amount} de dano`
          : action.mode === 'heal'
            ? `recuperou ${action.amount} PV`
            : `recebeu ${action.amount} PV temporários`;
      const down = c.hp.current <= 0 && action.mode === 'damage' ? ' e caiu!' : '.';
      log(next, `${c.name} ${verb}${down}`, c.hidden);
      break;
    }
    case 'condition': {
      const c = find(action.id);
      edit(c, (hp, conditions) => [
        hp,
        action.on
          ? conditions.includes(action.condition)
            ? conditions
            : [...conditions, action.condition]
          : conditions.filter((k) => k !== action.condition),
      ]);
      const label = CONDITIONS[action.condition];
      log(next, action.on ? `${c.name}: ${label}.` : `${c.name} não está mais ${label}.`, c.hidden);
      break;
    }
    case 'rename':
      break; // o nome fica na tabela, não no documento
    case 'start': {
      if (!next.combatants.length) throw new EncounterError('Adicione combatentes antes de começar.');
      next.combatants = sortByInitiative(next.combatants);
      next.status = 'active';
      next.round = 1;
      next.turnId = (next.combatants.find(takesTurn) ?? next.combatants[0]).id;
      log(next, 'O combate começou.');
      break;
    }
    case 'next':
    case 'prev': {
      if (next.status !== 'active') throw new EncounterError('O combate não está em andamento.');
      const before = next.round;
      Object.assign(next, step(next, action.type === 'next' ? 1 : -1));
      if (next.round > before) log(next, `Rodada ${next.round}.`);
      break;
    }
    case 'end':
      next.status = 'ended';
      log(next, 'O combate terminou.');
      break;
    case 'reopen':
      next.status = next.round > 0 ? 'active' : 'preparing';
      break;
  }
  return next;
}

// ---- Dificuldade (orçamento de XP do Dungeon Master's Guide 2024) ----

const XP_BUDGET: [number, number, number][] = [
  [50, 75, 100], [100, 150, 200], [150, 225, 400], [250, 375, 500], [500, 750, 1100],
  [600, 1000, 1400], [750, 1300, 1700], [1000, 1700, 2100], [1300, 2000, 2600], [1600, 2300, 3100],
  [1900, 2900, 4100], [2200, 3700, 4700], [2600, 4200, 5400], [2900, 4900, 6200], [3300, 5400, 7800],
  [3800, 6100, 9800], [4500, 7200, 11700], [5000, 8700, 14200], [5500, 10700, 17200], [6400, 13200, 22000],
];

// Baixa, Moderada e Alta são as do DMG 2024. Fácil, Mortal e Épica estendem a
// mesma tabela (metade da Baixa; 1,5× e 2× a Alta) para quem quer mais opções.
export const DIFFICULTY_LEVELS = ['easy', 'low', 'moderate', 'high', 'deadly', 'extreme'] as const;
export type DifficultyLevel = (typeof DIFFICULTY_LEVELS)[number];
export type Difficulty = 'trivial' | DifficultyLevel;
export const DIFFICULTY_LABEL: Record<Difficulty, string> = {
  trivial: 'Trivial',
  easy: 'Fácil',
  low: 'Baixa',
  moderate: 'Moderada',
  high: 'Alta',
  deadly: 'Mortal',
  extreme: 'Épica',
};
export const DIFFICULTY_HINT: Record<DifficultyLevel, string> = {
  easy: 'Aquecimento; quase sem risco.',
  low: 'DMG 2024: gasta poucos recursos.',
  moderate: 'DMG 2024: pode derrubar alguém sem cuidado.',
  high: 'DMG 2024: pode ser letal para um ou mais personagens.',
  deadly: 'Além do DMG: chance real de mortes.',
  extreme: 'Além do DMG: luta de chefe, fuga pode ser a saída.',
};

// DMG 2014: limiares Fácil, Médio, Difícil e Mortal por personagem; o XP dos monstros é
// multiplicado pela quantidade deles (×1 um, ×1,5 dois, ×2 de 3 a 6…), um degrau acima
// com menos de 3 personagens e um abaixo com 6 ou mais.
const XP_THRESHOLDS_2014: [number, number, number, number][] = [
  [25, 50, 75, 100], [50, 100, 150, 200], [75, 150, 225, 400], [125, 250, 375, 500], [250, 500, 750, 1100],
  [300, 600, 900, 1400], [350, 750, 1100, 1700], [450, 900, 1400, 2100], [550, 1100, 1600, 2400], [600, 1200, 1900, 2800],
  [800, 1600, 2400, 3600], [1000, 2000, 3000, 4500], [1100, 2200, 3400, 5100], [1250, 2500, 3800, 5700], [1400, 2800, 4300, 6400],
  [1600, 3200, 4800, 7200], [2000, 3900, 5900, 8800], [2100, 4200, 6300, 9500], [2400, 4900, 7300, 10900], [2800, 5700, 8500, 12700],
];
const MULTIPLIERS_2014 = [0.5, 1, 1.5, 2, 2.5, 3, 4];

export function xpMultiplier2014(monsters: number, party: number): number {
  if (monsters <= 0) return 1;
  let i = monsters === 1 ? 1 : monsters === 2 ? 2 : monsters <= 6 ? 3 : monsters <= 10 ? 4 : monsters <= 14 ? 5 : 6;
  if (party < 3) i++;
  else if (party >= 6) i--;
  return MULTIPLIERS_2014[Math.max(0, Math.min(6, i))];
}

// Na 2014 a escala é Fácil, Média, Difícil e Mortal (mais Épica = 1,5× Mortal, além do DMG).
export const DIFFICULTY_LEVELS_2014: DifficultyLevel[] = ['easy', 'moderate', 'high', 'deadly', 'extreme'];
export const difficultyLevels = (edition: Edition = '55'): readonly DifficultyLevel[] =>
  edition === '2014' ? DIFFICULTY_LEVELS_2014 : DIFFICULTY_LEVELS;
const LABEL_2014: Partial<Record<Difficulty, string>> = { moderate: 'Média', high: 'Difícil' };
export const difficultyLabel = (d: Difficulty, edition: Edition = '55') =>
  (edition === '2014' && LABEL_2014[d]) || DIFFICULTY_LABEL[d];
export const DIFFICULTY_HINT_2014: Partial<Record<DifficultyLevel, string>> = {
  easy: 'DMG 2014: não deve ser um desafio real.',
  moderate: 'DMG 2014: um ou dois sustos, sem mortes.',
  high: 'DMG 2014: pode derrubar alguém.',
  deadly: 'DMG 2014: pode ser letal para um ou mais personagens.',
  extreme: 'Além do DMG: luta de chefe, fuga pode ser a saída.',
};

export interface EncounterDifficulty {
  xp: number; // na 2014, o XP ajustado (com o multiplicador)
  budget: Record<DifficultyLevel, number>; // teto de cada faixa
  difficulty: Difficulty;
  // Só na 2014: XP sem ajuste, multiplicador e o limiar (mínimo) de cada faixa.
  rawXp?: number;
  multiplier?: number;
  thresholds?: Record<DifficultyLevel, number>;
}

// Soma o XP dos monstros e compara com o orçamento do grupo: a dificuldade é a
// primeira faixa cujo orçamento comporta o XP. Na 2014 é o maior limiar que o XP
// ajustado alcança (o teto de uma faixa é o limiar da seguinte menos 1).
export function encounterDifficulty(levels: number[], monsterXp: number[], edition: Edition = '55'): EncounterDifficulty {
  const budget: Record<DifficultyLevel, number> = { easy: 0, low: 0, moderate: 0, high: 0, deadly: 0, extreme: 0 };
  const raw = monsterXp.reduce((a, b) => a + b, 0);
  if (edition === '2014') {
    const t = { easy: 0, low: 0, moderate: 0, high: 0, deadly: 0, extreme: 0 };
    for (const lvl of levels) {
      const [e, m, h, d] = XP_THRESHOLDS_2014[Math.min(20, Math.max(1, lvl)) - 1];
      t.easy += e;
      t.moderate += m;
      t.high += h;
      t.deadly += d;
    }
    t.low = t.easy;
    t.extreme = Math.floor(t.deadly * 1.5);
    budget.easy = budget.low = t.moderate - 1;
    budget.moderate = t.high - 1;
    budget.high = t.deadly - 1;
    budget.deadly = t.extreme - 1;
    budget.extreme = t.deadly * 2;
    const multiplier = xpMultiplier2014(monsterXp.length, levels.length);
    const xp = Math.round(raw * multiplier);
    const difficulty: Difficulty =
      xp < t.easy ? 'trivial' : (DIFFICULTY_LEVELS_2014.find((d) => xp <= budget[d]) ?? 'extreme');
    return { xp, budget, difficulty, rawXp: raw, multiplier, thresholds: t };
  }
  for (const lvl of levels) {
    const [l, m, h] = XP_BUDGET[Math.min(20, Math.max(1, lvl)) - 1];
    budget.low += l;
    budget.moderate += m;
    budget.high += h;
  }
  budget.easy = Math.floor(budget.low / 2);
  budget.deadly = Math.floor(budget.high * 1.5);
  budget.extreme = budget.high * 2;
  const xp = raw;
  const difficulty: Difficulty =
    xp < budget.easy / 2 ? 'trivial' : (DIFFICULTY_LEVELS.find((d) => xp <= budget[d]) ?? 'extreme');
  return { xp, budget, difficulty };
}
