import type { AbilityGrant, CatalogSpell, SpellGrantChoice, SpellGrantOption } from './catalog5etools';
import { catalogKey } from './catalog5etools';
import type { Ability } from './data';

// Escolhas próprias de um talento ou espécie: qual opção (Magic Initiate: Cleric,
// Druid ou Wizard; linhagem do Elfo), o atributo de conjuração, as magias de cada
// escolha e os aumentos de atributo.

export interface FeatChoiceState {
  option?: number;
  ability?: Ability; // atributo de conjuração
  spells?: Record<number, string[]>; // índice da escolha → catalogKey das magias
  alt?: number; // alternativa de aumento de atributo
  abilities?: Ability[];
}

export interface GrantedSpell {
  spell: CatalogSpell;
  note: string;
}

const lc = (s: string) => s.toLowerCase();

export function spellChoiceOptions(c: SpellGrantChoice, spells: CatalogSpell[]): CatalogSpell[] {
  return spells.filter(
    (s) =>
      (!c.levels.length || c.levels.includes(s.level)) &&
      (!c.classes.length || s.classes.some((k) => c.classes.includes(lc(k.split('|')[0])))) &&
      (!c.ritual || s.ritual) &&
      (!c.schools.length || c.schools.some((x) => lc(s.school).startsWith(lc(SCHOOLS[x] ?? x)))),
  );
}

const SCHOOLS: Record<string, string> = {
  A: 'abj',
  C: 'conj',
  D: 'adiv',
  E: 'encant',
  V: 'evoc',
  I: 'ilus',
  N: 'necro',
  T: 'trans',
};

// Opção já definida (só uma, ou a escolhida).
export const grantOption = (opts: SpellGrantOption[] | undefined, state: FeatChoiceState | undefined) =>
  opts?.length === 1 ? opts[0] : opts?.[state?.option ?? -1];

export function resolveSpellGrant(
  opts: SpellGrantOption[] | undefined,
  state: FeatChoiceState | undefined,
  spells: CatalogSpell[],
  level: number,
  label: string,
): { spells: GrantedSpell[]; missing: number; ability?: Ability } {
  if (!opts?.length) return { spells: [], missing: 0 };
  const opt = grantOption(opts, state);
  if (!opt) return { spells: [], missing: 1 };
  const out: GrantedSpell[] = [];
  let missing = 0;
  const ability = opt.ability ?? (opt.abilityChoice.length ? state?.ability : undefined);
  if (opt.abilityChoice.length && !ability) missing++;
  const tag = (note: string) => [label, note].filter(Boolean).join(' · ');
  for (const f of opt.fixed) {
    if (f.atLevel > level) continue;
    const all = spells.filter((s) => lc(s.name) === f.name);
    const spell = all.find((s) => !s.legacy) ?? all[0];
    if (spell) out.push({ spell, note: tag(f.note) });
  }
  opt.choices.forEach((c, i) => {
    if (c.atLevel > level) return;
    const allowed = spellChoiceOptions(c, spells);
    const chosen = (state?.spells?.[i] ?? [])
      .map((k) => allowed.find((s) => catalogKey(s) === k))
      .filter((s): s is CatalogSpell => !!s)
      .slice(0, c.count);
    missing += c.count - chosen.length;
    for (const spell of chosen) out.push({ spell, note: tag(c.note) });
  });
  return { spells: out, missing, ability };
}

export function resolveAbilityGrant(
  alts: AbilityGrant[] | undefined,
  state: FeatChoiceState | undefined,
): { bonus: Partial<Record<Ability, number>>; missing: number; chosen: Ability[]; max: number } {
  if (!alts?.length) return { bonus: {}, missing: 0, chosen: [], max: 20 };
  const a = alts[Math.min(state?.alt ?? 0, alts.length - 1)];
  const bonus: Partial<Record<Ability, number>> = { ...a.fixed };
  const chosen: Ability[] = [];
  if (a.choose)
    for (const ab of state?.abilities ?? []) {
      if (chosen.length >= a.choose.count) break;
      if (!a.choose.from.includes(ab) || chosen.includes(ab)) continue;
      chosen.push(ab);
      bonus[ab] = (bonus[ab] ?? 0) + a.choose.amount;
    }
  return { bonus, missing: a.choose ? a.choose.count - chosen.length : 0, chosen, max: a.max };
}
