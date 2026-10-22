import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ABILITIES,
  ABILITY_ABBR,
  ABILITY_NAMES,
  BACKGROUNDS,
  BACKGROUND_SKILLS,
  CLASS_SKILL_CHOICES,
  CLASSES,
  CLASS_IDS,
  POINT_BUY_BUDGET,
  SKILLS,
  SKILL_KEYS,
  SPECIES,
  MULTICLASS_PROFICIENCIES,
  SPECIES_SKILL_CHOICES,
  STANDARD_ARRAY,
  abilityModifier,
  allocateSkills,
  exclusiveGroup,
  meetsMulticlass,
  meetsRequirements,
  multiclassSkillChoice,
  applyBonus,
  applyCatalogChoices,
  catalogKey,
  catalogSpellcasting,
  contentVisible,
  deriveStats,
  formatModifier,
  itemToEquipment,
  newCharacterSheet,
  pointBuyCost,
  roll4d6DropLowest,
  suggestedMaxHp,
  unarmoredAc,
  validateBackgroundBonus,
  type Ability,
  type CatalogBackground,
  type CatalogClass,
  type CatalogFeat,
  type CatalogOptionalFeature,
  type CatalogPick,
  type CatalogSpecies,
  type CatalogSpell,
  type CatalogSubclass,
  type CatalogClassDetail,
  type RequirementContext,
  type CharacterDto,
  type CharacterSheet,
  type ClassId,
  type ContentMode,
  type EquipmentItem,
  type EquipmentOption,
  type ResolvedSkillSource,
  type Skill,
  type SkillPicks,
  type SkillSource,
} from '@dnd55/shared';
import { CatalogList, CompatNotes, ContentModePills, RulesText, SourceTag } from '../components/CatalogList';
import { SectionHead, Tile } from '../components/ui';
import { api } from '../lib/api';
import { useCharacterCatalog, useClassDetail, useClassDetails, useItemCatalog, useSpellCatalog } from '../lib/catalog';

// Assistente que segue o fluxo de criação do PHB 2024 (docs/criacao-de-ficha.md).
// Etapas navegáveis em qualquer ordem, com prévia da ficha e pendências ao lado.
// Com o catálogo do 5etools no servidor, as listas vêm de todos os livros
// (classes, subclasses, espécies, antecedentes, talentos, magias e itens) e o
// texto das regras vai para a ficha; sem ele, valem as listas do SRD.

type Method = 'standardArray' | 'pointBuy' | 'roll' | 'manual';
type Scores = Record<Ability, number>;
type Step = 'identity' | 'class' | 'abilities' | 'prof' | 'magic' | 'equip' | 'review';
const STEP_LABELS: Record<Step, string> = {
  identity: 'Identidade',
  class: 'Classe',
  abilities: 'Atributos + Antecedente',
  prof: 'Proficiências',
  magic: 'Talentos e magias',
  equip: 'Equipamento',
  review: 'Revisão',
};
const filled = (v: number): Scores => Object.fromEntries(ABILITIES.map((a) => [a, v])) as Scores;

const ALIGNMENTS = [
  'Leal e Bom',
  'Neutro e Bom',
  'Caótico e Bom',
  'Leal e Neutro',
  'Neutro',
  'Caótico e Neutro',
  'Leal e Mau',
  'Neutro e Mau',
  'Caótico e Mau',
];

const CLASS_BLURB: Record<ClassId, [string, string]> = {
  barbarian: ['🪓', 'Fúria e resistência na linha de frente.'],
  bard: ['🎵', 'Inspira aliados e resolve tudo com palavras e magia.'],
  cleric: ['✨', 'Canaliza o poder divino para curar e proteger.'],
  druid: ['🌿', 'Magia primal e a Forma Selvagem.'],
  fighter: ['⚔️', 'Mestre das armas, versátil em qualquer combate.'],
  monk: ['👊', 'Golpes rápidos movidos por disciplina interior.'],
  paladin: ['🛡️', 'Juramento sagrado, armadura pesada e Golpe Divino.'],
  ranger: ['🏹', 'Explorador e caçador com magia da natureza.'],
  rogue: ['🗝️', 'Furtividade, perícias e Ataque Furtivo.'],
  sorcerer: ['🔥', 'Magia inata moldada com Metamagia.'],
  warlock: ['👁️', 'Pacto com um patrono e Invocações Místicas.'],
  wizard: ['📖', 'Grimório vasto e o maior repertório de magias.'],
  artificer: ['⚙️', 'Inventor que infunde itens com magia.'],
};

const SIZE_NAMES: Record<string, string> = { Tiny: 'Minúsculo', Small: 'Pequeno', Medium: 'Médio', Large: 'Grande' };

interface Pending {
  text: string;
  step: Step;
  blocking: boolean;
}

const joinText = (...parts: (string | undefined)[]) => parts.filter(Boolean).join(', ');
const atLevel = (counts: number[] | undefined, level: number) => counts?.[Math.min(20, level) - 1] ?? 0;

// Talentos com categoria "FS:P" (estilos só do paladino) entram na escolha "FS".
const featMatches = (f: CatalogFeat, cats: string[]) =>
  cats.some((c) => f.category === c || (c !== '' && f.category.startsWith(`${c}:`)));

interface ClassEntry {
  key: string;
  cls: CatalogClass;
  subclass?: CatalogSubclass;
  level: number;
  detail?: CatalogClassDetail;
}

// Uma escolha de talento ou opção de classe, já com o nível da classe que a dá.
interface ActivePick {
  key: string;
  label: string;
  pick: CatalogPick;
  count: number;
}

const lc = (s: string) => s.toLowerCase();

function toggle(list: string[], key: string, max = Infinity): string[] {
  if (list.includes(key)) return list.filter((k) => k !== key);
  return list.length >= max ? list : [...list, key];
}

export function CreateCharacterPage() {
  const navigate = useNavigate();
  const [step, setStep] = useState<Step>('identity');
  const [visited, setVisited] = useState<Set<Step>>(new Set(['identity']));
  const [error, setError] = useState('');

  const { data: catalog } = useCharacterCatalog();
  const cat = catalog?.available ? catalog : null;
  const [mode, setMode] = useState<ContentMode>('55');
  const visible = <T extends Parameters<typeof contentVisible>[0]>(xs: T[]) => xs.filter((x) => contentVisible(x, mode));

  const [concept, setConcept] = useState({
    name: '',
    playerName: '',
    species: '',
    background: '',
    alignment: '',
    classId: '' as ClassId | '',
    subclass: '',
    level: 1,
    trinket: '',
  });

  // Escolhas do catálogo (chaves "Nome|LIVRO").
  const [pick, setPick] = useState({ cls: '', sub: '', species: '', background: '', originFeat: '', size: '' });
  const [picks, setPicks] = useState<Record<string, string[]>>({});
  const [masteries, setMasteries] = useState<string[]>([]);
  const [spellSel, setSpellSel] = useState<Record<string, string[]>>({}); // por classe
  const [multi, setMulti] = useState<{ cls: string; sub: string; level: number }[]>([]);
  const [allSpells, setAllSpells] = useState(false);
  const [equipSel, setEquipSel] = useState<Record<string, string>>({});
  const [extraItems, setExtraItems] = useState<string[]>([]);

  // Atributos
  const [method, setMethod] = useState<Method>('standardArray');
  const [pool, setPool] = useState<number[]>(STANDARD_ARRAY);
  const [assign, setAssign] = useState<Record<Ability, number | null>>(
    Object.fromEntries(ABILITIES.map((a) => [a, null])) as Record<Ability, number | null>,
  );
  const [pointBuy, setPointBuy] = useState<Scores>(filled(8));
  const [manual, setManual] = useState<Scores>(filled(10));
  const [bonusMode, setBonusMode] = useState<'2-1' | '1-1-1'>('2-1');
  const [bonusPicks, setBonusPicks] = useState<(Ability | '')[]>(['', '', '']);

  // Proficiências
  const [skillPicks, setSkillPicks] = useState<SkillPicks>({});
  const [customSkills, setCustomSkills] = useState(false);
  const [prof, setProf] = useState({
    languages: 'Comum',
    weaponProficiencies: '',
    toolProficiencies: '',
    originFeat: '',
    armor: { light: false, medium: false, heavy: false, shields: false },
  });

  // ---- Catálogo: o que está escolhido ----
  const find = <T extends { name: string; source: string }>(xs: T[] | undefined, key: string) =>
    key ? xs?.find((x) => catalogKey(x) === key) : undefined;
  const cls = find(cat?.classes, pick.cls);
  const subclass = find(cls?.subclasses, pick.sub);
  const species = find(cat?.species, pick.species);
  const background = find(cat?.backgrounds, pick.background);
  const originFeat = find(cat?.feats, pick.originFeat);
  const { data: detail } = useClassDetail(cls);
  // Multiclasse: as outras classes, cada uma com o seu nível.
  const extraBase = multi
    .map((m) => {
      const c = find(cat?.classes, m.cls);
      return c ? { key: m.cls, cls: c, subclass: find(c.subclasses, m.sub), level: m.level } : undefined;
    })
    .filter((x): x is NonNullable<typeof x> => !!x);
  const extraDetails = useClassDetails(extraBase.map((e) => e.cls));
  const extraClasses: ClassEntry[] = extraBase.map((e) => ({ ...e, detail: extraDetails[e.key] }));
  const extraLevels = extraClasses.reduce((n, e) => n + e.level, 0);
  const charLevel = concept.level + extraLevels;
  const allClasses: ClassEntry[] = cls
    ? [{ key: catalogKey(cls), cls, subclass, level: concept.level, detail: detail ?? undefined }, ...extraClasses]
    : [];
  const casters = allClasses
    .map((k) => ({ ...k, sc: catalogSpellcasting(k.cls, k.subclass, k.level)! }))
    .filter((k) => k.sc);
  const { data: spellCatalog } = useSpellCatalog(!!cat && (visited.has('magic') || visited.has('review')));
  const { data: itemCatalog } = useItemCatalog(!!cat && (visited.has('equip') || visited.has('magic')));

  const STEPS: Step[] = cat
    ? ['identity', 'class', 'abilities', 'prof', 'magic', 'equip', 'review']
    : ['identity', 'class', 'abilities', 'prof', 'review'];
  const stepIndex = STEPS.indexOf(step);

  const activePicks: ActivePick[] = allClasses
    .flatMap((k, i) =>
      [...k.cls.picks, ...(k.subclass?.picks ?? [])].map((p) => ({
        key: i === 0 ? p.name : `${k.key}:${p.name}`,
        label: i === 0 ? p.name : `${CLASSES[k.cls.classId].name}: ${p.name}`,
        pick: p,
        count: atLevel(p.counts, k.level),
      })),
    )
    .filter((a) => a.count > 0);
  const pickOptions = (p: CatalogPick): (CatalogFeat | CatalogOptionalFeature)[] =>
    p.kind === 'feat'
      ? visible(cat?.feats ?? []).filter((f) => featMatches(f, p.categories))
      : visible(cat?.optionalFeatures ?? []).filter((o) => o.types.some((t) => p.categories.includes(t)));
  const masteryCount = Math.max(0, ...allClasses.map((k) => atLevel(k.cls.masteries, k.level)));
  const masteryWeapons = useMemo(
    () =>
      unique(
        (itemCatalog ?? [])
          // Armas do PHB 2024 (o DMG 2024 tem armas de fogo futuristas com maestria).
          .filter((i) => i.weapon?.mastery && !i.rarity && i.source === 'XPHB')
          .map((i) => i.name),
      ).sort(),
    [itemCatalog],
  );

  // Lista de magias de cada classe conjuradora, até o círculo que ela alcança sozinha.
  const casterSig = casters.map((k) => `${k.key}:${k.sc.listClass}:${k.sc.maxLevel}`).join(',');
  const spellLists = useMemo(() => {
    const out: Record<string, CatalogSpell[]> = {};
    for (const k of casters)
      out[k.key] = (spellCatalog ?? []).filter(
        (s) =>
          contentVisible(s, mode) &&
          (allSpells || (s.classes.includes(k.sc.listClass ?? '') && s.level <= Math.max(k.sc.maxLevel, 0))),
      );
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [spellCatalog, casterSig, mode, allSpells]);
  const chosenFor = (key: string) => (spellCatalog ?? []).filter((s) => (spellSel[key] ?? []).includes(catalogKey(s)));
  const chosenSpells = (spellCatalog ?? []).filter((s) =>
    casters.some((k) => (spellSel[k.key] ?? []).includes(catalogKey(s))),
  );
  const prepSig = allClasses.map((k) => `${k.key}:${k.subclass?.name}:${k.level}:${!!k.detail}`).join(',');
  const alwaysPrepared: CatalogSpell[] = useMemo(() => {
    if (!spellCatalog) return [];
    const names = allClasses.flatMap((k) => {
      const sd = k.subclass && k.detail?.subclasses[catalogKey(k.subclass)];
      return (sd?.spells ?? []).filter((s) => s.level <= k.level).flatMap((s) => s.spells.map((n) => n.toLowerCase()));
    });
    return [...new Set(names)]
      .map((n) => {
        const all = spellCatalog.filter((s) => s.name.toLowerCase() === n);
        return all.find((s) => !s.legacy) ?? all[0];
      })
      .filter((s): s is CatalogSpell => !!s);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prepSig, spellCatalog]);

  const equipGroups: { id: string; label: string; options: EquipmentOption[] }[] = [
    ...(cls?.equipment ?? []).map((options, i) => ({ id: `c${i}`, label: `Classe: ${cls!.name}`, options })),
    ...(background?.equipment ?? []).map((options, i) => ({ id: `b${i}`, label: `Antecedente: ${background!.name}`, options })),
  ].filter((g) => g.options.length);
  const chosenEquipment = useMemo(() => {
    const items: EquipmentItem[] = [];
    let gp = 0;
    for (const g of equipGroups) {
      const opt = g.options.find((o) => o.key === equipSel[g.id]) ?? g.options[0];
      items.push(...opt.items);
      gp += opt.gp;
    }
    for (const it of itemCatalog ?? []) if (extraItems.includes(catalogKey(it))) items.push(itemToEquipment(it));
    return { items, gp };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cls, background, equipSel, extraItems, itemCatalog]);

  // ---- Atributos ----
  const base: Scores | null = useMemo(() => {
    if (method === 'pointBuy') return pointBuy;
    if (method === 'manual') return manual;
    if (ABILITIES.some((a) => assign[a] === null)) return null;
    return Object.fromEntries(ABILITIES.map((a) => [a, pool[assign[a]!]])) as Scores;
  }, [method, pointBuy, manual, assign, pool]);

  // Valores parciais para a prévia: o que não foi distribuído conta como 8.
  const partialBase: Scores = useMemo(() => {
    if (base) return base;
    return Object.fromEntries(ABILITIES.map((a) => [a, assign[a] === null ? 8 : pool[assign[a]!]])) as Scores;
  }, [base, assign, pool]);

  const bonus = useMemo(() => {
    const out: Partial<Scores> = {};
    const amounts = bonusMode === '2-1' ? [2, 1] : [1, 1, 1];
    amounts.forEach((v, i) => {
      const a = bonusPicks[i];
      if (a) out[a] = (out[a] ?? 0) + v;
    });
    return out;
  }, [bonusMode, bonusPicks]);
  // Antecedente 2024 diz quais três atributos podem subir; antigo deixa livre.
  const bonusAbilities: readonly Ability[] = background?.abilities.length ? background.abilities : ABILITIES;

  const bonusError = base ? validateBackgroundBonus(base, bonus) : null;
  const pbCost = pointBuyCost(pointBuy);
  const classId: ClassId = cls?.classId ?? (concept.classId || 'fighter');
  const classInfo = CLASSES[classId];
  const hasClass = !!(cls || concept.classId);
  const className = cls ? `${classInfo.name}` : classInfo.name;
  const subclassName = subclass?.name ?? concept.subclass;
  const speciesName = species?.name ?? concept.species;
  const backgroundName = background?.name ?? concept.background;
  const originFeatName = originFeat ? (background?.featRef && background.feat ? background.feat : originFeat.name) : prof.originFeat;

  // ---- Perícias: cada fonte (antecedente, espécie, classe) na sua área ----
  const skillSources: SkillSource[] = [];
  if (backgroundName)
    skillSources.push({
      id: 'background',
      label: backgroundName,
      fixed: background ? background.skills : (BACKGROUND_SKILLS[concept.background] ?? []),
      choice: background?.skillChoice,
    });
  const speciesChoice = species ? species.skillChoice : SPECIES_SKILL_CHOICES[concept.species];
  if (speciesName && (species?.skills.length || speciesChoice))
    skillSources.push({ id: 'species', label: speciesName, fixed: species?.skills ?? [], choice: speciesChoice });
  if (hasClass) skillSources.push({ id: 'class', label: classInfo.name, fixed: [], choice: cls?.skillChoices ?? CLASS_SKILL_CHOICES[classId] });
  for (const e of extraBase) {
    const choice = multiclassSkillChoice(e.cls.classId, e.cls.skillChoices, [...SKILL_KEYS]);
    if (choice) skillSources.push({ id: `multi:${e.key}`, label: `${CLASSES[e.cls.classId].name} (multiclasse)`, fixed: [], choice });
  }
  const skillAlloc = allocateSkills(skillSources, skillPicks, customSkills);
  const SKILL_AREA: Record<string, string> = {
    background: 'Antecedente',
    species: 'Espécie',
    class: 'Classe',
    extra: 'Perícia repetida',
  };
  // ---- Talentos e opções de classe: só o que o personagem pode pegar ----
  const armorTraining = { ...prof.armor };
  for (const e of extraClasses) for (const a of MULTICLASS_PROFICIENCIES[e.cls.classId].armor) armorTraining[a] = true;
  const optionOf = (a: ActivePick, key: string) => pickOptions(a.pick).find((o) => catalogKey(o) === key);
  const chosenOptions = (sel: Record<string, string[]>) =>
    activePicks.flatMap((a) => (sel[a.key] ?? []).map((k) => optionOf(a, k)).filter((o): o is CatalogFeat | CatalogOptionalFeature => !!o));
  const finalAbilities = base ? applyBonus(base, bonus) : undefined;
  const contextFor = (sel: Record<string, string[]>): RequirementContext => {
    const opts = chosenOptions(sel);
    return {
      level: charLevel,
      classLevels: Object.fromEntries(allClasses.map((k) => [lc(k.cls.name), k.level])),
      subclasses: allClasses.flatMap((k) => (k.subclass ? [lc(k.subclass.name), lc(k.subclass.shortName)] : [])),
      abilities: finalAbilities,
      species: lc(speciesName),
      feats: [...(originFeat ? [originFeat.name] : []), ...opts.filter((o) => 'category' in o).map((o) => o.name)].map(lc),
      features: allClasses.flatMap((k) =>
        [...(k.detail?.features ?? []), ...((k.subclass && k.detail?.subclasses[catalogKey(k.subclass)]?.features) || [])]
          .filter((f) => f.level <= k.level)
          .map((f) => lc(f.name)),
      ),
      optionalFeatures: opts.filter((o) => 'types' in o).map((o) => lc(o.name)),
      spells: [...chosenSpells, ...alwaysPrepared].map((x) => lc(x.name)),
      cantripClasses: casters.filter((k) => k.sc.cantrips > 0).map((k) => lc(k.cls.name)),
      spellcaster: casters.length > 0,
      armor: [
        ...(['light', 'medium', 'heavy'] as const).filter((a) => armorTraining[a]),
        ...(armorTraining.shields ? ['shield'] : []),
      ],
    };
  };
  // Escolhas que deixaram de valer (pré-requisito desmarcado, nível menor…) saem.
  let validPicks: Record<string, string[]> = {};
  {
    let sel = picks;
    for (let i = 0; i < 5; i++) {
      const ctx = contextFor(sel);
      const next = Object.fromEntries(
        activePicks.map((a) => [
          a.key,
          (sel[a.key] ?? [])
            .filter((k) => {
              const o = optionOf(a, k);
              return !!o && meetsRequirements(o.requires, ctx);
            })
            .slice(0, a.count),
        ]),
      );
      const same = JSON.stringify(next) === JSON.stringify(sel);
      sel = next;
      if (same) break;
    }
    validPicks = sel;
  }
  const reqCtx = contextFor(validPicks);
  const takenOptions = chosenOptions(validPicks);
  const takenGroups = new Set(takenOptions.map((o) => exclusiveGroup(o.name)).filter(Boolean));
  const takenFeatCats = new Set(
    [...takenOptions.filter((o): o is CatalogFeat => 'category' in o), ...(originFeat ? [originFeat] : [])].map((f) => f.category),
  );
  const unavailable = (o: CatalogFeat | CatalogOptionalFeature) => {
    const g = exclusiveGroup(o.name);
    if (g && takenGroups.has(g)) return true;
    if ('category' in o) {
      if (!o.repeatable && reqCtx.feats.includes(lc(o.name))) return true;
      if (o.exclusiveCategories.some((c) => takenFeatCats.has(c))) return true;
    }
    return false;
  };

  const SKILL_AREA_LABEL = (id: string) => (id.startsWith('multi:') ? 'Multiclasse' : SKILL_AREA[id as keyof typeof SKILL_AREA]);
  const ownerLabel = (k: Skill) => {
    const o = skillAlloc.owner[k];
    return o && o !== 'custom' ? SKILL_AREA_LABEL(o) : '';
  };

  function chooseMethod(m: Method) {
    setMethod(m);
    setAssign(Object.fromEntries(ABILITIES.map((a) => [a, null])) as Record<Ability, number | null>);
    if (m === 'standardArray') setPool(STANDARD_ARRAY);
    if (m === 'roll') setPool(Array.from({ length: 6 }, () => roll4d6DropLowest()).sort((a, b) => b - a));
  }

  function assignValue(a: Ability, i: number) {
    // Tocar num valor já usado por outro atributo troca os dois de lugar.
    const holder = ABILITIES.find((b) => b !== a && assign[b] === i);
    const next = { ...assign, [a]: assign[a] === i ? null : i };
    if (holder) next[holder] = assign[a];
    setAssign(next);
  }

  // ---- Escolhas do catálogo que preenchem outras etapas ----
  function chooseClass(c: CatalogClass) {
    setPick({ ...pick, cls: catalogKey(c), sub: '' });
    setPicks({});
    setSpellSel({});
    setMasteries([]);
    setMulti(multi.filter((m) => find(cat?.classes, m.cls)?.classId !== c.classId));
    setEquipSel({});
    setConcept({ ...concept, classId: c.classId, subclass: '' });
    setSkillPicks({ ...skillPicks, class: [] });
    setProf({
      ...prof,
      weaponProficiencies: c.weapons,
      toolProficiencies: joinText(c.tools, background?.tools),
      armor: c.armor,
    });
  }

  function chooseSpecies(s: CatalogSpecies) {
    setPick({ ...pick, species: catalogKey(s), size: '' });
    setConcept({ ...concept, species: s.name });
    setSkillPicks({ ...skillPicks, species: [], extra: [] });
    if (s.languages) setProf({ ...prof, languages: s.languages });
  }

  function chooseBackground(b: CatalogBackground) {
    const feat = b.featRef
      ? cat?.feats.find((f) => f.name.toLowerCase() === b.featRef!.name.toLowerCase() && f.source === b.featRef!.source)
      : undefined;
    setPick({ ...pick, background: catalogKey(b), originFeat: feat ? catalogKey(feat) : '' });
    setConcept({ ...concept, background: b.name });
    setSkillPicks({ ...skillPicks, background: [], extra: [] });
    setBonusPicks(['', '', '']);
    setProf({
      ...prof,
      toolProficiencies: joinText(cls?.tools, b.tools),
      languages: b.languages ? joinText(species?.languages || 'Comum', b.languages) : prof.languages,
    });
    setEquipSel(Object.fromEntries(Object.entries(equipSel).filter(([k]) => !k.startsWith('b'))));
  }

  function buildSheet(scores: Scores): CharacterSheet {
    const sheet = newCharacterSheet(concept.name.trim() || 'Personagem sem nome', classId);
    sheet.playerName = concept.playerName;
    sheet.species = speciesName.slice(0, 60);
    sheet.background = backgroundName.slice(0, 60);
    sheet.alignment = concept.alignment;
    sheet.trinket = concept.trinket;
    sheet.classes = [
      { classId, subclass: subclassName.slice(0, 80), level: concept.level },
      ...extraClasses.map((e) => ({ classId: e.cls.classId, subclass: (e.subclass?.name ?? '').slice(0, 80), level: e.level })),
    ];
    sheet.abilities = applyBonus(scores, bonus);
    sheet.abilityCreation = { method, base: scores, backgroundBonus: bonus };
    sheet.skills = Object.fromEntries(skillAlloc.skills.map((s) => [s, 'proficient' as const]));
    sheet.languages = prof.languages;
    const mc = extraClasses.map((e) => MULTICLASS_PROFICIENCIES[e.cls.classId]);
    sheet.weaponProficiencies = joinText(prof.weaponProficiencies, ...mc.map((m) => m.weapons)).slice(0, 500);
    sheet.toolProficiencies = joinText(prof.toolProficiencies, ...mc.map((m) => m.tools)).slice(0, 500);
    sheet.originFeat = prof.originFeat;
    sheet.armorTraining = armorTraining;
    if (prof.originFeat && !originFeat) {
      sheet.features = [
        {
          id: crypto.randomUUID(),
          name: prof.originFeat,
          source: `Antecedente: ${backgroundName}`,
          description: '',
        },
      ];
    }
    sheet.armorClass = unarmoredAc(sheet);
    if (pick.size) sheet.size = pick.size as CharacterSheet['size'];
    const hp = suggestedMaxHp(sheet);
    sheet.hp = { max: hp, current: hp, temp: 0 };
    if (!cls) return sheet;
    const optionalOf = (a: ActivePick) => (validPicks[a.key] ?? []).map((k) => optionOf(a, k)).filter(Boolean);
    return applyCatalogChoices(sheet, {
      cls,
      detail: detail ?? undefined,
      subclass,
      level: concept.level,
      species,
      background,
      originFeat,
      originFeatName,
      extraClasses,
      feats: activePicks
        .filter((a) => a.pick.kind === 'feat')
        .flatMap((a) => optionalOf(a).map((feat) => ({ pick: a.label, feat: feat as CatalogFeat }))),
      optional: activePicks
        .filter((a) => a.pick.kind === 'optional')
        .flatMap((a) => optionalOf(a).map((feature) => ({ pick: a.label, feature: feature as CatalogOptionalFeature }))),
      spells: chosenSpells,
      alwaysPrepared,
      equipment: chosenEquipment.items,
      gp: chosenEquipment.gp,
      masteries,
    });
  }

  const preview = buildSheet(partialBase);
  const stats = deriveStats(preview);

  const pending: Pending[] = [];
  if (!concept.name.trim()) pending.push({ text: 'Dê um nome ao personagem.', step: 'identity', blocking: true });
  if (!speciesName) pending.push({ text: 'Escolha uma espécie.', step: 'identity', blocking: false });
  if (!hasClass) pending.push({ text: 'Escolha uma classe.', step: 'class', blocking: true });
  if (cls && concept.level >= cls.subclassLevel && cls.subclasses.length && !subclass)
    pending.push({ text: `Escolha a subclasse (${cls.subclassTitle}).`, step: 'class', blocking: false });
  if (!base) pending.push({ text: 'Distribua todos os valores de atributo.', step: 'abilities', blocking: true });
  if (method === 'pointBuy' && (pbCost ?? 99) > POINT_BUY_BUDGET)
    pending.push({ text: `Pontos acima de ${POINT_BUY_BUDGET}.`, step: 'abilities', blocking: true });
  if (!backgroundName) pending.push({ text: 'Escolha um antecedente.', step: 'abilities', blocking: false });
  if (bonusError) pending.push({ text: bonusError, step: 'abilities', blocking: true });
  else if (!bonusPicks.slice(0, bonusMode === '2-1' ? 2 : 3).every(Boolean))
    pending.push({ text: 'Aplique o bônus de atributo do antecedente.', step: 'abilities', blocking: false });
  if (skillAlloc.custom) {
    if (skillAlloc.missing > 0) pending.push({ text: `Perícias: escolha mais ${skillAlloc.missing}.`, step: 'prof', blocking: false });
  } else
    for (const r of skillAlloc.sources)
      if (r.missing > 0)
        pending.push({ text: `Perícias (${SKILL_AREA_LABEL(r.id)}): escolha mais ${r.missing}.`, step: 'prof', blocking: false });
  if (cat && backgroundName && !originFeatName)
    pending.push({ text: 'Escolha o talento de origem.', step: 'prof', blocking: false });
  for (const a of activePicks)
    if ((validPicks[a.key]?.length ?? 0) < a.count) pending.push({ text: `${a.label}: escolha ${a.count}.`, step: 'magic', blocking: false });
  if (masteryCount && masteries.length < masteryCount)
    pending.push({ text: `Maestria em armas: escolha ${masteryCount}.`, step: 'magic', blocking: false });
  if (spellCatalog)
    for (const k of casters) {
      const mine = chosenFor(k.key);
      const cantrips = mine.filter((s) => s.level === 0).length;
      const leveled = mine.length - cantrips;
      const who = casters.length > 1 ? ` (${CLASSES[k.cls.classId].name})` : '';
      if (k.sc.cantrips && cantrips < k.sc.cantrips)
        pending.push({ text: `Truques${who}: ${cantrips} de ${k.sc.cantrips}.`, step: 'magic', blocking: false });
      if (k.sc.spells && leveled < k.sc.spells)
        pending.push({ text: `Magias${who}: ${leveled} de ${k.sc.spells}.`, step: 'magic', blocking: false });
  }
  const blocking = pending.filter((p) => p.blocking);

  function go(s: Step) {
    setStep(s);
    setVisited(new Set(visited).add(s));
    setError('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function create() {
    if (blocking.length) {
      setError(blocking[0].text);
      return;
    }
    try {
      const dto = await api<CharacterDto>('POST', '/characters', { data: buildSheet(base!) });
      navigate(`/personagens/${dto.id}`);
    } catch (err) {
      setError((err as Error).message);
    }
  }

  const stepDone = (s: Step) => s !== step && visited.has(s) && !pending.some((p) => p.step === s);
  const books = cat?.books ?? {};
  const classSummary = [`${className} ${concept.level}`, ...extraClasses.map((e) => `${CLASSES[e.cls.classId].name} ${e.level}`)].join(' / ');

  // Multiclasse (só com o catálogo): outras classes, com nível e subclasse.
  const usedClassIds = new Set(allClasses.map((k) => k.cls.classId));
  const freeClasses = cat ? visible(cat.classes).filter((c) => !usedClassIds.has(c.classId)) : [];
  const updateMulti = (i: number, patch: Partial<(typeof multi)[number]>) => {
    const next = multi.map((m, j) => (j === i ? { ...m, ...patch } : m));
    // Classe trocada: escolhas e magias dela recomeçam.
    if (patch.cls) {
      const old = multi[i].cls;
      setPicks(Object.fromEntries(Object.entries(picks).filter(([k]) => !k.startsWith(`${old}:`))));
      setSpellSel(Object.fromEntries(Object.entries(spellSel).filter(([k]) => k !== old)));
      setSkillPicks(Object.fromEntries(Object.entries(skillPicks).filter(([k]) => k !== `multi:${old}`)));
    }
    setMulti(next);
  };
  const multiclassEditor = cls && cat && (
    <>
      <SectionHead
        icon="🔀"
        title="Multiclasse"
        hint={`Nível de personagem ${charLevel}. Cada classe nova pede 13 no atributo principal dela e no da classe inicial; as salvaguardas vêm só da classe inicial.`}
      />
      {extraClasses.map((e, i) => {
        const subs = visible(e.cls.subclasses);
        return (
          <div key={e.key}>
            <div className="multi-row">
              <label className="field">
                <span className="field-label">Classe</span>
                <select value={e.key} onChange={(ev) => updateMulti(i, { cls: ev.target.value, sub: '' })}>
                  {[e.cls, ...freeClasses].map((c) => (
                    <option key={catalogKey(c)} value={catalogKey(c)}>
                      {CLASSES[c.classId].name} ({c.source})
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                <span className="field-label">Nível</span>
                <span className="stepper">
                  <button disabled={e.level <= 1} onClick={() => updateMulti(i, { level: e.level - 1 })}>
                    −
                  </button>
                  <strong style={{ minWidth: 24, textAlign: 'center' }}>{e.level}</strong>
                  <button disabled={charLevel >= 20} onClick={() => updateMulti(i, { level: e.level + 1 })}>
                    +
                  </button>
                </span>
              </label>
              <label className="field">
                <span className="field-label">{e.cls.subclassTitle || 'Subclasse'}</span>
                <select
                  value={multi[i].sub}
                  disabled={!subs.length}
                  onChange={(ev) => updateMulti(i, { sub: ev.target.value })}
                >
                  <option value="">{e.level < e.cls.subclassLevel ? `A partir do nível ${e.cls.subclassLevel}` : '—'}</option>
                  {subs.map((sc) => (
                    <option key={catalogKey(sc)} value={catalogKey(sc)}>
                      {sc.name} ({sc.source}
                      {sc.legacy ? ', pré-5.5' : ''})
                    </option>
                  ))}
                </select>
              </label>
              <button
                onClick={() => {
                  updateMulti(i, { cls: '' });
                  setMulti(multi.filter((_, j) => j !== i));
                }}
              >
                Remover
              </button>
            </div>
            {finalAbilities && !meetsMulticlass(e.cls.classId, finalAbilities) && (
              <p className="muted small">⚠ {CLASSES[e.cls.classId].name} pede 13 no atributo principal (o mestre pode liberar).</p>
            )}
          </div>
        );
      })}
      {extraClasses.length > 0 && finalAbilities && !meetsMulticlass(cls.classId, finalAbilities) && (
        <p className="muted small">⚠ Para multiclasse, {classInfo.name} também pede 13 no atributo principal.</p>
      )}
      {freeClasses.length > 0 && (
        <button
          disabled={charLevel >= 20}
          onClick={() => setMulti([...multi, { cls: catalogKey(freeClasses[0]), sub: '', level: 1 }])}
        >
          + Adicionar classe
        </button>
      )}
    </>
  );

  return (
    <div>
      <ol className="stepbar">
        {STEPS.map((s, i) => (
          <li key={s} className={s === step ? 'active' : stepDone(s) ? 'done' : ''}>
            <button onClick={() => go(s)}>
              <span className="num">{stepDone(s) ? '✓' : i + 1}</span>
              {STEP_LABELS[s]}
            </button>
          </li>
        ))}
      </ol>

      <div className="builder">
        <div className="builder-main">
          <div className="builder-title">
            <div>
              <span className="eyebrow accent">
                Etapa {stepIndex + 1} de {STEPS.length}
              </span>
              <h1>{STEP_LABELS[step]}</h1>
            </div>
            {cat && step !== 'review' && (
              <div className="content-filter">
                <span className="field-label">Conteúdo do 5etools</span>
                <ContentModePills mode={mode} onChange={setMode} />
              </div>
            )}
          </div>
          {cat && mode === 'compat' && step !== 'review' && <CompatNotes />}

          {step === 'identity' && (
            <>
              <SectionHead
                icon="📜"
                title="Quem é o seu personagem"
                hint="Comece pelo essencial. Tudo pode ser ajustado depois."
              />
              <div className="grid2">
                <label>
                  <span className="field-label">Nome do personagem</span>
                  <input
                    placeholder="Ex.: Kaela Brasafria"
                    value={concept.name}
                    onChange={(e) => setConcept({ ...concept, name: e.target.value })}
                    autoFocus
                  />
                </label>
                <label>
                  <span className="field-label">Jogador</span>
                  <input
                    placeholder="Seu nome"
                    value={concept.playerName}
                    onChange={(e) => setConcept({ ...concept, playerName: e.target.value })}
                  />
                </label>
              </div>
              <span className="field-label">Tendência</span>{' '}
              <span className="muted small">No PHB 2024 o alinhamento é opcional.</span>
              <div className="pills" style={{ marginTop: 8 }}>
                {ALIGNMENTS.map((a) => (
                  <button
                    key={a}
                    className={`pill ${concept.alignment === a ? 'on' : ''}`}
                    onClick={() => setConcept({ ...concept, alignment: concept.alignment === a ? '' : a })}
                  >
                    {a}
                  </button>
                ))}
              </div>
              <SectionHead icon="🧝" title="Espécie" hint="Define tamanho, deslocamento e traços inatos." />
              {cat ? (
                <>
                  <CatalogList
                    items={visible(cat.species)}
                    books={books}
                    selected={pick.species ? [pick.species] : []}
                    onToggle={chooseSpecies}
                    describe={(s) => `${s.size.map((z) => SIZE_NAMES[z] ?? z).join(' ou ')} · ${s.speed} pés`}
                  />
                  {species && (
                    <div className="catalog-detail">
                      <h3>
                        {species.name} <SourceTag item={species} books={books} />
                      </h3>
                      <p className="muted small">
                        {species.size.map((z) => SIZE_NAMES[z] ?? z).join(' ou ')} · Deslocamento {species.speedText}
                        {species.darkvision ? ` · Visão no escuro ${species.darkvision} pés` : ''}
                        {species.skillText ? ` · Perícia: ${species.skillText}` : ''}
                      </p>
                      {species.abilityText && (
                        <div className="callout">
                          No livro original esta espécie dava {species.abilityText}. Nas regras 5.5 isso não se aplica: os
                          aumentos de atributo vêm do antecedente.
                        </div>
                      )}
                      {species.size.length > 1 && (
                        <div className="pills">
                          {species.size.map((z) => (
                            <button
                              key={z}
                              className={`pill ${(pick.size || preview.size) === z ? 'on' : ''}`}
                              onClick={() => setPick({ ...pick, size: z })}
                            >
                              {SIZE_NAMES[z] ?? z}
                            </button>
                          ))}
                        </div>
                      )}
                      {species.traits.map((t) => (
                        <RulesText key={t.name} title={t.name} text={t.text} />
                      ))}
                    </div>
                  )}
                </>
              ) : (
                <>
                  <div className="choice-grid compact">
                    {SPECIES.map((s) => (
                      <button
                        key={s}
                        className={`choice ${concept.species === s ? 'on' : ''}`}
                        onClick={() => setConcept({ ...concept, species: s })}
                      >
                        <strong>{s}</strong>
                      </button>
                    ))}
                  </div>
                  <label style={{ marginTop: 12 }}>
                    <span className="field-label">Outra espécie</span>
                    <input
                      placeholder="Digite se não estiver na lista"
                      value={SPECIES.includes(concept.species) ? '' : concept.species}
                      onChange={(e) => setConcept({ ...concept, species: e.target.value })}
                    />
                  </label>
                </>
              )}
            </>
          )}

          {step === 'class' && (
            <>
              <SectionHead
                icon="⚔️"
                title="Classe"
                hint="A classe define o papel do personagem, o dado de vida e as salvaguardas."
              />
              <div className="choice-grid">
                {cat
                  ? visible(cat.classes).map((c) => {
                      const [emoji, blurb] = CLASS_BLURB[c.classId];
                      return (
                        <button
                          key={catalogKey(c)}
                          className={`choice ${pick.cls === catalogKey(c) ? 'on' : ''}`}
                          onClick={() => chooseClass(c)}
                        >
                          <span className="emoji">{emoji}</span>
                          <span>
                            <strong>{CLASSES[c.classId].name}</strong>
                            <span className="desc">{blurb}</span>
                            <span className="tags">
                              <span className="tag">d{c.hitDie}</span>
                              <span className="tag">Salv. {c.saves.map((a) => ABILITY_ABBR[a]).join(' · ')}</span>
                              {c.spellcasting?.ability && (
                                <span className="tag gold">Magia · {ABILITY_ABBR[c.spellcasting.ability]}</span>
                              )}
                              <span className="tag">{c.subclasses.filter((s) => contentVisible(s, mode)).length} subclasses</span>
                              <SourceTag item={c} books={books} />
                            </span>
                          </span>
                        </button>
                      );
                    })
                  : CLASS_IDS.filter((c) => c !== 'artificer').map((c) => {
                      const info = CLASSES[c];
                      const [emoji, blurb] = CLASS_BLURB[c];
                      return (
                        <button
                          key={c}
                          className={`choice ${concept.classId === c ? 'on' : ''}`}
                          onClick={() => setConcept({ ...concept, classId: c })}
                        >
                          <span className="emoji">{emoji}</span>
                          <span>
                            <strong>{info.name}</strong>
                            <span className="desc">{blurb}</span>
                            <span className="tags">
                              <span className="tag">Dado de vida d{info.hitDie}</span>
                              <span className="tag">Salv. {info.saves.map((a) => ABILITY_ABBR[a]).join(' · ')}</span>
                              {'spellcasting' in info && (
                                <span className="tag gold">Magia · {ABILITY_ABBR[info.spellcasting]}</span>
                              )}
                            </span>
                          </span>
                        </button>
                      );
                    })}
              </div>

              <SectionHead
                icon="🎓"
                title="Nível e subclasse"
                hint={
                  cls
                    ? `Subclasse a partir do nível ${cls.subclassLevel}.${mode === 'compat' ? ' Subclasses pré-5.5 recebem as características dos níveis 1 e 2 no nível 3.' : ''}`
                    : 'No PHB 2024 todas as classes escolhem a subclasse no nível 3.'
                }
              />
              <div className="grid2">
                <label>
                  <span className="field-label">{extraClasses.length ? `Nível em ${classInfo.name}` : 'Nível'}</span>
                  <span className="stepper">
                    <button
                      disabled={concept.level <= 1}
                      onClick={() => setConcept({ ...concept, level: concept.level - 1 })}
                    >
                      −
                    </button>
                    <strong style={{ minWidth: 24, textAlign: 'center' }}>{concept.level}</strong>
                    <button
                      disabled={charLevel >= 20}
                      onClick={() => setConcept({ ...concept, level: concept.level + 1 })}
                    >
                      +
                    </button>
                  </span>
                </label>
                {!cls && (
                  <label>
                    <span className="field-label">Subclasse</span>
                    <input
                      placeholder={concept.level < 3 ? 'A partir do nível 3' : 'Ex.: Campeão'}
                      value={concept.subclass}
                      onChange={(e) => setConcept({ ...concept, subclass: e.target.value })}
                    />
                  </label>
                )}
              </div>
              {cls && (
                <>
                  {concept.level < cls.subclassLevel && (
                    <p className="muted small">Você já pode escolher, mas as características só entram no nível {cls.subclassLevel}.</p>
                  )}
                  <CatalogList
                    items={visible(cls.subclasses)}
                    books={books}
                    compact={false}
                    selected={pick.sub ? [pick.sub] : []}
                    onToggle={(s) => {
                      setPick({ ...pick, sub: pick.sub === catalogKey(s) ? '' : catalogKey(s) });
                      setPicks(Object.fromEntries(Object.entries(picks).filter(([k]) => cls.picks.some((p) => p.name === k))));
                    }}
                    describe={(s) => (s.adapted ? 'Pré-5.5, adaptada às regras 5.5' : '')}
                  />
                  {multiclassEditor}
                  <SectionHead
                    icon="📘"
                    title={extraClasses.length ? `Características (nível de personagem ${charLevel})` : `Características até o nível ${concept.level}`}
                  />
                  {!detail && <p className="muted small">Carregando características…</p>}
                  {detail && (
                    <div className="feature-list">
                      {allClasses
                        .flatMap((k) => {
                          const sd = k.subclass && k.detail?.subclasses[catalogKey(k.subclass)];
                          return [
                            ...(k.detail?.features ?? []).map((f) => ({ ...f, from: CLASSES[k.cls.classId].name })),
                            ...(sd?.features ?? []).map((f) => ({ ...f, from: k.subclass!.name })),
                          ].filter((f) => f.level <= k.level);
                        })
                        .sort((a, b) => a.level - b.level)
                        .map((f, i) => (
                          <RulesText
                            key={`${f.name}-${f.level}-${i}`}
                            title={
                              <>
                                <span className="lvl">Nv {f.level}</span> {f.name} <span className="muted small">· {f.from}</span>
                              </>
                            }
                            text={f.text}
                          />
                        ))}
                    </div>
                  )}
                </>
              )}
            </>
          )}

          {step === 'abilities' && (
            <>
              <SectionHead
                icon="🎲"
                title="Atributos"
                hint="Modificadores e bônus do antecedente atualizam a prévia na hora."
              />
              <div className="pills">
                {(
                  [
                    ['standardArray', 'Array padrão'],
                    ['pointBuy', 'Compra de pontos'],
                    ['roll', 'Rolar 4d6'],
                    ['manual', 'Manual'],
                  ] as const
                ).map(([m, label]) => (
                  <button key={m} className={`pill ${method === m ? 'on' : ''}`} onClick={() => chooseMethod(m)}>
                    {label}
                  </button>
                ))}
              </div>
              {(method === 'standardArray' || method === 'roll') && (
                <p className="muted small">
                  {method === 'roll' ? 'Rolagens' : 'Array padrão'}:{' '}
                  <strong style={{ color: 'var(--gold)' }}>{pool.join(', ')}</strong>. Toque num valor para atribuir;
                  tocar num valor já usado troca os dois.{' '}
                  {method === 'roll' && (
                    <button className="link" onClick={() => chooseMethod('roll')}>
                      rolar de novo
                    </button>
                  )}
                </p>
              )}
              {method === 'pointBuy' && (
                <>
                  <span className="budget">
                    Pontos gastos <strong>{pbCost}</strong> / {POINT_BUY_BUDGET}
                  </span>
                  <div className="budget-bar">
                    <div style={{ width: `${Math.min(100, ((pbCost ?? 0) / POINT_BUY_BUDGET) * 100)}%` }} />
                  </div>
                </>
              )}

              <div className="ability-cards">
                {ABILITIES.map((a) => {
                  const assigned = method === 'standardArray' || method === 'roll' ? assign[a] !== null : true;
                  const score = partialBase[a] + (bonus[a] ?? 0);
                  return (
                    <div key={a} className="ability-card">
                      <span className="field-label">{ABILITY_NAMES[a]}</span>
                      <div className="top">
                        <span>
                          <span className={`score ${assigned ? '' : 'empty'}`}>{assigned ? score : '—'}</span>
                          {bonus[a] ? <span className="bonus">+{bonus[a]} antec.</span> : null}
                        </span>
                        <span className="mod">{assigned ? formatModifier(abilityModifier(score)) : ''}</span>
                      </div>
                      {(method === 'standardArray' || method === 'roll') && (
                        <div className="value-chips">
                          {pool.map((v, i) => {
                            const takenBy = ABILITIES.find((b) => b !== a && assign[b] === i);
                            return (
                              <button
                                key={i}
                                className={assign[a] === i ? 'on' : takenBy ? 'taken' : ''}
                                title={takenBy ? `Em uso por ${ABILITY_ABBR[takenBy]}` : undefined}
                                onClick={() => assignValue(a, i)}
                              >
                                {v}
                              </button>
                            );
                          })}
                        </div>
                      )}
                      {method === 'pointBuy' && (
                        <span className="stepper">
                          <button
                            disabled={pointBuy[a] <= 8}
                            onClick={() => setPointBuy({ ...pointBuy, [a]: pointBuy[a] - 1 })}
                          >
                            −
                          </button>
                          <strong>{pointBuy[a]}</strong>
                          <button
                            disabled={pointBuy[a] >= 15}
                            onClick={() => setPointBuy({ ...pointBuy, [a]: pointBuy[a] + 1 })}
                          >
                            +
                          </button>
                        </span>
                      )}
                      {method === 'manual' && (
                        <input
                          type="number"
                          min={3}
                          max={20}
                          value={manual[a]}
                          onChange={(e) => setManual({ ...manual, [a]: +e.target.value })}
                        />
                      )}
                    </div>
                  );
                })}
              </div>

              <SectionHead
                icon="📚"
                title="Antecedente"
                hint="No D&D 5.5 é o antecedente que dá os aumentos de atributo e um talento de origem."
              />
              {cat ? (
                <>
                  <CatalogList
                    items={visible(cat.backgrounds)}
                    books={books}
                    selected={pick.background ? [pick.background] : []}
                    onToggle={chooseBackground}
                    describe={(b) => (b.abilities.length ? b.abilities.map((a) => ABILITY_ABBR[a]).join(' · ') : 'Atributos à escolha')}
                  />
                  {background && (
                    <div className="catalog-detail">
                      <h3>
                        {background.name} <SourceTag item={background} books={books} />
                      </h3>
                      <p className="muted small">
                        {[
                          background.abilities.length
                            ? `Atributos: ${background.abilities.map((a) => ABILITY_NAMES[a]).join(', ')}`
                            : 'Atributos: três à sua escolha',
                          background.feat && `Talento: ${background.feat}`,
                          background.skills.length && `Perícias: ${background.skills.map((s) => SKILLS[s].name).join(', ')}`,
                          background.skillText && `Perícias à escolha: ${background.skillText}`,
                          background.tools && `Ferramentas: ${background.tools}`,
                          background.languages && `Idiomas: ${background.languages}`,
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </p>
                      {!background.abilities.length && (
                        <div className="callout">
                          Antecedente pré-5.5: bônus de atributo antigos são ignorados. Distribua +2/+1 ou +1/+1/+1 entre
                          quaisquer atributos e escolha um talento de origem adequado à história do personagem.
                        </div>
                      )}
                      {background.traits.map((t) => (
                        <RulesText key={t.name} title={t.name} text={t.text} />
                      ))}
                    </div>
                  )}
                </>
              ) : (
                <>
                  <div className="choice-grid compact">
                    {BACKGROUNDS.map((b) => (
                      <button
                        key={b}
                        className={`choice ${concept.background === b ? 'on' : ''}`}
                        onClick={() => setConcept({ ...concept, background: b })}
                      >
                        <strong>{b}</strong>
                      </button>
                    ))}
                  </div>
                  <label style={{ marginTop: 12 }}>
                    <span className="field-label">Outro antecedente</span>
                    <input
                      placeholder="Digite se não estiver na lista"
                      value={BACKGROUNDS.includes(concept.background) ? '' : concept.background}
                      onChange={(e) => setConcept({ ...concept, background: e.target.value })}
                    />
                  </label>
                </>
              )}

              <span className="field-label">Bônus do antecedente</span>
              <div className="pills" style={{ marginTop: 8 }}>
                {(
                  [
                    ['2-1', '+2 e +1'],
                    ['1-1-1', '+1, +1 e +1'],
                  ] as const
                ).map(([m, label]) => (
                  <button
                    key={m}
                    className={`pill ${bonusMode === m ? 'on' : ''}`}
                    onClick={() => {
                      setBonusMode(m);
                      setBonusPicks(['', '', '']);
                    }}
                  >
                    {label}
                  </button>
                ))}
              </div>
              {(bonusMode === '2-1' ? ['+2', '+1'] : ['+1', '+1', '+1']).map((label, i) => (
                <div key={i} className="row wrap">
                  <strong style={{ width: 28, color: 'var(--gold)' }}>{label}</strong>
                  <div className="value-chips">
                    {bonusAbilities.map((a) => (
                      <button
                        key={a}
                        className={bonusPicks[i] === a ? 'on' : ''}
                        disabled={bonusPicks.some((p, j) => j !== i && p === a)}
                        onClick={() => setBonusPicks(bonusPicks.map((p, j) => (j === i ? (p === a ? '' : a) : p)))}
                      >
                        {ABILITY_ABBR[a]}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
              {bonusError ? (
                <div className="callout">⚠ {bonusError}</div>
              ) : (
                <p className="muted small">O antecedente lista três atributos; nenhum valor pode passar de 20.</p>
              )}
            </>
          )}

          {step === 'prof' && (
            <>
              <SectionHead
                icon="🎯"
                title="Perícias"
                hint={`Salvaguardas de ${classInfo.name}: ${classInfo.saves.map((a) => ABILITY_NAMES[a]).join(' e ')} (automáticas). Cada área tem seu limite; as perícias do antecedente ficam travadas.`}
              />
              <label className="check-row small">
                <input
                  type="checkbox"
                  checked={customSkills}
                  onChange={(e) => {
                    // Ao ligar, parte das perícias que já estavam marcadas.
                    if (e.target.checked) setSkillPicks({ ...skillPicks, custom: skillAlloc.skills });
                    setCustomSkills(e.target.checked);
                  }}
                />
                Customização completa (regra opcional do mestre): mesmo total de perícias, escolhidas livremente
              </label>
              {!skillSources.length && <p className="muted small">Escolha classe, espécie e antecedente para ver as perícias.</p>}
              {skillAlloc.custom ? (
                <div className="skill-area">
                  <div className="row between">
                    <strong>Qualquer perícia</strong>
                    <span className="tag">
                      {skillAlloc.skills.length}/{skillAlloc.total}
                    </span>
                  </div>
                  <p className="muted small">
                    O total soma o que antecedente, espécie e classe dariam. Nada fica travado: escolha as que o mestre aprovar.
                  </p>
                  <div className="skills-pick">
                    {SKILL_KEYS.map((k) => {
                      const on = skillAlloc.skills.includes(k);
                      return (
                        <button
                          key={k}
                          className={`skill-toggle ${on ? 'on' : ''}`}
                          disabled={!on && skillAlloc.missing <= 0}
                          onClick={() => setSkillPicks({ ...skillPicks, custom: toggle(skillAlloc.skills, k, skillAlloc.total) as Skill[] })}
                        >
                          <span>
                            {SKILLS[k].name} <span className="abbr">{ABILITY_ABBR[SKILLS[k].ability]}</span>
                          </span>
                          <strong>{formatModifier(stats.skills[k].bonus)}</strong>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : (
                skillAlloc.sources.map((r) => {
                  const count = r.fixed.length + (r.choice?.count ?? 0);
                  const have = r.fixed.length + r.chosen.length;
                  return (
                    <div className="skill-area" key={r.id}>
                      <div className="row between">
                        <strong>{r.id === 'extra' ? 'Perícia repetida' : `${SKILL_AREA_LABEL(r.id)}: ${r.label}`}</strong>
                        {count > 0 && (
                          <span className={`tag ${have >= count ? 'gold' : ''}`}>
                            {have}/{count}
                          </span>
                        )}
                      </div>
                      <p className="muted small">
                        {r.id === 'extra'
                          ? `Duas fontes deram a mesma perícia; escolha ${r.choice!.count === 1 ? 'outra' : `${r.choice!.count} outras`} livremente.`
                          : [
                              r.fixed.length ? `Já dá ${r.fixed.map((k) => SKILLS[k].name).join(' e ')} (travadas).` : '',
                              r.repeated.length
                                ? `${r.repeated.map((k) => SKILLS[k].name).join(' e ')} já vem de outra fonte e virou escolha livre abaixo.`
                                : '',
                              r.choice ? `Escolha ${r.choice.count}${r.choice.from.length < SKILL_KEYS.length ? ' da lista' : ''}.` : '',
                            ]
                              .filter(Boolean)
                              .join(' ')}
                      </p>
                      <div className="skills-pick">
                        {r.fixed.map((k) => (
                          <button key={k} className="skill-toggle on locked" disabled title="Dada por esta fonte; não pode ser removida">
                            <span>
                              🔒 {SKILLS[k].name} <span className="abbr">{ABILITY_ABBR[SKILLS[k].ability]}</span>
                            </span>
                            <strong>{formatModifier(stats.skills[k].bonus)}</strong>
                          </button>
                        ))}
                        {r.choice?.from
                          .filter((k) => !r.fixed.includes(k))
                          .map((k) => {
                            const on = r.chosen.includes(k);
                            const taken = !on && ownerLabel(k);
                            return (
                              <button
                                key={k}
                                className={`skill-toggle ${on ? 'on' : ''} ${taken ? 'taken' : ''}`}
                                disabled={!!taken || (!on && r.missing <= 0)}
                                title={taken ? `Já vem de: ${taken}` : undefined}
                                onClick={() => setSkillPicks({ ...skillPicks, [r.id]: toggle(r.chosen, k, r.choice!.count) as Skill[] })}
                              >
                                <span>
                                  {SKILLS[k].name} <span className="abbr">{ABILITY_ABBR[SKILLS[k].ability]}</span>
                                  {taken && <span className="abbr"> · {taken}</span>}
                                </span>
                                <strong>{formatModifier(stats.skills[k].bonus)}</strong>
                              </button>
                            );
                          })}
                      </div>
                    </div>
                  );
                })
              )}

              {cat && (
                <>
                  <SectionHead
                    icon="🌟"
                    title="Talento de origem"
                    hint={
                      background?.feat
                        ? `${background.name} dá ${background.feat}.`
                        : 'Escolha um talento de origem (antecedentes antigos não definem um).'
                    }
                  />
                  <CatalogList
                    items={visible(cat.feats).filter((f) => f.category === 'O')}
                    books={books}
                    selected={pick.originFeat ? [pick.originFeat] : []}
                    onToggle={(f) => setPick({ ...pick, originFeat: pick.originFeat === catalogKey(f) ? '' : catalogKey(f) })}
                  />
                  {originFeat && <RulesText title={originFeatName} text={originFeat.text} open />}
                </>
              )}

              <SectionHead icon="🗣️" title="Idiomas, talento e treinamentos" />
              <div className="grid2">
                <label>
                  <span className="field-label">Idiomas (Comum + 2)</span>
                  <input value={prof.languages} onChange={(e) => setProf({ ...prof, languages: e.target.value })} />
                </label>
                {!cat && (
                  <label>
                    <span className="field-label">Talento de origem</span>
                    <input value={prof.originFeat} onChange={(e) => setProf({ ...prof, originFeat: e.target.value })} />
                  </label>
                )}
                <label>
                  <span className="field-label">Armas</span>
                  <input
                    placeholder="Simples, marciais…"
                    value={prof.weaponProficiencies}
                    onChange={(e) => setProf({ ...prof, weaponProficiencies: e.target.value })}
                  />
                </label>
                <label>
                  <span className="field-label">Ferramentas</span>
                  <input
                    value={prof.toolProficiencies}
                    onChange={(e) => setProf({ ...prof, toolProficiencies: e.target.value })}
                  />
                </label>
              </div>
              <span className="field-label">Treinamento em armaduras</span>
              <div className="pills" style={{ marginTop: 8 }}>
                {(
                  [
                    ['light', 'Leve'],
                    ['medium', 'Média'],
                    ['heavy', 'Pesada'],
                    ['shields', 'Escudos'],
                  ] as const
                ).map(([k, label]) => (
                  <button
                    key={k}
                    className={`pill ${prof.armor[k] ? 'on' : ''}`}
                    onClick={() => setProf({ ...prof, armor: { ...prof.armor, [k]: !prof.armor[k] } })}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </>
          )}

          {step === 'magic' && cat && (
            <>
              {!cls && <div className="callout">Escolha uma classe primeiro.</div>}
              {activePicks.map((a) => {
                const n = a.count;
                const chosen = validPicks[a.key] ?? [];
                // Só o que o personagem pode pegar agora (nível, classe, subclasse, pacto…).
                const options = pickOptions(a.pick).filter((o) => chosen.includes(catalogKey(o)) || meetsRequirements(o.requires, reqCtx));
                return (
                  <div key={a.key}>
                    <SectionHead
                      icon={a.pick.kind === 'feat' ? '🌟' : '✦'}
                      title={`${a.label} (${chosen.length}/${n})`}
                      hint={
                        a.pick.categories.includes('G')
                          ? 'O PHB 2024 trata o Aumento de Atributo como um talento: escolha "Ability Score Improvement" para subir atributos e ajuste os valores na ficha.'
                          : 'Só aparecem as opções cujos pré-requisitos o personagem já cumpre.'
                      }
                    />
                    <CatalogList
                      items={options}
                      books={books}
                      selected={chosen}
                      disabled={(o) => chosen.length >= n || unavailable(o)}
                      describe={(o) => o.prerequisite || ''}
                      search={(o) => o.text}
                      details={(o) => o.text}
                      onToggle={(o) => setPicks({ ...picks, [a.key]: toggle(chosen, catalogKey(o), n) })}
                    />
                    {options
                      .filter((o) => chosen.includes(catalogKey(o)))
                      .map((o) => (
                        <RulesText key={catalogKey(o)} title={o.name} text={o.text} />
                      ))}
                  </div>
                );
              })}

              {masteryCount > 0 && (
                <>
                  <SectionHead
                    icon="🗡️"
                    title={`Maestria em armas (${masteries.length}/${masteryCount})`}
                    hint="Você usa a propriedade de maestria das armas escolhidas."
                  />
                  {!itemCatalog && <p className="muted small">Carregando armas…</p>}
                  <div className="pills">
                    {masteryWeapons.map((w) => (
                      <button
                        key={w}
                        className={`pill ${masteries.includes(w) ? 'on' : ''}`}
                        disabled={!masteries.includes(w) && masteries.length >= masteryCount}
                        onClick={() => setMasteries(toggle(masteries, w, masteryCount))}
                      >
                        {w}
                      </button>
                    ))}
                  </div>
                </>
              )}

              {casters.map((k) => {
                const list = spellLists[k.key] ?? [];
                const sel = spellSel[k.key] ?? [];
                const mine = chosenFor(k.key);
                const setSel = (next: string[]) => setSpellSel({ ...spellSel, [k.key]: next });
                const spellDetails = (x: CatalogSpell) =>
                  [`${x.school} · ${x.castingTime} · ${x.range} · ${x.components} · ${x.duration}`, x.text].join('\n\n');
                return (
                  <div key={k.key}>
                    <SectionHead
                      icon="🪄"
                      title={casters.length > 1 ? `Magias de ${CLASSES[k.cls.classId].name}` : 'Magias'}
                      hint={[
                        k.sc.cantrips ? `Truques: ${k.sc.cantrips}` : '',
                        k.sc.spells ? `Magias: ${k.sc.spells}` : '',
                        k.sc.maxLevel ? `até o ${k.sc.maxLevel}º círculo` : 'ainda sem espaços de magia',
                        k.sc.ability ? `atributo ${ABILITY_NAMES[k.sc.ability]}` : '',
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    >
                      <label className="row small">
                        <input type="checkbox" checked={allSpells} onChange={(e) => setAllSpells(e.target.checked)} />
                        Todas as magias
                      </label>
                    </SectionHead>
                    {k.subclass && alwaysPrepared.length > 0 && k.key === allClasses[0]?.key && (
                      <p className="muted small">Sempre preparadas: {alwaysPrepared.map((x) => x.name).join(', ')}.</p>
                    )}
                    {!spellCatalog ? (
                      <p className="muted small">Carregando magias…</p>
                    ) : (
                      <>
                        {(k.sc.cantrips > 0 || allSpells) && (
                          <>
                            <span className="field-label">
                              Truques ({mine.filter((x) => x.level === 0).length}/{k.sc.cantrips})
                            </span>
                            <CatalogList
                              items={list.filter((x) => x.level === 0)}
                              books={books}
                              selected={sel}
                              describe={(x) => x.school}
                              details={spellDetails}
                              disabled={() => !allSpells && mine.filter((x) => x.level === 0).length >= k.sc.cantrips}
                              onToggle={(x) => setSel(toggle(sel, catalogKey(x)))}
                            />
                          </>
                        )}
                        <span className="field-label">
                          Magias ({mine.filter((x) => x.level > 0).length}/{k.sc.spells})
                        </span>
                        <CatalogList
                          items={list.filter((x) => x.level > 0)}
                          books={books}
                          selected={sel}
                          describe={(x) => `${x.level}º círculo · ${x.school}${x.concentration ? ' · C' : ''}${x.ritual ? ' · R' : ''}`}
                          details={spellDetails}
                          disabled={() => !allSpells && k.sc.spells > 0 && mine.filter((x) => x.level > 0).length >= k.sc.spells}
                          onToggle={(x) => setSel(toggle(sel, catalogKey(x)))}
                        />
                        {mine.map((x) => (
                          <RulesText
                            key={catalogKey(x)}
                            title={
                              <>
                                {x.name} <span className="muted small">· {x.level ? `${x.level}º círculo` : 'Truque'}</span>
                              </>
                            }
                            text={spellDetails(x)}
                          />
                        ))}
                      </>
                    )}
                  </div>
                );
              })}
              {cls && !casters.length && !activePicks.length && !masteryCount && (
                <p className="muted">Nada para escolher aqui neste nível.</p>
              )}
            </>
          )}

          {step === 'equip' && cat && (
            <>
              <SectionHead
                icon="🎒"
                title="Equipamento inicial"
                hint="Escolha entre os pacotes da classe e do antecedente (ou o ouro). Armas viram ataques e a armadura define a CA."
              />
              {!equipGroups.length && <p className="muted">Escolha classe e antecedente para ver o equipamento.</p>}
              {equipGroups.map((g) => {
                const sel = equipSel[g.id] ?? g.options[0].key;
                return (
                  <div key={g.id} className="equip-group">
                    <span className="field-label">{g.label}</span>
                    {g.options.length > 1 && (
                      <div className="pills" style={{ marginTop: 6 }}>
                        {g.options.map((o) => (
                          <button
                            key={o.key}
                            className={`pill ${sel === o.key ? 'on' : ''}`}
                            onClick={() => setEquipSel({ ...equipSel, [g.id]: o.key })}
                          >
                            {o.key}
                          </button>
                        ))}
                      </div>
                    )}
                    {g.options
                      .filter((o) => o.key === sel)
                      .map((o) => (
                        <p key={o.key} className="small">
                          {[...o.items.map((it) => `${it.quantity > 1 ? `${it.quantity} ` : ''}${it.name}`), o.gp ? `${o.gp} PO` : '']
                            .filter(Boolean)
                            .join(', ') || '—'}
                        </p>
                      ))}
                  </div>
                );
              })}
              {cls?.equipmentText && <RulesText title="Texto original da classe" text={cls.equipmentText} />}

              <SectionHead icon="🛒" title="Outros itens" hint="Itens comuns e mágicos de todos os livros." />
              {!itemCatalog ? (
                <p className="muted small">Carregando itens…</p>
              ) : (
                <CatalogList
                  items={visible(itemCatalog)}
                  books={books}
                  selected={extraItems}
                  describe={(i) => [i.type, i.rarity, i.notes].filter(Boolean).join(' · ')}
                  onToggle={(i) => setExtraItems(toggle(extraItems, catalogKey(i)))}
                />
              )}
            </>
          )}

          {step === 'review' && (
            <>
              <SectionHead
                icon="🔍"
                title="Revisão final"
                hint={
                  cat
                    ? 'Confira antes de criar. Tudo continua editável na ficha.'
                    : 'Confira antes de criar. Equipamento, características e magias você completa na ficha.'
                }
              />
              {pending.length > 0 && (
                <div className="callout">
                  ⚠{' '}
                  {blocking.length
                    ? `Faltam ${blocking.length} item(ns) obrigatório(s) para criar a ficha.`
                    : 'Há itens opcionais em aberto, mas já dá para criar.'}
                </div>
              )}
              <div className="choice-grid">
                {(
                  [
                    ['Personagem', concept.name || '—', 'identity'],
                    ['Espécie', speciesName || '—', 'identity'],
                    ['Classe', hasClass ? classSummary : '—', 'class'],
                    ['Subclasse', subclassName || '—', 'class'],
                    ['Antecedente', backgroundName || '—', 'abilities'],
                    ['Talento de origem', originFeatName || '—', 'prof'],
                    ...(cat
                      ? ([
                          ['Características e talentos', `${preview.features.length}`, 'magic'],
                          ['Magias', `${preview.spellcasting.spells.length}`, 'magic'],
                          ['Itens', `${preview.inventory.length} · ${preview.currency.gp} PO`, 'equip'],
                        ] as const)
                      : []),
                  ] as const
                ).map(([label, value, s]) => (
                  <button key={label} className="choice" onClick={() => go(s)}>
                    <span className="grow">
                      <span className="field-label">{label}</span>
                      <strong style={{ marginTop: 4 }}>{value}</strong>
                    </span>
                    <span className="muted">→</span>
                  </button>
                ))}
              </div>
              <SectionHead icon="📊" title="Estatísticas derivadas" />
              <div className="stat-tiles" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(120px, 1fr))' }}>
                <Tile label="Pontos de vida" value={preview.hp.max} />
                <Tile label="Classe de armadura" value={preview.armorClass} />
                <Tile label="Iniciativa" value={formatModifier(stats.initiative)} />
                <Tile label="Deslocamento" value={`${stats.speed} pés`} />
                <Tile label="Proficiência" value={formatModifier(stats.proficiencyBonus)} />
                <Tile label="Percepção passiva" value={stats.passivePerception} />
                {stats.spellSaveDc !== undefined && <Tile label="CD de magia" value={stats.spellSaveDc} />}
              </div>
            </>
          )}

          {error && <p className="error">{error}</p>}
          <div className="builder-nav">
            {stepIndex > 0 ? (
              <button onClick={() => go(STEPS[stepIndex - 1])}>‹ {STEP_LABELS[STEPS[stepIndex - 1]]}</button>
            ) : (
              <span />
            )}
            {stepIndex < STEPS.length - 1 ? (
              <button className="primary cta" onClick={() => go(STEPS[stepIndex + 1])}>
                {STEP_LABELS[STEPS[stepIndex + 1]]} ›
              </button>
            ) : (
              <button className="primary cta" onClick={create}>
                Criar ficha
              </button>
            )}
          </div>
        </div>

        <aside className="builder-aside">
          <div className="preview">
            <div className="preview-card">
              <div className="preview-hero">
                <span className="avatar">{concept.name.trim()[0]?.toUpperCase() ?? '?'}</span>
                <div>
                  <h3>{concept.name.trim() || 'Personagem sem nome'}</h3>
                  <p>
                    {[speciesName, hasClass && classSummary].filter(Boolean).join(' · ') || '—'}
                  </p>
                  {subclassName && <p>{subclassName}</p>}
                  <p>{[backgroundName, concept.alignment].filter(Boolean).join(' · ')}</p>
                </div>
              </div>
              <div className="preview-section">
                <div className="stat-tiles">
                  <Tile icon="♥" label="PV" value={hasClass ? preview.hp.max : '—'} />
                  <Tile icon="⛨" label="CA" value={preview.armorClass} />
                  <Tile icon="⚡" label="Ini" value={formatModifier(stats.initiative)} />
                  <Tile icon="➜" label="Desl" value={`${stats.speed}`} />
                </div>
              </div>
              <div className="preview-section">
                <span className="eyebrow">Atributos</span>
                <div className="mini-abilities">
                  {ABILITIES.map((a) => (
                    <div key={a} className="mini-ability">
                      <span className="a">{ABILITY_ABBR[a]}</span>
                      <span className="s">{preview.abilities[a]}</span>
                      <span className={`m ${stats.modifiers[a] >= 0 ? 'pos' : ''}`}>
                        {formatModifier(stats.modifiers[a])}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
              <div className="preview-section">
                <span className="eyebrow">Salvaguardas</span>
                <div className="save-list">
                  {ABILITIES.map((a) => (
                    <span key={a} className={hasClass && stats.saves[a].proficient ? 'prof' : ''}>
                      <span>
                        <i className="dot" />
                        {ABILITY_ABBR[a]}
                      </span>
                      <b>{formatModifier(stats.saves[a].bonus)}</b>
                    </span>
                  ))}
                </div>
              </div>
              <div className="preview-section">
                <span className="eyebrow">Perícias</span>
                {skillAlloc.skills.length ? (
                  <div className="save-list">
                    {skillAlloc.skills.map((s) => (
                      <span key={s} className="prof">
                        <span>
                          <i className="dot" />
                          {SKILLS[s as keyof typeof SKILLS].name}
                        </span>
                        <b>{formatModifier(stats.skills[s as keyof typeof SKILLS].bonus)}</b>
                      </span>
                    ))}
                  </div>
                ) : (
                  <span className="muted small">
                    <i>Nenhuma ainda.</i>
                  </span>
                )}
                <div className="row between small muted" style={{ marginTop: 10 }}>
                  <span>
                    PB <b style={{ color: 'var(--gold)' }}>{formatModifier(stats.proficiencyBonus)}</b>
                  </span>
                  <span>
                    Perc. passiva <b style={{ color: 'var(--ink)' }}>{stats.passivePerception}</b>
                  </span>
                </div>
              </div>
            </div>

            <div className="preview-card">
              <div className="preview-section status-row">
                <span className="eyebrow" style={{ margin: 0 }}>
                  Status
                </span>
                <span className={`badge ${blocking.length ? 'warn' : 'ok'}`}>
                  {blocking.length ? 'Rascunho' : 'Pronta'}
                </span>
              </div>
              {pending.length > 0 && (
                <div className="preview-section">
                  <span className="eyebrow accent">Pendências ({pending.length})</span>
                  <ul className="pending">
                    {pending.map((p) => (
                      <li key={p.text}>
                        <button onClick={() => go(p.step)}>
                          <span>
                            {p.text}
                            {!p.blocking && (
                              <span className="muted small" style={{ display: 'block' }}>
                                Opcional
                              </span>
                            )}
                          </span>
                          <span className="go">{STEP_LABELS[p.step]} →</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
            <button className="primary cta" disabled={blocking.length > 0} onClick={create}>
              Criar ficha
            </button>
          </div>
        </aside>
      </div>
    </div>
  );
}

function unique<T>(xs: T[]): T[] {
  return [...new Set(xs)];
}
