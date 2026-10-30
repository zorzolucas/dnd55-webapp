import type { CharacterSheet, ItemBonuses } from './character';
import type { RaceAbilityOption } from './catalog5etools';
import { armorEffects, critFormula, effectiveAbilities, itemGear, itemMagic, itemParts, sumParts, type ArmorEffects, type BonusPart } from './equipment';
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
  const con = abilityModifier(effectiveAbilities(c).con);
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
  abilities: Record<Ability, number>; // com os itens (Amuleto da Saúde, Manoplas de Força do Ogro...)
  modifiers: Record<Ability, number>;
  checkBonus: number; // itens que somam em testes de atributo (Pedra da Boa Sorte)
  saves: Record<Ability, { bonus: number; proficient: boolean; disadvantage: boolean }>;
  skills: Record<Skill, { bonus: number; level: 'none' | 'proficient' | 'expertise'; disadvantage: boolean }>;
  checkDisadvantage: Record<Ability, boolean>; // testes de atributo (armadura sem treinamento)
  armorClass: number;
  armor: ArmorEffects;
  initiative: number;
  passivePerception: number;
  passiveInsight: number;
  passiveInvestigation: number;
  spellSaveDc?: number;
  spellAttack?: number;
  spellcastingModifier?: number;
  d20Penalty: number; // Exaustão 2024: -2 por nível em testes de d20 (0 na 2014)
  speed: number; // Exaustão 2024: -5 pés por nível; 2014: metade no nível 2, zero no 5
  exhaustionEffects: string; // resumo dos efeitos da exaustão atual
  carryingCapacity: number;
  attacks: DerivedAttack[];
  breakdown: StatBreakdown;
}

// De onde vem cada valor (as parcelas somam o valor mostrado).
export interface StatBreakdown {
  armorClass: BonusPart[];
  initiative: BonusPart[];
  checks: Record<Ability, BonusPart[]>;
  saves: Record<Ability, BonusPart[]>;
  skills: Record<Skill, BonusPart[]>;
  passives: Record<'perception' | 'insight' | 'investigation', BonusPart[]>;
  spellSaveDc?: BonusPart[];
  spellAttack?: BonusPart[];
  speed: BonusPart[];
}

export interface DerivedAttack {
  id: string;
  toHit: number;
  damage: string; // fórmula com o modificador ("1d8+3"), '' sem dano
  crit: string; // dados dobrados
  versatile: string; // com duas mãos, se a arma for Versátil
  equipped: boolean; // false: arma guardada no inventário
  itemBonus: number; // parte do acerto que vem de itens (+N da arma, braceletes...), fora atk.bonus
  disadvantage: string[]; // motivos (armadura sem treinamento, arma Pesada...)
  hitParts: BonusPart[];
  damageParts: BonusPart[]; // o dado e o que soma nele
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
  // Armadura, escudo e itens equipados (os bônus dos itens vêm em armor.items).
  const armor = armorEffects(c);
  const items = armor.items;
  const pb = proficiencyBonus(level) + items.proficiency;
  const old = c.edition === '2014';
  const d20Penalty = old ? 0 : -2 * c.exhaustion;
  const abilities = effectiveAbilities(c);
  const modifiers = Object.fromEntries(
    ABILITIES.map((a) => [a, abilityModifier(abilities[a])]),
  ) as Record<Ability, number>;

  // Parcelas comuns: atributo sempre aparece (mesmo +0); as outras só quando somam algo.
  const ability = (a: Ability): BonusPart => ({ kind: 'ability', ability: a, n: modifiers[a] });
  const nonzero = (...parts: BonusPart[]) => parts.filter((p) => p.n !== 0);
  const prof = (mult: number): BonusPart[] =>
    nonzero({ kind: mult === 2 ? 'expertise' : 'proficiency', n: pb * mult });
  const exhaustion = nonzero({ kind: 'exhaustion', n: d20Penalty });
  const checkItems = itemParts(items, (b) => b.check);

  // Armadura sem treinamento: desvantagem em testes de d20 de FOR e DES (as duas edições).
  const strDex = (a: Ability) => armor.disadvantageStrDex && (a === 'str' || a === 'dex');
  const checkDisadvantage = Object.fromEntries(ABILITIES.map((a) => [a, strDex(a)])) as Record<Ability, boolean>;
  const checks = Object.fromEntries(ABILITIES.map((a) => [a, [ability(a), ...checkItems, ...exhaustion]])) as Record<Ability, BonusPart[]>;

  const saveProfs = saveProficiencies(c);
  const saveParts = Object.fromEntries(
    ABILITIES.map((a) => [a, [ability(a), ...prof(saveProfs.includes(a) ? 1 : 0), ...itemParts(items, (b) => b.save), ...exhaustion]]),
  ) as Record<Ability, BonusPart[]>;
  const saves = Object.fromEntries(
    ABILITIES.map((a) => [a, { proficient: saveProfs.includes(a), bonus: sumParts(saveParts[a]), disadvantage: strDex(a) }]),
  ) as DerivedStats['saves'];

  const skillParts = Object.fromEntries(
    SKILL_KEYS.map((s) => [s, [ability(SKILLS[s].ability), ...prof(profMultiplier[c.skills[s] ?? 'none']), ...checkItems, ...exhaustion]]),
  ) as Record<Skill, BonusPart[]>;
  const skills = Object.fromEntries(
    SKILL_KEYS.map((s) => {
      const disadvantage = strDex(SKILLS[s].ability) || (s === 'stealth' && armor.stealthDisadvantage);
      return [s, { bonus: sumParts(skillParts[s]), level: c.skills[s] ?? 'none', disadvantage }];
    }),
  ) as DerivedStats['skills'];

  // Passivas não são testes de d20, então não sofrem a penalidade de exaustão.
  const passiveParts = (s: Skill): BonusPart[] => [{ kind: 'base', n: 10 }, ...skillParts[s].filter((p) => p.kind !== 'exhaustion')];
  const passives = { perception: passiveParts('perception'), insight: passiveParts('insight'), investigation: passiveParts('investigation') };

  const initiative = [ability('dex'), ...nonzero({ kind: 'manual', n: c.initiativeBonus }), ...checkItems, ...exhaustion];

  const castAbility = spellcastingAbility(c);
  const spellSaveDc: BonusPart[] | undefined = castAbility && [
    { kind: 'base', n: 8 },
    ability(castAbility),
    ...prof(1),
    ...itemParts(items, (b) => b.spellDc),
  ];
  const spellAttack: BonusPart[] | undefined = castAbility && [
    ability(castAbility),
    ...prof(1),
    ...itemParts(items, (b) => b.spellAttack),
    ...exhaustion,
  ];

  // Deslocamento: armadura pesada sem FOR; exaustão 2024 tira 5 pés por nível, a 2014 corta
  // pela metade no nível 2 e zera no 5.
  const speedParts: BonusPart[] = [{ kind: 'base', n: c.speed }, ...nonzero({ kind: 'heavyArmor', n: -armor.speedPenalty })];
  const moving = Math.max(0, c.speed - armor.speedPenalty);
  const tired = old ? (c.exhaustion >= 5 ? 0 : c.exhaustion >= 2 ? Math.floor(moving / 2) : moving) : Math.max(0, moving - 5 * c.exhaustion);
  speedParts.push(...nonzero({ kind: 'exhaustion', n: tired - sumParts(speedParts) }));

  const acParts: BonusPart[] = c.acMode === 'auto' ? armor.parts : [{ kind: 'typed', n: c.armorClass }];

  return {
    level,
    proficiencyBonus: pb,
    abilities,
    modifiers,
    checkBonus: items.check,
    saves,
    skills,
    checkDisadvantage,
    armorClass: c.acMode === 'auto' ? armor.armorClass : c.armorClass,
    armor,
    initiative: sumParts(initiative),
    passivePerception: sumParts(passives.perception),
    passiveInsight: sumParts(passives.insight),
    passiveInvestigation: sumParts(passives.investigation),
    spellSaveDc: spellSaveDc && sumParts(spellSaveDc),
    spellAttack: spellAttack && sumParts(spellAttack),
    spellcastingModifier: castAbility ? modifiers[castAbility] : undefined,
    d20Penalty,
    speed: tired,
    exhaustionEffects: exhaustionEffects(c),
    carryingCapacity: abilities.str * 15 * (c.size === 'Large' ? 2 : c.size === 'Tiny' ? 0.5 : 1),
    attacks: c.attacks.map((atk) => {
      const item = atk.itemId ? c.inventory.find((x) => x.id === atk.itemId) : undefined;
      const weapon = item && itemGear(item, c.edition).weapon;
      // +N da própria arma (sintonizada, se pedir) e itens como os Braceletes de Arquearia.
      const own = atk.itemBonus && item && weapon?.bonus && (!itemMagic(item).attunement || item.attuned) ? weapon.bonus : 0;
      // Bônus de itens para armas (os "só à distância" só nas armas à distância).
      const weaponItems = (pick: (b: ItemBonuses) => number | undefined) =>
        weapon ? itemParts(items, (b) => (b.rangedOnly && !weapon.ranged ? 0 : pick(b))) : [];
      const shared: BonusPart[] = nonzero({ kind: 'manual', n: atk.bonus }, { kind: 'magic', n: own, name: item?.name });
      const hitItems = weaponItems((b) => b.weaponAttack);
      const dmgItems = weaponItems((b) => b.weaponDamage);
      const hitParts = [ability(atk.ability), ...prof(atk.proficient ? 1 : 0), ...shared, ...hitItems, ...exhaustion];
      const dmgBonus = [ability(atk.ability), ...shared, ...dmgItems];
      const flat = sumParts(dmgBonus);
      const withMod = (dice: string) => (dice ? `${dice}${flat ? formatModifier(flat) : ''}` : '');
      const damage = withMod(atk.damage);
      const disadvantage: string[] = [];
      if (strDex(atk.ability)) disadvantage.push('armadura sem treinamento');
      // Propriedade Pesada: 5.5 pede FOR 13 (corpo a corpo) ou DES 13 (distância); 2014, criaturas Pequenas.
      if (weapon?.properties.includes('Pesada')) {
        if (old ? c.size === 'Small' || c.size === 'Tiny' : abilities[weapon.ranged ? 'dex' : 'str'] < 13)
          disadvantage.push('arma Pesada');
      }
      return {
        id: atk.id,
        toHit: sumParts(hitParts),
        damage,
        crit: critFormula(damage),
        versatile: weapon?.versatile ? withMod(weapon.versatile) : '',
        equipped: item ? item.equipped : true,
        itemBonus: own + sumParts(hitItems),
        disadvantage,
        hitParts,
        damageParts: atk.damage ? [{ kind: 'dice', n: 0, dice: atk.damage }, ...dmgBonus] : [],
      };
    }),
    breakdown: {
      armorClass: acParts,
      initiative,
      checks,
      saves: saveParts,
      skills: skillParts,
      passives,
      spellSaveDc,
      spellAttack,
      speed: speedParts,
    },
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
