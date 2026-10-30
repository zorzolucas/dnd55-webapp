import type { Attack, CharacterSheet } from './character';
import type { Ability } from './data';
import { attackAbilityFor, itemGear, lookupWeapon, weaponProficient } from './equipment';
import { termEn } from './glossary';
import { spellcastingAbility } from './rules';

// Características e magias que trocam o atributo de ataques com arma (Pacto da Lâmina,
// Guerreiro Maldito, Pronto para a Batalha, Bordão Místico...) e características que o
// jogador usa ou ativa (com usos por descanso e, nas de vincular arma, a arma escolhida).

type Feature = CharacterSheet['features'][number];

const norm = (s: string) => termEn(s).toLowerCase().trim();
const hasFeature = (sheet: CharacterSheet, ...names: string[]) =>
  sheet.features.some((f) => names.includes(norm(f.name)));
const hasSpell = (sheet: CharacterSheet, name: string) =>
  sheet.spellcasting.spells.some((s) => norm(s.name) === name);
const subclass = (sheet: CharacterSheet, classId: string, re: RegExp, level = 1) =>
  sheet.classes.some((k) => k.classId === classId && k.level >= level && re.test(termEn(k.subclass)));
const baseKey = (name: string) =>
  termEn(name.trim())
    .replace(/(^\+\d\s+|,?\s*\+\d$)/, '')
    .toLowerCase()
    .trim();

// Pacto da Lâmina só dá Carisma na 5.5 (na 2014, só o Lâmina Maldita).
const pactOfTheBlade = (sheet: CharacterSheet) => sheet.edition !== '2014' && hasFeature(sheet, 'pact of the blade');

export interface WeaponAbilityOption {
  ability: Ability;
  source: string; // nome em inglês (term() traduz)
  kind: 'feature' | 'spell';
  bind?: boolean; // vale para uma arma escolhida (vínculo), não para todas
}

interface Rule {
  source: string;
  kind: WeaponAbilityOption['kind'];
  bind?: boolean;
  proficient?: boolean; // o vínculo também dá proficiência com a arma
  has(sheet: CharacterSheet): boolean;
  ability(sheet: CharacterSheet): Ability | undefined;
  fits(ctx: WeaponCtx): boolean;
}

interface WeaponCtx {
  sheet: CharacterSheet;
  name: string;
  ranged: boolean;
  props: string[];
  category: string;
  magic: boolean;
}

const castAbility = (sheet: CharacterSheet) => spellcastingAbility(sheet);

export const WEAPON_ABILITY_RULES: Rule[] = [
  {
    // Bruxo 5.5: a arma vinculada (corpo a corpo) usa Carisma e tem proficiência.
    source: 'Pact of the Blade',
    kind: 'feature',
    bind: true,
    proficient: true,
    has: pactOfTheBlade,
    ability: () => 'cha',
    fits: (w) => !w.ranged,
  },
  {
    // Bruxo Lâmina Maldita (XGE): uma arma sem Duas Mãos, ou qualquer arma de pacto.
    source: 'Hex Warrior',
    kind: 'feature',
    bind: true,
    has: (s) => hasFeature(s, 'hex warrior') || subclass(s, 'warlock', /hexblade/i),
    ability: () => 'cha',
    fits: (w) => !w.props.includes('Duas Mãos') || hasFeature(w.sheet, 'pact of the blade'),
  },
  {
    // Artífice Ferreiro de Batalha (TCE e EFA): armas mágicas usam Inteligência.
    source: 'Battle Ready',
    kind: 'feature',
    has: (s) => hasFeature(s, 'battle ready') || subclass(s, 'artificer', /battle smith/i, 3),
    ability: () => 'int',
    fits: (w) => w.magic,
  },
  {
    // Mago Cantor da Lâmina 5.5 (FRHoF): durante a Canção da Lâmina, armas com proficiência.
    source: 'Bladesong',
    kind: 'feature',
    has: (s) =>
      s.edition !== '2014' && (hasFeature(s, 'bladesong') || subclass(s, 'wizard', /bladesing/i, 3)),
    ability: () => 'int',
    fits: (w) => weaponProficient(w.sheet, w.name, { category: w.category, properties: w.props, ranged: w.ranged }),
  },
  {
    // Monge: Destreza nas armas de monge (2014: Espada Curta e simples corpo a corpo sem
    // Duas Mãos nem Pesada; 5.5: simples corpo a corpo e marciais corpo a corpo Leves).
    source: 'Martial Arts',
    kind: 'feature',
    has: (s) => s.classes.some((k) => k.classId === 'monk'),
    ability: () => 'dex',
    fits: (w) =>
      !w.ranged &&
      (w.sheet.edition === '2014'
        ? baseKey(w.name) === 'shortsword' ||
          (w.category === 'simple' && !w.props.includes('Duas Mãos') && !w.props.includes('Pesada'))
        : w.category === 'simple' || w.props.includes('Leve')),
  },
  {
    source: 'Shillelagh',
    kind: 'spell',
    has: (s) => hasSpell(s, 'shillelagh'),
    ability: castAbility,
    fits: (w) => !w.ranged && ['club', 'quarterstaff'].includes(baseKey(w.name)),
  },
  {
    // Golpe Certeiro 5.5: um ataque com a arma usada na conjuração.
    source: 'True Strike',
    kind: 'spell',
    has: (s) => s.edition !== '2014' && hasSpell(s, 'true strike'),
    ability: castAbility,
    fits: () => true,
  },
  {
    source: "Tasha's Otherworldly Guise",
    kind: 'spell',
    has: (s) => hasSpell(s, "tasha's otherworldly guise"),
    ability: castAbility,
    fits: () => true,
  },
];

function weaponCtx(sheet: CharacterSheet, atk: Pick<Attack, 'name' | 'itemId'>): WeaponCtx | undefined {
  const item = atk.itemId ? sheet.inventory.find((x) => x.id === atk.itemId) : undefined;
  const w = item ? itemGear(item, sheet.edition).weapon : lookupWeapon(atk.name, sheet.edition);
  if (!w) return undefined;
  const name = item?.name ?? atk.name;
  const magic =
    !!w.bonus ||
    /\+\d/.test(name) ||
    (!!item && (!!item.attunement || /\b(incomum|rar[oa]|muito rar[oa]|lendári[oa]|artefato|uncommon|rare|legendary|artifact)\b/i.test(item.notes)));
  return { sheet, name, ranged: w.ranged, props: w.properties, category: w.category, magic };
}

// Atributos que a ficha pode usar no ataque além do normal da arma.
export function weaponAbilityOptions(sheet: CharacterSheet, atk: Pick<Attack, 'name' | 'itemId'>): WeaponAbilityOption[] {
  const ctx = weaponCtx(sheet, atk);
  if (!ctx) return [];
  const out: WeaponAbilityOption[] = [];
  for (const r of WEAPON_ABILITY_RULES) {
    if (!r.has(sheet) || !r.fits(ctx)) continue;
    const ability = r.ability(sheet);
    if (ability) out.push({ ability, source: r.source, kind: r.kind, ...(r.bind ? { bind: true } : {}) });
  }
  return out;
}

// Atributo normal do ataque (o da arma: FOR, DES ou o maior com Acuidade).
export function defaultAttackAbility(sheet: CharacterSheet, atk: Pick<Attack, 'name' | 'itemId'>): Ability {
  const item = atk.itemId ? sheet.inventory.find((x) => x.id === atk.itemId) : undefined;
  const w = item ? itemGear(item, sheet.edition).weapon : lookupWeapon(atk.name, sheet.edition);
  return w ? attackAbilityFor(sheet, w) : 'str';
}

// Proficiência normal do ataque, pela arma (sem item conhecido, mantém a marcada).
function attackProficient(sheet: CharacterSheet, atk: Attack): boolean {
  const item = atk.itemId ? sheet.inventory.find((x) => x.id === atk.itemId) : undefined;
  const w = item ? itemGear(item, sheet.edition).weapon : lookupWeapon(atk.name, sheet.edition);
  return w ? weaponProficient(sheet, item?.name ?? atk.name, w) : atk.proficient;
}

// ---- Características usáveis ----

export type Activation = 'action' | 'bonus' | 'reaction' | 'other';

export interface FeatureUsage {
  activation: Activation;
  uses?: number; // usos pelo texto (o jogador pode trocar)
  recharge?: 'short' | 'long';
  bind?: { ability: Ability; source: string; proficient?: boolean }; // vincula uma arma (Pacto da Lâmina, Guerreiro Maldito)
}

const WORDS: Record<string, number> = { once: 1, twice: 2, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, uma: 1, duas: 2, três: 3, quatro: 4, cinco: 5 };
const ABILITY_WORD: Record<string, Ability> = {
  strength: 'str', dexterity: 'dex', constitution: 'con', intelligence: 'int', wisdom: 'wis', charisma: 'cha',
  força: 'str', destreza: 'dex', constituição: 'con', inteligência: 'int', sabedoria: 'wis', carisma: 'cha',
};

const BONUS = /\b(as a|use a|take a|using a|with a|your) bonus action\b|\bação bônus\b/i;
const REACTION = /\b(as a|use your|take a|using your|with your) reaction\b|\b(usar|com) (a |sua )?reação\b/i;
const ACTION = /\b(as an?|use an?|take the|take an?|using an?|with an?) (magic )?action\b|\b(usar|com) (uma |sua )?ação( de magia)?\b/i;
const LIMITED =
  /\b(you can use this feature|you can't use (it|this feature|this trait) again|once you use this|expend a use|number of times equal to|uses? of this feature|times? per|recarrega|vezes igual|não pode usar (essa|esta) característica)/i;
// Sempre usáveis, mesmo sem frase de ativação no texto.
const ALWAYS = new Set(['hex warrior', 'rage', 'bladesong', 'wild shape', 'channel divinity', 'second wind', 'action surge']);

// Usos que vêm da tabela da classe, não do texto: [classe, recarga, usos por nível 5.5, 2014].
const level = (sheet: CharacterSheet, classId: string) =>
  sheet.classes.filter((k) => k.classId === classId).reduce((n, k) => n + k.level, 0);
const steps = (lvl: number, table: [number, number][]) => table.reduce((n, [from, v]) => (lvl >= from ? v : n), 0);
const CLASS_USES: Record<string, [string, 'short' | 'long', [number, number][], [number, number][]]> = {
  rage: ['barbarian', 'long', [[1, 2], [3, 3], [6, 4], [12, 5], [17, 6]], [[1, 2], [3, 3], [6, 4], [12, 5], [17, 6]]],
  'wild shape': ['druid', 'short', [[2, 2], [6, 3], [17, 4]], [[2, 2]]],
};
const CHANNEL_DIVINITY: Record<string, { now: [number, number][]; old: [number, number][] }> = {
  cleric: { now: [[2, 2], [6, 3], [18, 4]], old: [[2, 1], [6, 2], [18, 3]] },
  paladin: { now: [[3, 2], [11, 3]], old: [[3, 1]] },
};

function tableUses(sheet: CharacterSheet, key: string): { uses: number; recharge: 'short' | 'long' } | undefined {
  const old = sheet.edition === '2014';
  const row = CLASS_USES[key];
  if (row) {
    const uses = steps(level(sheet, row[0]), old ? row[3] : row[2]);
    return uses ? { uses, recharge: row[1] } : undefined;
  }
  if (key === 'channel divinity') {
    // Clérigo e Paladino multiclasse: os usos não somam, vale o maior.
    const uses = Math.max(
      0,
      ...Object.entries(CHANNEL_DIVINITY).map(([c, t]) => steps(level(sheet, c), old ? t.old : t.now)),
    );
    return uses ? { uses, recharge: 'short' } : undefined;
  }
  return undefined;
}

// Como (e se) uma característica é usada, lido do texto. undefined: passiva.
export function featureUsage(sheet: CharacterSheet, f: Feature): FeatureUsage | undefined {
  const key = norm(f.name);
  const text = f.description;
  const bindRule = WEAPON_ABILITY_RULES.find((r) => r.bind && norm(r.source) === key && r.has(sheet));
  const bindAbility = bindRule?.ability(sheet);
  const activation: Activation = BONUS.test(text)
    ? 'bonus'
    : ACTION.test(text)
      ? 'action'
      : REACTION.test(text)
        ? 'reaction'
        : 'other';
  const limited = LIMITED.test(text);
  if (f.usable === false) return undefined;
  if (activation === 'other' && !limited && !bindAbility && !ALWAYS.has(key) && !f.usable && !f.uses) return undefined;
  // Bloco de "Spellcasting"/"Pact Magic": magias têm a própria seção.
  if (!f.usable && /^(spellcasting|pact magic|ability score improvement|eldritch invocations|epic boon)$/.test(key)) return undefined;

  const out: FeatureUsage = { activation };
  if (bindAbility && bindRule)
    out.bind = { ability: bindAbility, source: bindRule.source, ...(bindRule.proficient ? { proficient: true } : {}) };
  const rest = /short (or long )?rest|descanso curto/i.test(text) ? 'short' : /long rest|descanso longo/i.test(text) ? 'long' : undefined;
  if (limited && rest) out.recharge = rest;
  const table = tableUses(sheet, key);
  if (table) return { ...out, ...table };
  const byMod = text.match(/number of times equal to (?:your )?(\w+) modifier|vezes igual ao (?:seu )?modificador de (\w+)/i);
  if (byMod) {
    const ab = ABILITY_WORD[(byMod[1] ?? byMod[2]).toLowerCase()];
    if (ab) out.uses = Math.max(1, Math.floor((sheet.abilities[ab] - 10) / 2));
  } else if (limited) {
    const n = text.match(/\b(once|twice|(one|two|three|four|five|six|\d) times)\b(?! (?:your|the|its|that)\b)|\b(uma|duas|três|quatro|cinco|\d) vezes\b/i);
    out.uses = n ? (WORDS[(n[2] ?? n[1] ?? n[3]).toLowerCase()] ?? (Number(n[2] ?? n[3]) || 1)) : 1;
  }
  return out;
}

// Vincula (ou desfaz, com attackId vazio) a arma de uma característica. O ataque vinculado
// passa a usar o atributo dela; o que estava vinculado volta ao atributo normal.
export function bindFeatureWeapon(sheet: CharacterSheet, featureId: string, attackId: string): CharacterSheet {
  const f = sheet.features.find((x) => x.id === featureId);
  if (!f) return sheet;
  const usage = featureUsage(sheet, f);
  const bind = usage?.bind;
  const attacks = sheet.attacks.map((a) => {
    if (a.id === attackId && bind) return { ...a, ability: bind.ability, ...(bind.proficient ? { proficient: true } : {}) };
    if (a.id === f.attackId && a.id !== attackId) {
      const out = { ...a };
      if (a.ability === bind?.ability) out.ability = defaultAttackAbility(sheet, a);
      if (bind?.proficient) out.proficient = attackProficient(sheet, a);
      return out;
    }
    return a;
  });
  const features = sheet.features.map((x) => {
    if (x.id !== featureId) return x;
    const next = { ...x };
    if (attackId) next.attackId = attackId;
    else delete next.attackId;
    return next;
  });
  return { ...sheet, attacks, features };
}
