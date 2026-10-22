import type { CharacterSheet } from './character';
import type { RaceAbilityOption } from './catalog5etools';
import { ABILITIES, ABILITY_ABBR, CLASSES, SKILLS, SKILL_KEYS, type Ability, type ClassId, type ClassInfo, type Skill } from './data';

export const abilityModifier = (score: number) => Math.floor((score - 10) / 2);

export const totalLevel = (c: Pick<CharacterSheet, 'classes'>) =>
  c.classes.reduce((sum, k) => sum + k.level, 0);

// Bônus de proficiência por nível de personagem (mesma tabela no PHB 2024).
export const proficiencyBonus = (level: number) => 2 + Math.floor((Math.max(1, level) - 1) / 4);

const profMultiplier = { none: 0, proficient: 1, expertise: 2 } as const;

export const formatModifier = (n: number) => (n >= 0 ? `+${n}` : `${n}`);

// Regra de multiclasse: as salvaguardas vêm só da primeira classe.
export function saveProficiencies(c: CharacterSheet): Ability[] {
  if (c.saveProficiencies) return c.saveProficiencies;
  const first = CLASSES[c.classes[0].classId as ClassId];
  return first ? [...first.saves] : [];
}

export function spellcastingAbility(c: CharacterSheet): Ability | undefined {
  if (c.spellcasting.ability) return c.spellcasting.ability;
  for (const k of c.classes) {
    const info: ClassInfo = CLASSES[k.classId as ClassId];
    if (info.spellcasting) return info.spellcasting;
  }
  return undefined;
}

// Pontos de vida máximos sugeridos: máximo do dado no 1º nível da primeira
// classe, média fixa (arredondada para cima) nos demais, + mod. CON por nível.
export function suggestedMaxHp(c: CharacterSheet): number {
  const con = abilityModifier(c.abilities.con);
  let hp = 0;
  c.classes.forEach((k, i) => {
    const die = CLASSES[k.classId as ClassId].hitDie;
    const levels = i === 0 ? k.level - 1 : k.level;
    if (i === 0) hp += die;
    hp += levels * (die / 2 + 1);
  });
  return Math.max(1, hp + con * totalLevel(c));
}

export function hitDice(c: CharacterSheet): Record<string, number> {
  const out: Record<string, number> = {};
  for (const k of c.classes) {
    const d = `d${CLASSES[k.classId as ClassId].hitDie}`;
    out[d] = (out[d] ?? 0) + k.level;
  }
  return out;
}

export interface DerivedStats {
  level: number;
  proficiencyBonus: number;
  modifiers: Record<Ability, number>;
  saves: Record<Ability, { bonus: number; proficient: boolean }>;
  skills: Record<Skill, { bonus: number; level: 'none' | 'proficient' | 'expertise' }>;
  initiative: number;
  passivePerception: number;
  passiveInsight: number;
  passiveInvestigation: number;
  spellSaveDc?: number;
  spellAttack?: number;
  d20Penalty: number; // Exaustão 2024: -2 por nível em testes de d20 (0 na 2014)
  speed: number; // Exaustão 2024: -5 pés por nível; 2014: metade no nível 2, zero no 5
  exhaustionEffects: string; // resumo dos efeitos da exaustão atual
  carryingCapacity: number;
  attacks: { id: string; toHit: number; damage: string }[];
}

// Exaustão 2014 (PHB, apêndice A): efeitos cumulativos por nível.
export const EXHAUSTION_2014 = [
  'Desvantagem em testes de atributo',
  'Deslocamento pela metade',
  'Desvantagem em ataques e salvaguardas',
  'PV máximos pela metade',
  'Deslocamento 0',
  'Morte',
];

export function exhaustionEffects(c: Pick<CharacterSheet, 'edition' | 'exhaustion'>): string {
  if (!c.exhaustion) return '';
  if (c.edition === '2014') return EXHAUSTION_2014.slice(0, c.exhaustion).join('; ');
  return `${-2 * c.exhaustion} no d20, −${5 * c.exhaustion} pés${c.exhaustion === 6 ? ' · morte' : ''}`;
}

export function deriveStats(c: CharacterSheet): DerivedStats {
  const level = totalLevel(c);
  const pb = proficiencyBonus(level);
  const old = c.edition === '2014';
  const d20Penalty = old ? 0 : -2 * c.exhaustion;
  const modifiers = Object.fromEntries(
    ABILITIES.map((a) => [a, abilityModifier(c.abilities[a])]),
  ) as Record<Ability, number>;

  const saveProfs = saveProficiencies(c);
  const saves = Object.fromEntries(
    ABILITIES.map((a) => {
      const proficient = saveProfs.includes(a);
      return [a, { proficient, bonus: modifiers[a] + (proficient ? pb : 0) + d20Penalty }];
    }),
  ) as DerivedStats['saves'];

  const skills = Object.fromEntries(
    SKILL_KEYS.map((s) => {
      const lvl = c.skills[s] ?? 'none';
      const bonus = modifiers[SKILLS[s].ability] + pb * profMultiplier[lvl] + d20Penalty;
      return [s, { bonus, level: lvl }];
    }),
  ) as DerivedStats['skills'];

  // Passivas não são testes de d20, então não sofrem a penalidade de exaustão.
  const passive = (s: Skill) => 10 + skills[s].bonus - d20Penalty;

  const castAbility = spellcastingAbility(c);

  return {
    level,
    proficiencyBonus: pb,
    modifiers,
    saves,
    skills,
    initiative: modifiers.dex + c.initiativeBonus + d20Penalty,
    passivePerception: passive('perception'),
    passiveInsight: passive('insight'),
    passiveInvestigation: passive('investigation'),
    spellSaveDc: castAbility ? 8 + pb + modifiers[castAbility] : undefined,
    spellAttack: castAbility ? pb + modifiers[castAbility] + d20Penalty : undefined,
    d20Penalty,
    speed: old
      ? c.exhaustion >= 5
        ? 0
        : c.exhaustion >= 2
          ? Math.floor(c.speed / 2)
          : c.speed
      : Math.max(0, c.speed - 5 * c.exhaustion),
    exhaustionEffects: exhaustionEffects(c),
    carryingCapacity: c.abilities.str * 15 * (c.size === 'Large' ? 2 : c.size === 'Tiny' ? 0.5 : 1),
    attacks: c.attacks.map((atk) => {
      const mod = modifiers[atk.ability];
      return {
        id: atk.id,
        toHit: mod + (atk.proficient ? pb : 0) + atk.bonus + d20Penalty,
        damage: atk.damage ? `${atk.damage}${mod + atk.bonus ? formatModifier(mod + atk.bonus) : ''}` : '',
      };
    }),
  };
}

// ---- Criação de ficha ----

export const STANDARD_ARRAY = [15, 14, 13, 12, 10, 8];

export const POINT_BUY_BUDGET = 27;
const POINT_COST: Record<number, number> = { 8: 0, 9: 1, 10: 2, 11: 3, 12: 4, 13: 5, 14: 7, 15: 9 };

// Retorna o custo total, ou null se algum valor estiver fora de 8-15.
export function pointBuyCost(scores: Record<Ability, number>): number | null {
  let total = 0;
  for (const a of ABILITIES) {
    const cost = POINT_COST[scores[a]];
    if (cost === undefined) return null;
    total += cost;
  }
  return total;
}

export function isStandardArray(scores: Record<Ability, number>): boolean {
  const sorted = ABILITIES.map((a) => scores[a]).sort((x, y) => y - x);
  return sorted.every((v, i) => v === STANDARD_ARRAY[i]);
}

// 4d6 descartando o menor dado.
export function roll4d6DropLowest(rng: () => number = Math.random): number {
  const dice = Array.from({ length: 4 }, () => 1 + Math.floor(rng() * 6)).sort((a, b) => a - b);
  return dice[1] + dice[2] + dice[3];
}

// Antecedente 2024: +2 em um e +1 em outro, ou +1 em três. Nenhum valor passa de 20.
export function validateBackgroundBonus(
  base: Record<Ability, number>,
  bonus: Partial<Record<Ability, number>>,
): string | null {
  const values = Object.values(bonus).filter((v): v is number => !!v).sort();
  const ok =
    (values.length === 2 && values[0] === 1 && values[1] === 2) ||
    (values.length === 3 && values.every((v) => v === 1));
  if (!ok) return 'O antecedente dá +2 e +1, ou +1 em três atributos.';
  for (const a of ABILITIES) {
    if (base[a] + (bonus[a] ?? 0) > 20) return `${a.toUpperCase()} não pode passar de 20.`;
  }
  return null;
}

export function applyBonus(
  base: Record<Ability, number>,
  bonus: Partial<Record<Ability, number>>,
): Record<Ability, number> {
  return Object.fromEntries(ABILITIES.map((a) => [a, base[a] + (bonus[a] ?? 0)])) as Record<Ability, number>;
}

// ---- Bônus de atributo da raça (regras 2014) ----
// Cada vaga é "+amount num atributo de from" (as fixas já vêm escolhidas). Com a
// origem customizada do Tasha (custom) todas as vagas positivas ficam livres.
export interface BonusSlot {
  amount: number;
  from: readonly Ability[];
  fixed?: Ability;
}

export function raceBonusSlots(opt: RaceAbilityOption | undefined, custom: boolean): BonusSlot[] {
  if (!opt) return custom ? [{ amount: 2, from: ABILITIES }, { amount: 1, from: ABILITIES }] : [];
  const fixed = (Object.entries(opt.fixed) as [Ability, number][]).map(([a, amount]): BonusSlot =>
    custom && amount > 0 ? { amount, from: ABILITIES } : { amount, from: [a], fixed: a },
  );
  const choices = opt.choices.map((c): BonusSlot => ({ amount: c.amount, from: custom ? ABILITIES : c.from }));
  return [...fixed, ...choices].sort((a, b) => Number(!!b.fixed) - Number(!!a.fixed) || b.amount - a.amount);
}

// picks[i] é o atributo da vaga i (ignorado nas fixas). Atributos não se repetem.
export function raceBonus(slots: BonusSlot[], picks: (Ability | '')[]): { bonus: Partial<Record<Ability, number>>; missing: number } {
  const bonus: Partial<Record<Ability, number>> = {};
  const used = new Set<Ability>(slots.flatMap((s) => (s.fixed ? [s.fixed] : [])));
  let missing = 0;
  slots.forEach((s, i) => {
    const a = s.fixed ?? picks[i];
    if (!a || !s.from.includes(a) || (!s.fixed && used.has(a))) return void missing++;
    if (!s.fixed) used.add(a);
    bonus[a] = (bonus[a] ?? 0) + s.amount;
  });
  return { bonus, missing };
}

export function validateMaxScores(base: Record<Ability, number>, bonus: Partial<Record<Ability, number>>): string | null {
  for (const a of ABILITIES) if (base[a] + (bonus[a] ?? 0) > 20) return `${ABILITY_ABBR[a]} não pode passar de 20.`;
  return null;
}

// "Mago 3 / Paladino 1"
export function classLabel(c: Pick<CharacterSheet, 'classes'>): string {
  return c.classes
    .map((k) => `${CLASSES[k.classId as ClassId].name}${k.subclass ? ` (${k.subclass})` : ''} ${k.level}`)
    .join(' / ');
}

export const unarmoredAc = (c: CharacterSheet) => 10 + abilityModifier(c.abilities.dex);
