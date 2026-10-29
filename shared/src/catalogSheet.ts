import type {
  CatalogBackground,
  CatalogClass,
  CatalogClassDetail,
  CatalogFeat,
  CatalogItem,
  CatalogOptionalFeature,
  CatalogSpecies,
  CatalogSpell,
  CatalogSubclass,
  EquipmentItem,
  SpellListExtra,
} from './catalog5etools';
import { catalogKey, contentVisible, editionMode } from './catalog5etools';
import type { CharacterSheet } from './character';
import { CLASSES, type Ability } from './data';
import { multiclassSlots } from './multiclass';
import { weaponAttack, withDerivedAc } from './equipment';
import { abilityModifier } from './rules';

// Aplica as escolhas feitas com o catálogo do 5etools numa ficha já montada pelo
// assistente (atributos, perícias e proficiências já preenchidos).

export interface CatalogChoices {
  cls: CatalogClass;
  detail?: CatalogClassDetail;
  subclass?: CatalogSubclass;
  level: number;
  // Multiclasse: as outras classes, cada uma com o seu nível.
  extraClasses?: { cls: CatalogClass; detail?: CatalogClassDetail; subclass?: CatalogSubclass; level: number }[];
  species?: CatalogSpecies;
  background?: CatalogBackground;
  originFeat?: CatalogFeat;
  originFeatName?: string; // ex.: "Magic Initiate (Wizard)"
  feats: { pick: string; feat: CatalogFeat }[];
  optional: { pick: string; feature: CatalogOptionalFeature }[];
  spells: CatalogSpell[];
  alwaysPrepared: CatalogSpell[]; // magias da subclasse
  grantedSpells?: { spell: CatalogSpell; note: string }[]; // de talentos e da espécie
  equipment: EquipmentItem[];
  gp: number;
  masteries: string[];
}

export interface SpellcastingAtLevel {
  ability?: Ability;
  cantrips: number;
  spells: number;
  slots: number[]; // 9 círculos
  maxLevel: number;
  listClass?: string; // lista de magias usada ("Wizard|XPHB")
}

// scores: atributos, para as classes 2014 que preparam nível ÷ n + modificador.
export function catalogSpellcasting(
  cls: CatalogClass,
  subclass: CatalogSubclass | undefined,
  level: number,
  scores?: Partial<Record<Ability, number>>,
): SpellcastingAtLevel | undefined {
  const own = cls.spellcasting?.progression ? cls.spellcasting : undefined;
  const sc = own ?? subclass?.spellcasting;
  if (!sc) return undefined;
  const i = Math.min(20, Math.max(1, level)) - 1;
  const slots = Array.from({ length: 9 }, (_, k) => sc.slots?.[i]?.[k] ?? 0);
  const pact = sc.pact?.[i];
  if (pact && pact.level >= 1) slots[pact.level - 1] = pact.slots;
  const maxLevel = slots.reduce((m, n, k) => (n > 0 ? k + 1 : m), 0);
  const prepared =
    sc.preparedDivisor && sc.ability && maxLevel > 0
      ? Math.max(1, Math.floor((i + 1) / sc.preparedDivisor) + abilityModifier(scores?.[sc.ability] ?? 10))
      : 0;
  return {
    ability: sc.ability,
    cantrips: sc.cantrips?.[i] ?? 0,
    spells: sc.spells?.[i] ?? prepared,
    slots,
    maxLevel,
    // Subclasse conjuradora: a lista que ela expande inteira (Cavaleiro Arcano e
    // Trapaceiro Arcano usam a do Mago; o Guerreiro das Artes Místicas, a do Feiticeiro).
    listClass: own ? catalogKey(cls) : `${subclassListName(subclass)}|${cls.legacy ? 'PHB' : 'XPHB'}`,
  };
}

const baseListExtra = (e: SpellListExtra) =>
  !e.count && !e.names.length && !e.schools.length && !e.sources.length && e.classes.length === 1;

function subclassListName(sub: CatalogSubclass | undefined) {
  const e = sub?.spellAccess?.[0]?.extras.find(baseListExtra);
  return e ? e.classes[0].replace(/^./, (c) => c.toUpperCase()) : 'Wizard';
}

// Listas de magias que as classes da ficha liberam no nível atual: a lista de cada
// classe (ou da subclasse, como o Cavaleiro Arcano) até o círculo que ela alcança,
// com o que a classe e a subclasse acrescentam (listas expandidas, Segredos Mágicos).
// Classe ou subclasse fora do catálogo (digitada à mão) não libera lista.
export interface SheetSpellList {
  listClass: string; // "Wizard|XPHB"
  maxLevel: number;
  cantrips: number; // truques que a classe conhece no nível
  spells: number; // magias preparadas (ou conhecidas, nas classes 2014 que conhecem)
  schools?: string[]; // magias de 1º círculo ou mais da lista só destas escolas (2014)
  freeSchool?: number; // ... menos estas, de qualquer escola
  extras?: SpellListExtra[]; // já no nível da classe
}

type ListClassEntry = { classId: string; subclass: string; level: number; spellOption?: string };

type SpellAccessList = CatalogClass['spellAccess'];

// Acesso de uma classe (do catálogo) no nível: usado na ficha pronta e na criação.
// option: a opção de magias da subclasse (Gênio: Dao, Djinni...); sem ela, todas valem.
export function spellListFor(
  cls: CatalogClass,
  sub: CatalogSubclass | undefined,
  level: number,
  scores?: Partial<Record<Ability, number>>,
  option?: string,
): SheetSpellList | undefined {
  const sc = catalogSpellcasting(cls, sub, level, scores);
  if (!sc?.listClass) return undefined;
  const out: SheetSpellList = { listClass: sc.listClass, maxLevel: sc.maxLevel, cantrips: sc.cantrips, spells: sc.spells };
  const listName = sc.listClass.split('|')[0].toLowerCase();
  // Sem opção escolhida, vale a união das opções; o que se repete entre elas (as cinco
  // Afinidades da Alma Divina têm a mesma lista) entra uma vez.
  const opts = (o: SpellAccessList) => {
    const chosen = o?.filter((x) => x.name === option);
    const keys = new Set<string>();
    return (chosen?.length ? chosen : (o ?? [])).flatMap((x) => {
      const n = new Map<string, number>();
      return x.extras.filter((e) => {
        const k = JSON.stringify(e);
        n.set(k, (n.get(k) ?? 0) + 1);
        const key = `${k}#${n.get(k)}`;
        return !keys.has(key) && !!keys.add(key);
      });
    });
  };
  const extras = [...opts(cls.spellAccess), ...opts(sub?.spellAccess)].filter(
    (e) => e.atLevel <= level && !(baseListExtra(e) && e.classes[0] === listName),
  );
  if (extras.length) out.extras = extras;
  if (sub?.schoolLimit) {
    out.schools = sub.schoolLimit.schools;
    out.freeSchool = sub.schoolLimit.freeAt.filter((l) => l <= level).length;
  }
  return out;
}
export function sheetSpellLists(
  sheet: Pick<CharacterSheet, 'edition' | 'abilities'> & { classes: ListClassEntry[] },
  classes: CatalogClass[],
): SheetSpellList[] {
  const mode = editionMode(sheet.edition ?? '55', sheet.edition !== '2014');
  const lc = (x: string) => x.trim().toLowerCase();
  return sheet.classes.flatMap((k) => {
    const options = classes.filter((c) => c.classId === k.classId);
    const cls =
      options.find((c) => contentVisible(c, editionMode(sheet.edition ?? '55'))) ??
      options.find((c) => contentVisible(c, mode));
    if (!cls) return [];
    const subs = k.subclass ? cls.subclasses.filter((x) => [lc(x.name), lc(x.shortName)].includes(lc(k.subclass))) : [];
    const sub = subs.find((x) => contentVisible(x, mode)) ?? subs[0];
    const l = spellListFor(cls, sub, k.level, sheet.abilities, k.spellOption);
    return l ? [l] : [];
  });
}

type SpellLike = Pick<CatalogSpell, 'name' | 'classes' | 'level' | 'school' | 'source'>;

const circleOk = (s: SpellLike, l: SheetSpellList) => (s.level === 0 ? l.cantrips > 0 : s.level <= l.maxLevel);
const onClassList = (s: SpellLike, l: SheetSpellList) => s.classes.includes(l.listClass);

export const extraMatches = (s: SpellLike, e: SpellListExtra) =>
  (!e.names.length || e.names.includes(s.name.toLowerCase())) &&
  (!e.levels.length || e.levels.includes(s.level)) &&
  (!e.classes.length || s.classes.some((c) => e.classes.includes(c.split('|')[0].toLowerCase()))) &&
  (!e.schools.length || e.schools.includes(s.school)) &&
  (!e.sources.length || e.sources.includes(s.source.toUpperCase()));

// Na lista (sem gastar escolha limitada)?
const inList = (s: SpellLike, l: SheetSpellList) =>
  circleOk(s, l) &&
  ((onClassList(s, l) && (s.level === 0 || !l.schools || l.schools.includes(s.school))) ||
    (l.extras ?? []).some((e) => !e.count && extraMatches(s, e)));

// Magia da lista de alguma classe da ficha, num círculo que ela já alcança.
export const spellOnSheetLists = (s: SpellLike, lists: SheetSpellList[]) => lists.some((l) => inList(s, l));

// Escolhas limitadas fora da lista: magias de qualquer escola do Cavaleiro Arcano 2014,
// Segredos Mágicos 2014 (qualquer lista), truques de Mago do Domínio Arcano.
function limitedPicks(lists: SheetSpellList[]) {
  return lists.flatMap((l) => [
    ...(l.freeSchool
      ? [{ count: l.freeSchool, match: (s: SpellLike) => s.level > 0 && circleOk(s, l) && onClassList(s, l) }]
      : []),
    ...(l.extras ?? [])
      .filter((e) => e.count)
      .map((e) => ({ count: e.count!, match: (s: SpellLike) => circleOk(s, l) && extraMatches(s, e) })),
  ]);
}

// Acesso de cada magia, descontando as escolhas limitadas que as já escolhidas usam:
// "list" (na lista), "pick" (fora dela, ainda cabe numa escolha), "full" (cabia, mas as
// escolhas acabaram) ou undefined (fora de tudo).
export type SpellAccess = 'list' | 'pick' | 'full' | undefined;
export function spellAccess(lists: SheetSpellList[], chosen: SpellLike[]): (s: SpellLike) => SpellAccess {
  const picks = limitedPicks(lists).map((p) => ({ ...p, left: p.count }));
  for (const s of chosen) {
    if (spellOnSheetLists(s, lists)) continue;
    const p = picks.find((x) => x.left > 0 && x.match(s));
    if (p) p.left--;
  }
  return (s) => {
    if (spellOnSheetLists(s, lists)) return 'list';
    const m = picks.filter((p) => p.match(s));
    if (!m.length) return undefined;
    return m.some((p) => p.left > 0) ? 'pick' : 'full';
  };
}

// A magia conta no limite da classe? As que vêm da espécie, de talentos ou da subclasse
// (sempre preparada) levam a origem nas notas; as escolhidas da classe só têm
// Concentração/Ritual (ou nada).
const CLASS_NOTES = new Set(['', 'Concentração', 'Ritual']);
export const countsForClass = (sp: { notes: string }) =>
  sp.notes.split(' · ').every((n) => CLASS_NOTES.has(n.trim()));

const uid = () =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : Math.random().toString(36).slice(2);

// Traços de espécie que já viram campos da ficha ou são só descritivos.
const SKIP_TRAITS = /^(age|alignment|size|speed|languages?|creature type)$/i;

// Magia do catálogo no formato da ficha (também usada ao acrescentar magias na ficha pronta).
export function spellToSheet(s: CatalogSpell, notes = '') {
  return {
    id: uid(),
    name: s.name.slice(0, 80),
    level: s.level,
    prepared: s.level > 0,
    notes: [notes, s.concentration ? 'Concentração' : '', s.ritual ? 'Ritual' : ''].filter(Boolean).join(' · ').slice(0, 500),
    source: s.source.slice(0, 20),
    school: s.school.slice(0, 30),
    castingTime: s.castingTime.slice(0, 300),
    range: s.range.slice(0, 120),
    components: s.components.slice(0, 300),
    duration: s.duration.slice(0, 120),
    description: s.text.slice(0, 12000),
    ...(s.attack ? { attack: s.attack } : {}),
    ...(s.save ? { save: s.save } : {}),
    ...(s.damage ? { damage: s.damage.slice(0, 40) } : {}),
    ...(s.damageType ? { damageType: s.damageType.slice(0, 30) } : {}),
    ...(s.upcast ? { upcast: s.upcast.slice(0, 20) } : {}),
  };
}

export type GearFields = Pick<CharacterSheet['inventory'][number], 'armor' | 'weapon' | 'bonuses' | 'attunement'>;

// Dados de arma, armadura e bônus mágicos do catálogo no formato do inventário da ficha.
export function itemGearFields(it: Pick<EquipmentItem, 'armor' | 'weapon' | 'bonuses' | 'attunement'>): GearFields {
  const out: GearFields = {};
  if (it.armor) out.armor = { ...it.armor };
  if (it.bonuses) out.bonuses = structuredClone(it.bonuses);
  if (it.attunement) out.attunement = true;
  if (it.weapon) {
    const w = it.weapon;
    out.weapon = {
      damage: w.damage.slice(0, 40),
      damageType: w.damageType.slice(0, 30),
      ...(w.versatile ? { versatile: w.versatile.slice(0, 40) } : {}),
      ranged: w.ranged,
      finesse: w.finesse,
      category: w.category.slice(0, 20),
      mastery: w.mastery.slice(0, 30),
      properties: w.properties.slice(0, 12).map((p) => p.slice(0, 40)),
      ...(w.bonus ? { bonus: w.bonus } : {}),
    };
  }
  return out;
}

export function itemToEquipment(item: CatalogItem, quantity = 1): EquipmentItem {
  return {
    name: item.name,
    quantity,
    weight: item.weight,
    value: item.value,
    weapon: item.weapon,
    armor: item.armor,
    bonuses: item.bonuses,
    attunement: item.attunement,
    notes: [item.notes, item.rarity, item.attunement ? 'requer sintonização' : ''].filter(Boolean).join('; '),
  };
}

export function applyCatalogChoices(sheet: CharacterSheet, c: CatalogChoices): CharacterSheet {
  const out: CharacterSheet = structuredClone(sheet);
  const features: CharacterSheet['features'] = [];
  const add = (name: string, source: string, description: string) =>
    features.push({ id: uid(), name: name.slice(0, 80), source: source.slice(0, 60), description: description.slice(0, 20000) });

  if (c.species) {
    if (c.species.size.length) {
      const size = c.species.size.includes(out.size) ? out.size : c.species.size.includes('Medium') ? 'Medium' : c.species.size[0];
      if (['Tiny', 'Small', 'Medium', 'Large'].includes(size)) out.size = size as CharacterSheet['size'];
    }
    out.speed = c.species.speed;
    for (const t of c.species.traits) if (!SKIP_TRAITS.test(t.name)) add(t.name, `Espécie: ${c.species.name}`, t.text);
  }

  if (c.background) for (const t of c.background.traits) add(t.name, `Antecedente: ${c.background.name}`, t.text);

  if (c.originFeat) {
    out.originFeat = (c.originFeatName || c.originFeat.name).slice(0, 80);
    add(out.originFeat, 'Talento de origem', c.originFeat.text);
  }

  // Características repetidas (ex.: Aumento de Atributo nos níveis 4, 8, 12) entram uma vez.
  const classes = [{ cls: c.cls, detail: c.detail, subclass: c.subclass, level: c.level }, ...(c.extraClasses ?? [])];
  for (const k of classes) {
    const seen = new Set<string>();
    const once = (name: string) => !seen.has(name) && !!seen.add(name);
    for (const f of k.detail?.features ?? [])
      if (f.level <= k.level && once(f.name)) add(f.name, `${CLASSES[k.cls.classId].name} ${f.level}`, f.text);
    const sub = k.subclass && k.detail?.subclasses[catalogKey(k.subclass)];
    if (k.subclass && sub)
      for (const f of sub.features) if (f.level <= k.level && once(`sub:${f.name}`)) add(f.name, `${k.subclass.name} ${f.level}`, f.text);
  }

  for (const { pick, feat } of c.feats) add(feat.name, pick, feat.text);
  for (const { pick, feature } of c.optional) add(feature.name, pick, feature.text);
  out.features = [...out.features, ...features];

  const sc = catalogSpellcasting(c.cls, c.subclass, c.level);
  if (sc) {
    out.spellcasting.slots = sc.slots.map((max) => ({ max, used: 0 }));
    if (sc.ability && !c.cls.spellcasting?.progression) out.spellcasting.ability = sc.ability;
  }
  if (c.extraClasses?.length) {
    // Espaços pela tabela do conjurador multiclasse; Magia de Pacto soma à parte.
    const slots = multiclassSlots(classes);
    for (const k of classes) {
      const pact = k.cls.spellcasting?.pact?.[Math.min(20, k.level) - 1];
      if (pact && pact.level >= 1) slots[pact.level - 1] += pact.slots;
    }
    out.spellcasting.slots = slots.map((max) => ({ max, used: 0 }));
    if (!out.spellcasting.ability)
      out.spellcasting.ability = classes.map((k) => catalogSpellcasting(k.cls, k.subclass, k.level)?.ability).find(Boolean);
  }
  const spells = [
    ...c.alwaysPrepared.map((s) => spellToSheet(s, 'Sempre preparada')),
    ...c.spells.filter((s) => !c.alwaysPrepared.some((a) => a.name === s.name)).map((s) => spellToSheet(s)),
  ];
  for (const g of c.grantedSpells ?? [])
    if (!spells.some((x) => x.name === g.spell.name.slice(0, 80))) spells.push({ ...spellToSheet(g.spell, g.note), prepared: true });
  out.spellcasting.spells = [...out.spellcasting.spells, ...spells];

  out.weaponMasteries = c.masteries.slice(0, 12);

  // Equipamento: itens iguais somam, armas ficam equipadas e viram ataques, e a
  // melhor armadura com treinamento (e o escudo) ficam vestidos; a CA passa a ser calculada.
  const inv = new Map<string, CharacterSheet['inventory'][number]>();
  for (const it of c.equipment) {
    const prev = inv.get(it.name);
    if (prev) prev.quantity += it.quantity;
    else
      inv.set(it.name, {
        id: uid(),
        name: it.name.slice(0, 80),
        quantity: it.quantity,
        weight: it.weight ?? 0,
        equipped: !!it.weapon,
        attuned: false,
        notes: (it.notes ?? '').slice(0, 500),
        ...itemGearFields(it),
      });
  }
  const dex = abilityModifier(out.abilities.dex);
  const wearable = [...inv.values()].filter((x) => x.armor && x.armor.kind !== 'shield' && out.armorTraining[x.armor.kind]);
  const acOf = (a: NonNullable<CharacterSheet['inventory'][number]['armor']>) =>
    a.ac + (a.kind === 'light' ? dex : a.kind === 'medium' ? Math.min(dex, 2) : 0);
  const best = wearable.sort((x, y) => acOf(y.armor!) - acOf(x.armor!))[0];
  if (best) best.equipped = true;
  const shield = [...inv.values()].find((x) => x.armor?.kind === 'shield');
  if (shield && out.armorTraining.shields) shield.equipped = true;
  out.inventory = [...out.inventory, ...inv.values()];
  out.currency = { ...out.currency, gp: out.currency.gp + Math.floor(c.gp) };

  const masteries = new Set(c.masteries);
  const withMasteries = { ...out, weaponMasteries: [...masteries], weaponProficiencies: out.weaponProficiencies || c.cls.weapons };
  const attacks = new Map<string, CharacterSheet['attacks'][number]>();
  for (const it of inv.values()) {
    if (!it.weapon || attacks.has(it.name)) continue;
    attacks.set(it.name, weaponAttack(withMasteries, it, it.weapon));
  }
  out.attacks = [...out.attacks, ...attacks.values()];
  out.acMode = 'auto';
  return withDerivedAc(out);
}
