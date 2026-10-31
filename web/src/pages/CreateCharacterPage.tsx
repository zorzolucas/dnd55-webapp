import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ABILITIES,
  ABILITY_ABBR,
  ABILITY_NAMES,
  BACKGROUNDS,
  CUSTOM_BACKGROUND_GP,
  BACKGROUNDS_2014,
  BACKGROUND_SKILLS,
  grantsAllSkills,
  CLASS_SKILL_CHOICES,
  CLASSES,
  CLASS_IDS,
  POINT_BUY_BUDGET,
  SKILLS,
  SKILL_KEYS,
  SPECIES,
  SPECIES_2014,
  MULTICLASS_PROFICIENCIES,
  SPECIES_SKILL_CHOICES,
  STANDARD_ARRAY,
  abilityModifier,
  ALL_KEYS,
  ALL_LANGUAGE_KEYS,
  BACKGROUND_ORIGIN,
  CLASS_FEATURE_GRANTS,
  CLASS_FEATURE_GRANTS_2014,
  CLASS_ORDERS,
  CLASS_TOOL_GRANTS,
  CLASS_TRAINING,
  ORIGIN_LANGUAGES,
  subclassGrants,
  type FeatureGrant,
  allocate,
  allocateExpertise,
  grantSources,
  isEmptyGrant,
  mergeGrants,
  profKey,
  profKind,
  profValue,
  resolveAbilityGrant,
  resolveSpellGrant,
  skillsOf,
  valuesOf,
  meetsMulticlass,
  meetsRequirements,
  multiclassSkillChoice,
  applyBonus,
  applyCatalogChoices,
  catalogKey,
  catalogSpellcasting,
  spellAccess,
  spellListFor,
  contentVisible,
  editionMode,
  deriveStats,
  formatModifier,
  proficiencyBonus,
  totalLevel,
  newCharacterSheet,
  armorEffects,
  pointBuyCost,
  roll4d6DropLowest,
  suggestedMaxHp,
  raceBonus,
  raceBonusSlots,
  validateBackgroundBonus,
  customBackground,
  validateMaxScores,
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
  type EquipmentItem,
  type EquipmentOption,
  type CatalogItem,
  resolveWeaponChoices,
  weaponChoiceFilter,
  type ExpertiseSource,
  type FeatChoiceState,
  type GrantSet,
  type ProfKind,
  type ProfPicks,
  type ProfSource,
  type ResolvedProfSource,
  type Skill,
} from '@dnd55/shared';
import { CatalogList, RulesText, SourceTag } from '../components/CatalogList';
import { matchSpell, NO_SPELL_FILTER, SpellFilters, type SpellFilter } from '../components/SpellFilters';
import { SkillFilter } from '../components/SkillFilter';
import { FeatChoices, spellDetails } from '../components/FeatChoices';
import { SectionHead, Tile } from '../components/ui';
import { spellListNotes } from '../lib/spellLists';
import { api } from '../lib/api';
import { roll3d, type Die } from '../lib/dice3d';
import {
  defaultWizardState,
  levelUpState,
  type LevelTarget,
  type Method,
  type Scores,
  type WizardState,
} from '../lib/characterWizard';
import { useCharacterCatalog, useClassDetail, useClassDetails, useItemCatalog, useSpellCatalog } from '../lib/catalog';
import { EditionTag, useEdition } from '../lib/edition';
import { circle, classLabelText, feet, num, t, term, terms, tk } from '../lib/i18n';

// Assistente que segue o fluxo de criação do PHB 2024 (docs/criacao-de-ficha.md).
// Etapas navegáveis em qualquer ordem, com prévia da ficha e pendências ao lado.
// Com o catálogo do 5etools no servidor, as listas vêm de todos os livros
// (classes, subclasses, espécies, antecedentes, talentos, magias e itens) e o
// texto das regras vai para a ficha; sem ele, valem as listas do SRD.

type Step = 'level' | 'identity' | 'class' | 'abilities' | 'prof' | 'magic' | 'equip' | 'review';
const STEP_LABELS: Record<Step, string> = {
  level: tk('Novo nível'),
  identity: tk('Identidade'),
  class: tk('Classe'),
  abilities: tk('Atributos + Antecedente'),
  prof: tk('Proficiências'),
  magic: tk('Talentos e magias'),
  equip: tk('Equipamento'),
  review: tk('Revisão'),
};

const ALIGNMENTS = [
  tk('Leal e Bom'),
  tk('Neutro e Bom'),
  tk('Caótico e Bom'),
  tk('Leal e Neutro'),
  tk('Neutro'),
  tk('Caótico e Neutro'),
  tk('Leal e Mau'),
  tk('Neutro e Mau'),
  tk('Caótico e Mau'),
];

const CLASS_BLURB: Record<ClassId, [string, string]> = {
  barbarian: ['🪓', tk('Fúria e resistência na linha de frente.')],
  bard: ['🎵', tk('Inspira aliados e resolve tudo com palavras e magia.')],
  cleric: ['✨', tk('Canaliza o poder divino para curar e proteger.')],
  druid: ['🌿', tk('Magia primal e a Forma Selvagem.')],
  fighter: ['⚔️', tk('Mestre das armas, versátil em qualquer combate.')],
  monk: ['👊', tk('Golpes rápidos movidos por disciplina interior.')],
  paladin: ['🛡️', tk('Juramento sagrado, armadura pesada e Golpe Divino.')],
  ranger: ['🏹', tk('Explorador e caçador com magia da natureza.')],
  rogue: ['🗝️', tk('Furtividade, perícias e Ataque Furtivo.')],
  sorcerer: ['🔥', tk('Magia inata moldada com Metamagia.')],
  warlock: ['👁️', tk('Pacto com um patrono e Invocações Místicas.')],
  wizard: ['📖', tk('Grimório vasto e o maior repertório de magias.')],
  artificer: ['⚙️', tk('Inventor que infunde itens com magia.')],
};

const SIZE_NAMES: Record<string, string> = {
  Tiny: tk('Minúsculo'),
  Small: tk('Pequeno'),
  Medium: tk('Médio'),
  Large: tk('Grande'),
};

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

// Talento escolhido em algum lugar (origem, espécie ou por nível), com as escolhas dele.
interface FeatInstance {
  key: string;
  label: string;
  feat: CatalogFeat;
  step: Step;
  presetOption?: number;
  option?: boolean; // opção de classe (invocação, pacto...), não talento
}

// Opção de classe com magias vista como talento só de magias, para reaproveitar as escolhas.
const optionAsFeat = (o: CatalogOptionalFeature): CatalogFeat => ({
  ...o,
  category: '',
  exclusiveCategories: [],
  grants: { fixed: [], choices: [] },
  expertise: 0,
  weapons: [],
  armor: [],
  abilities: [],
  saveFromAbility: false,
  repeatable: false,
});

const lc = (s: string) => s.toLowerCase();

const KIND_SECTIONS: [ProfKind, string, string][] = [
  ['skill', '🎯', tk('Perícias')],
  ['tool', '🧰', tk('Ferramentas')],
  ['lang', '🗣️', tk('Idiomas')],
];
const ANY_LABEL: Record<ProfKind, string> = {
  skill: tk('Qualquer perícia'),
  tool: tk('Qualquer ferramenta'),
  lang: tk('Qualquer idioma'),
};

// Erro de bônus de atributo vindo de shared ("FOR não pode passar de 20.", "STR não pode…").
function bonusErrorText(e: string): string {
  const m = /^(\S+) não pode passar de 20\.$/.exec(e);
  if (!m) return t(e);
  const a = ABILITIES.find((x) => ABILITY_ABBR[x] === m[1] || x.toUpperCase() === m[1]);
  return t('{ability} não pode passar de 20.', { ability: a ? t(ABILITY_ABBR[a]) : m[1] });
}
// Área mista (ex.: Skilled, perícia ou ferramenta) fica com as perícias.
function mainKind(r: ResolvedProfSource): ProfKind {
  if (r.id.startsWith('extra:')) return r.id.slice(6) as ProfKind;
  const kinds = new Set([...r.fixed, ...r.repeated, ...(r.choice?.from ?? [])].map(profKind));
  return kinds.has('skill') ? 'skill' : kinds.has('tool') ? 'tool' : 'lang';
}
function ProfButton({
  k,
  on,
  locked,
  taken,
  disabled,
  expertise,
  bonus,
  onClick,
}: {
  k: string;
  on?: boolean;
  locked?: boolean;
  taken?: string;
  disabled?: boolean;
  expertise?: boolean;
  bonus?: number;
  onClick?: () => void;
}) {
  const skill = profKind(k) === 'skill' ? (profValue(k) as Skill) : undefined;
  return (
    <button
      className={`skill-toggle ${on ? 'on' : ''} ${locked ? 'locked' : ''} ${taken ? 'taken' : ''}`}
      disabled={locked || disabled}
      title={
        locked
          ? t('Dada por esta fonte; não pode ser removida')
          : taken
            ? t('Já vem de: {taken}', { taken })
            : undefined
      }
      onClick={onClick}
    >
      <span>
        {locked ? '🔒 ' : expertise && on ? '⭐ ' : ''}
        {profName(k)}
        {skill && <span className="abbr"> {t(ABILITY_ABBR[SKILLS[skill].ability])}</span>}
        {taken && <span className="abbr"> · {taken}</span>}
      </span>
      {bonus !== undefined && <strong>{formatModifier(bonus)}</strong>}
    </button>
  );
}

const profName = (k: string) =>
  profKind(k) === 'skill' ? term(SKILLS[profValue(k) as Skill]?.name ?? profValue(k)) : term(profValue(k));

function toggle(list: string[], key: string, max = Infinity): string[] {
  if (list.includes(key)) return list.filter((k) => k !== key);
  return list.length >= max ? list : [...list, key];
}

// Edição guiada: o assistente abre com as escolhas da ficha e salva por cima dela.
export interface WizardEdit {
  sheet: CharacterSheet;
  initial: WizardState;
  legacy: boolean; // ficha sem registro da criação
  // Subir de nível: começa com um nível a mais e mostra só as etapas que mudam.
  levelUp?: boolean;
  // extraHp: PV rolados ao subir de nível menos a média fixa.
  save(next: CharacterSheet, keepInventory: boolean, extraHp?: number): Promise<void>;
  cancel(): void;
}

export function CreateCharacterPage({ edit }: { edit?: WizardEdit } = {}) {
  const navigate = useNavigate();
  const levelUp = !!edit?.levelUp;
  // Subir de nível: por padrão o nível novo vai para a classe inicial.
  const [target, setTarget] = useState<LevelTarget | null>(() =>
    levelUp && totalLevel(edit!.sheet) < 20 ? { index: 0 } : null,
  );
  const [init] = useState<WizardState>(() => {
    const s = edit?.initial ?? defaultWizardState();
    return target ? { ...s, ...levelUpState(s, target) } : s;
  });
  const [hpMode, setHpMode] = useState<'average' | 'roll'>('average');
  const [hpRoll, setHpRoll] = useState<number | null>(null);
  const [step, setStep] = useState<Step>(levelUp ? 'level' : 'identity');
  // Na edição todas as etapas contam como vistas (carrega magias e itens já de início).
  const [visited, setVisited] = useState<Set<Step>>(
    new Set(edit ? ['level', 'identity', 'class', 'abilities', 'prof', 'magic', 'equip', 'review'] : ['identity']),
  );
  const [error, setError] = useState('');
  const [keepInventory, setKeepInventory] = useState(true);
  const [saving, setSaving] = useState(false);

  const { data: catalog } = useCharacterCatalog();
  const cat = catalog?.available ? catalog : null;
  // A edição vem do topo (a página recomeça se ela mudar); na edição guiada, da ficha.
  const top = useEdition();
  const edition = edit ? (edit.sheet.edition ?? '55') : top.edition;
  const mode = editionMode(edition);
  const is2014 = edition === '2014';
  // Vocabulário e listas do SRD de cada edição (2014: "raça").
  const speciesWord = is2014 ? 'Raça' : 'Espécie';
  const speciesList = is2014 ? SPECIES_2014 : SPECIES;
  const backgroundList = is2014 ? BACKGROUNDS_2014 : BACKGROUNDS;
  const visible = <T extends Parameters<typeof contentVisible>[0]>(xs: T[]) => xs.filter((x) => contentVisible(x, mode));

  const [concept, setConcept] = useState(init.concept);

  // Escolhas do catálogo (chaves "Nome|LIVRO").
  const [pick, setPick] = useState(init.pick);
  const [picks, setPicks] = useState(init.picks);
  const [customBg, setCustomBg] = useState(init.customBg);
  const [masteries, setMasteries] = useState(init.masteries);
  const [spellSel, setSpellSel] = useState(init.spellSel); // por classe
  const [spellOpt, setSpellOpt] = useState(init.spellOpt);
  const [multi, setMulti] = useState(init.multi);
  const [allSpells, setAllSpells] = useState(init.allSpells);
  // Filtros por escola, círculo e tipo em cada lista de magias (só na tela, não vão para a ficha).
  const [spellFilters, setSpellFilters] = useState<Record<string, SpellFilter>>({});
  // Perícias desejadas no filtro de antecedentes (só na tela).
  const [bgSkills, setBgSkills] = useState<Skill[]>([]);
  const [equipSel, setEquipSel] = useState(init.equipSel);
  const [equipPicks, setEquipPicks] = useState(init.equipPicks); // armas à escolha, por grupo:opção:item:unidade

  // Atributos
  const [method, setMethod] = useState<Method>(init.method);
  const [pool, setPool] = useState<number[]>(init.pool);
  const [assign, setAssign] = useState(init.assign);
  const [pointBuy, setPointBuy] = useState<Scores>(init.pointBuy);
  const [manual, setManual] = useState<Scores>(init.manual);
  const [bonusMode, setBonusMode] = useState(init.bonusMode);
  const [bonusPicks, setBonusPicks] = useState(init.bonusPicks);
  const [racePicks, setRacePicks] = useState(init.racePicks);
  const [raceAlt, setRaceAlt] = useState(init.raceAlt);
  const [tasha, setTasha] = useState(init.tasha);

  // Proficiências
  const [profPicks, setProfPicks] = useState<ProfPicks>(init.profPicks);
  // Customização completa (regra do mestre): libera perícias, ferramentas, idiomas,
  // armas, armaduras e talento. Sem ela, tudo vem das escolhas anteriores.
  const [customAll, setCustomAll] = useState(init.customAll);
  const [prof, setProf] = useState(init.prof);
  const [featState, setFeatState] = useState(init.featState);
  const [orders, setOrders] = useState(init.orders); // Ordem Divina/Primal (PHB 2024)
  const setFeat = (key: string, st: FeatChoiceState) => setFeatState({ ...featState, [key]: st });

  // ---- Catálogo: o que está escolhido ----
  const find = <T extends { name: string; source: string }>(xs: T[] | undefined, key: string) =>
    key ? xs?.find((x) => catalogKey(x) === key) : undefined;
  const cls = find(cat?.classes, pick.cls);
  const subclass = find(cls?.subclasses, pick.sub);
  const species = find(cat?.species, pick.species);
  const background = customBg.on
    ? customBackground(edition, {
        name: customBg.name,
        base: find(cat?.backgrounds, customBg.base),
        feature: { name: customBg.featureName, text: customBg.featureText },
      })
    : find(cat?.backgrounds, pick.background);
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

  const backgroundBonus = useMemo(() => {
    const out: Partial<Scores> = {};
    const amounts = bonusMode === '2-1' ? [2, 1] : [1, 1, 1];
    amounts.forEach((v, i) => {
      const a = bonusPicks[i];
      if (a) out[a] = (out[a] ?? 0) + v;
    });
    return out;
  }, [bonusMode, bonusPicks]);
  // 2014: o bônus vem da raça (fixo e/ou à escolha), ou livre com a origem customizada do Tasha.
  const raceOptions = species?.abilities ?? [];
  const raceOption = raceOptions[Math.min(raceAlt, raceOptions.length - 1)];
  const raceSlots = is2014 ? raceBonusSlots(raceOption, tasha || !species) : [];
  const race = raceBonus(raceSlots, racePicks);
  const bonus = is2014 ? race.bonus : backgroundBonus;
  // Antecedente 2024 diz quais três atributos podem subir; antigo deixa livre.
  const bonusAbilities: readonly Ability[] = background?.abilities.length ? background.abilities : ABILITIES;

  const casters = allClasses
    .map((k) => {
      const scores = applyBonus(partialBase, bonus);
      return {
        ...k,
        sc: catalogSpellcasting(k.cls, k.subclass, k.level, scores)!,
        list: spellListFor(k.cls, k.subclass, k.level, scores, spellOpt[k.key]),
      };
    })
    .filter((k) => k.sc);
  const { data: spellCatalog } = useSpellCatalog(
    !!cat && (visited.has('magic') || visited.has('review') || visited.has('prof') || !!find(cat?.species, pick.species)?.spells),
  );
  const { data: itemCatalog } = useItemCatalog(!!cat && (visited.has('equip') || visited.has('magic')));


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

  // Lista de magias de cada classe conjuradora, até o círculo que ela alcança sozinha,
  // com o que a classe e a subclasse acrescentam. As magias fora da lista que cabem numa
  // escolha limitada (escola livre do Cavaleiro Arcano 2014, Segredos Mágicos 2014)
  // aparecem também; acabadas as escolhas, ficam desabilitadas.
  const casterSig = casters.map((k) => `${k.key}:${JSON.stringify(k.list)}`).join(',');
  const spellLists = useMemo(() => {
    const out: Record<string, CatalogSpell[]> = {};
    for (const k of casters) {
      const acc = spellAccess(k.list ? [k.list] : [], []);
      out[k.key] = (spellCatalog ?? []).filter((s) => contentVisible(s, mode) && (allSpells || !!acc(s)));
    }
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [spellCatalog, casterSig, mode, allSpells]);
  const chosenFor = (key: string) => (spellCatalog ?? []).filter((s) => (spellSel[key] ?? []).includes(catalogKey(s)));
  const chosenSpells = (spellCatalog ?? []).filter((s) =>
    casters.some((k) => (spellSel[k.key] ?? []).includes(catalogKey(s))),
  );
  // Opções de magias da subclasse (Afinidade da Alma Divina, terreno do Círculo da Terra…).
  const spellOptionsOf = (k: ClassEntry) => (k.subclass && k.detail?.subclasses[catalogKey(k.subclass)]?.spellOptions) || [];
  const subSpellOption = (k: ClassEntry) => {
    const opts = spellOptionsOf(k);
    return opts.find((o) => o.name === spellOpt[k.key]) ?? opts[0];
  };
  // Nome da opção: terreno, Afinidade, tipo de Gênio ou, sem nome, as magias dela.
  const optionLabel = (o: { name: string }) =>
    o.name
      .split(', ')
      .map((n) => (term(n) !== n ? term(n) : term(n, 'spell')))
      .join(', ');
  const prepSig = allClasses
    .map((k) => `${k.key}:${k.subclass?.name}:${k.level}:${!!k.detail}:${spellOpt[k.key] ?? ''}`)
    .join(',');
  // Magias que a classe e a subclasse dão (sempre preparadas), por classe: as que já
  // valem no nível atual e as próximas, para mostrar na etapa de magias.
  const classGranted = useMemo(() => {
    if (!spellCatalog) return [];
    const byName = (n: string) => {
      const all = spellCatalog.filter((s) => s.name.toLowerCase() === n.toLowerCase());
      return all.find((s) => s.legacy === is2014) ?? all[0];
    };
    return allClasses.flatMap((k) => {
      const sd = k.subclass && k.detail?.subclasses[catalogKey(k.subclass)];
      const sub = subSpellOption(k)?.spells ?? (sd ? sd.spells : []);
      const groups = [...(k.detail?.spells ?? []), ...sub]
        .map((g) => ({ level: g.level, spells: g.spells.map(byName).filter((s): s is CatalogSpell => !!s) }))
        .filter((g) => g.spells.length);
      if (!groups.length) return [];
      const now = groups.filter((g) => g.level <= k.level).flatMap((g) => g.spells);
      const later = [...new Set(groups.map((g) => g.level).filter((l) => l > k.level))]
        .sort((a, b) => a - b)
        .map((level) => ({ level, spells: groups.filter((g) => g.level === level).flatMap((g) => g.spells) }));
      const name = term(CLASSES[k.cls.classId].name);
      return [{ key: k.key, label: k.subclass ? `${name} (${term(k.subclass.name)})` : name, now, later }];
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prepSig, spellCatalog, is2014]);
  const alwaysPrepared: CatalogSpell[] = useMemo(() => {
    const seen = new Set<string>();
    return classGranted.flatMap((g) => g.now).filter((s) => !seen.has(s.name.toLowerCase()) && !!seen.add(s.name.toLowerCase()));
  }, [classGranted]);

  const equipGroups: { id: string; label: string; options: EquipmentOption[] }[] = [
    ...(cls?.equipment ?? []).map((options, i) => ({ id: `c${i}`, label: `Classe: ${cls!.name}`, options })),
    ...(background?.equipment ?? []).map((options, i) => ({ id: `b${i}`, label: `Antecedente: ${background!.name}`, options })),
  ].filter((g) => g.options.length);
  // Armas do livro básico da edição para as opções "arma à escolha" (sem as armas de fogo do DMG).
  const choiceWeapons = useMemo(() => {
    const byName = new Map<string, CatalogItem>();
    for (const i of itemCatalog ?? []) {
      if (!i.weapon || i.rarity || !['PHB', 'XPHB'].includes(i.source) || !contentVisible(i, mode)) continue;
      const prev = byName.get(i.name);
      if (!prev || (prev.legacy && !i.legacy)) byName.set(i.name, i);
    }
    return [...byName.values()].sort((a, b) => term(a.name, 'item').localeCompare(term(b.name, 'item')));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [itemCatalog, mode]);
  const equipPickKey = (g: string, o: string, i: number, u: number) => `${g}:${o}:${i}:${u}`;
  const chosenEquipment = useMemo(() => {
    const items: EquipmentItem[] = [];
    let gp = 0;
    for (const g of equipGroups) {
      const opt = g.options.find((o) => o.key === equipSel[g.id]) ?? g.options[0];
      items.push(...resolveWeaponChoices(opt.items, (i, u) => equipPicks[equipPickKey(g.id, opt.key, i, u)], choiceWeapons));
      gp += opt.gp;
    }
    return { items, gp };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cls, background, equipSel, equipPicks, choiceWeapons]);
  // Armas à escolha ainda sem arma (o rótulo continua no lugar).
  const missingWeapons = chosenEquipment.items.filter((it) => weaponChoiceFilter(it.choice)).length;

  const bonusError = base ? (is2014 ? validateMaxScores(base, bonus) : validateBackgroundBonus(base, bonus)) : null;
  const pbCost = pointBuyCost(pointBuy);
  const classId: ClassId = cls?.classId ?? (concept.classId || 'fighter');
  const classInfo = CLASSES[classId];
  const hasClass = !!(cls || concept.classId);
  const className = cls ? `${classInfo.name}` : classInfo.name;
  const subclassName = subclass?.name ?? concept.subclass;
  const speciesName = species?.name ?? concept.species;
  const backgroundName = background?.name ?? concept.background;
  const originFeatName = originFeat
    ? background?.featRef && background.feat && background.featRef.name === originFeat.name.toLowerCase()
      ? background.feat
      : originFeat.name
    : customAll || (customBg.on && !cat)
      ? prof.originFeat
      : is2014 || customBg.on
        ? ''
        : (BACKGROUND_ORIGIN[concept.background]?.feat ?? '');
  // Armas e armaduras da classe (catálogo ou PHB 2024).
  const training = cls
    ? { weapons: cls.weapons, armor: cls.armor }
    : hasClass
      ? CLASS_TRAINING[classId]
      : { weapons: '', armor: { light: false, medium: false, heavy: false, shields: false } };

  // ---- Talentos e opções de classe: só o que o personagem pode pegar ----
  const baseArmor = customAll ? { ...prof.armor } : { ...training.armor };
  if (!customAll) for (const e of extraClasses) for (const a of MULTICLASS_PROFICIENCIES[e.cls.classId].armor) baseArmor[a] = true;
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
        ...(['light', 'medium', 'heavy'] as const).filter((a) => baseArmor[a]),
        ...(baseArmor.shields ? ['shield'] : []),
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
  const takenFeatCats = new Set(
    [...takenOptions.filter((o): o is CatalogFeat => 'category' in o), ...(originFeat ? [originFeat] : [])].map((f) => f.category),
  );
  const unavailable = (o: CatalogFeat | CatalogOptionalFeature) => {
    if ('category' in o) {
      if (!o.repeatable && reqCtx.feats.includes(lc(o.name))) return true;
      if (o.exclusiveCategories.some((c) => takenFeatCats.has(c))) return true;
    }
    return false;
  };

  // ---- Talentos com escolhas próprias: de origem, da espécie (Humano) e por nível ----
  const speciesFeat = species?.featChoice ? find(cat?.feats, pick.speciesFeat) : undefined;
  // Antecedente que já define a opção (ex.: Magic Initiate (Wizard)).
  const bgFeatOption = /\(([^)]+)\)/.exec(background?.feat ?? '')?.[1]?.toLowerCase();
  const featInstances: FeatInstance[] = [
    ...(originFeat
      ? [
          {
            key: 'origin',
            label: originFeatName,
            feat: originFeat,
            step: 'prof' as Step,
            presetOption:
              bgFeatOption && background?.featRef?.name === originFeat.name.toLowerCase()
                ? originFeat.spells?.findIndex((o) => o.name.toLowerCase().includes(bgFeatOption))
                : undefined,
          },
        ]
      : []),
    ...(speciesFeat ? [{ key: 'speciesFeat', label: speciesFeat.name, feat: speciesFeat, step: 'prof' as Step }] : []),
    ...activePicks
      .filter((a) => a.pick.kind === 'feat')
      .flatMap((a) =>
        (validPicks[a.key] ?? []).flatMap((k) => {
          const f = optionOf(a, k) as CatalogFeat | undefined;
          return f ? [{ key: `${a.key}|${k}`, label: f.name, feat: f, step: 'magic' as Step }] : [];
        }),
      ),    // Opções de classe com magias (invocações, pactos, disciplinas, estilos de luta 2014):
    // usam as mesmas escolhas de magia dos talentos.
    ...activePicks
      .filter((a) => a.pick.kind !== 'feat')
      .flatMap((a) =>
        (validPicks[a.key] ?? []).flatMap((k) => {
          const o = optionOf(a, k) as CatalogOptionalFeature | undefined;
          return o?.spells ? [{ key: `${a.key}|${k}`, label: o.name, feat: optionAsFeat(o), step: 'magic' as Step, option: true }] : [];
        }),
      ),
  ];
  const featStateOf = (i: FeatInstance): FeatChoiceState => ({
    ...featState[i.key],
    ...(i.presetOption !== undefined && i.presetOption >= 0 ? { option: i.presetOption } : {}),
  });
  // Magias dadas por talento ou raça: na 2014, a versão 2014 de cada magia.
  const grantSpells = useMemo(() => (spellCatalog ?? []).filter((s) => !is2014 || s.legacy), [spellCatalog, is2014]);
  const featResults = featInstances.map((inst) => {
    const st = featStateOf(inst);
    const label = st.ability ? `${inst.label}, ${ABILITY_ABBR[st.ability]}` : inst.label;
    return {
      inst,
      st,
      spells: resolveSpellGrant(inst.feat.spells, st, grantSpells, charLevel, label),
      ab: resolveAbilityGrant(inst.feat.abilities, st),
    };
  });
  const speciesSpells = species?.spells
    ? resolveSpellGrant(species.spells, featState.species, grantSpells, charLevel, `${speciesWord}: ${species.name}`)
    : undefined;
  const withFeatBonus = (scores: Scores): Scores => {
    const out = { ...scores };
    for (const r of featResults)
      for (const [a, n] of Object.entries(r.ab.bonus) as [Ability, number][]) out[a] = Math.max(out[a], Math.min(r.ab.max, out[a] + n));
    return out;
  };
  const featSaves = featResults.filter((r) => r.inst.feat.saveFromAbility).flatMap((r) => r.ab.chosen);

  // ---- Proficiências: cada fonte na sua área ----
  const profSources: ProfSource[] = [];
  const addGrants = (id: string, label: string, g: GrantSet | undefined) => profSources.push(...grantSources(id, label, g));
  const skillGrant = (c: { from: Skill[]; count: number } | undefined): GrantSet | undefined =>
    c && { fixed: [], choices: [{ from: c.from.map((k) => profKey('skill', k)), count: c.count }] };
  if (backgroundName)
    addGrants(
      'background',
      `${t('Antecedente')}: ${term(backgroundName)}`,
      background
        ? background.grants
        : mergeGrants(
            { fixed: (BACKGROUND_SKILLS[concept.background] ?? []).map((k) => profKey('skill', k)), choices: [] },
            BACKGROUND_ORIGIN[concept.background]?.tools,
          ),
    );
  if (speciesName)
    addGrants(
      'species',
      `${t(speciesWord)}: ${term(speciesName)}`,
      species ? species.grants : skillGrant(SPECIES_SKILL_CHOICES[concept.species]),
    );
  if (hasClass) {
    addGrants(
      'class',
      `${t('Classe')}: ${term(classInfo.name)}`,
      skillGrant(cls?.skillChoices ?? CLASS_SKILL_CHOICES[classId]),
    );
    addGrants(
      'class-tools',
      `${t('Classe')}: ${term(classInfo.name)}`,
      cls ? cls.toolGrants : CLASS_TOOL_GRANTS[classId],
    );
  }
  // 2014: os idiomas vêm da raça e do antecedente.
  if (!is2014) addGrants('languages', t('Idiomas de origem (Comum + 2)'), ORIGIN_LANGUAGES);
  for (const e of extraBase) {
    const label = t('{name} (multiclasse)', { name: term(CLASSES[e.cls.classId].name) });
    addGrants(
      `multi:${e.key}`,
      label,
      skillGrant(multiclassSkillChoice(e.cls.classId, e.cls.skillChoices, [...SKILL_KEYS])),
    );
    addGrants(`multi-tools:${e.key}`, label, MULTICLASS_PROFICIENCIES[e.cls.classId].tools);
  }
  // Características de classe e subclasse (Expertise, Thieves' Cant, Deft Explorer…).
  const expertiseSources: ExpertiseSource[] = [];
  const featureClasses = allClasses.length
    ? allClasses.map((k) => ({
        classId: k.cls.classId,
        level: k.level,
        sub: k.subclass && catalogKey(k.subclass),
        subclassLevel: k.cls.subclassLevel,
      }))
    : hasClass
      ? [{ classId, level: concept.level, sub: undefined, subclassLevel: 3 }]
      : [];
  // Armas, armaduras e salvaguardas das características (Lâmina Maldita, domínios…).
  const featureTraining: FeatureGrant[] = [];
  for (const k of featureClasses) {
    const name = term(CLASSES[k.classId].name);
    const order = !is2014 ? CLASS_ORDERS[k.classId]?.options.find((o) => o.name === orders[k.classId])?.grant : undefined;
    const active = [
      ...((is2014 ? CLASS_FEATURE_GRANTS_2014 : CLASS_FEATURE_GRANTS)[k.classId] ?? []),
      ...subclassGrants(k.sub, k.subclassLevel),
      ...(order ? [order] : []),
    ].filter((f) => f.level <= k.level);
    featureTraining.push(...active);
    // Só as que dão perícias, ferramentas, idiomas ou especialização entram no id das escolhas.
    active
      .filter((f) => f.grants || f.expertise)
      .forEach((f, i) => {
        const id = `feature:${k.classId}:${i}`;
        addGrants(id, `${name}: ${term(f.label, 'feature')}`, f.grants);
        if (f.expertise)
          expertiseSources.push({
            id: `exp:${id}`,
            label: `${name}: ${term(f.label, 'feature')}`,
            count: f.expertise,
            from: f.expertiseFrom,
          });
      });
  }
  for (const r of featResults) {
    addGrants(`feat:${r.inst.key}`, `${t('Talento')}: ${term(r.inst.label, 'feature')}`, r.inst.feat.grants);
    if (r.inst.feat.expertise)
      expertiseSources.push({
        id: `exp:feat:${r.inst.key}`,
        label: `${t('Talento')}: ${term(r.inst.label, 'feature')}`,
        count: r.inst.feat.expertise,
      });
  }
  const profAlloc = allocate(profSources, profPicks, customAll);
  const proficientSkills = skillsOf(profAlloc.keys);
  const expAlloc = allocateExpertise(expertiseSources, profPicks, proficientSkills);
  const sourceLabel = (id: string | undefined) => (id ? (profAlloc.sources.find((r) => r.id === id)?.label ?? '') : '');

  // Armas e armaduras: da classe, multiclasse e talentos (editáveis só na customização completa).
  const derivedWeapons = [
    ...new Set(
      [
        training.weapons,
        ...extraClasses.map((e) => MULTICLASS_PROFICIENCIES[e.cls.classId].weapons),
        ...featureTraining.flatMap((f) => f.weapons ?? []),
        ...featResults.flatMap((r) => r.inst.feat.weapons),
      ]
        .flatMap((w) => w.split(/,\s*/))
        .filter(Boolean),
    ),
  ].join(', ');
  const derivedArmor = { ...baseArmor };
  if (!customAll) for (const a of [...featureTraining.flatMap((f) => f.armor ?? []), ...featResults.flatMap((r) => r.inst.feat.armor)]) derivedArmor[a] = true;
  const featureSaves = featureTraining.flatMap((f) => f.saves ?? []);
  const weaponsText = customAll ? prof.weaponProficiencies : derivedWeapons;
  const armorTraining = customAll ? prof.armor : derivedArmor;

  function chooseMethod(m: Method) {
    setMethod(m);
    setAssign(Object.fromEntries(ABILITIES.map((a) => [a, null])) as Record<Ability, number | null>);
    if (m === 'standardArray') setPool(STANDARD_ARRAY);
    if (m === 'roll') {
      // 6 × 4d6: os 24 dados caem na tela de uma vez.
      const dice: Die[] = [];
      const rng = () => {
        const r = Math.random();
        dice.push({ sides: 6, value: 1 + Math.floor(r * 6) });
        return r;
      };
      setPool(Array.from({ length: 6 }, () => roll4d6DropLowest(rng)).sort((a, b) => b - a));
      void roll3d(dice);
    }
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
    setEquipPicks({});
    setConcept({ ...concept, classId: c.classId, subclass: '' });
    setProfPicks({ ...profPicks, class: [], 'class-tools': [] });
  }

  function chooseSpecies(s: CatalogSpecies) {
    setPick({ ...pick, species: catalogKey(s), size: '', speciesFeat: '' });
    setRacePicks([]);
    setRaceAlt(0);
    setConcept({ ...concept, species: s.name });
    setProfPicks(Object.fromEntries(Object.entries(profPicks).filter(([k]) => !k.startsWith('species') && !k.startsWith('extra:'))));
    setFeatState(Object.fromEntries(Object.entries(featState).filter(([k]) => k !== 'species' && k !== 'speciesFeat')));
  }

  function chooseBackground(b: CatalogBackground) {
    const feat = b.featRef
      ? cat?.feats.find((f) => f.name.toLowerCase() === b.featRef!.name.toLowerCase() && f.source === b.featRef!.source)
      : undefined;
    setPick({ ...pick, background: catalogKey(b), originFeat: feat ? catalogKey(feat) : '' });
    setConcept({ ...concept, background: b.name });
    setCustomBg({ ...customBg, on: false });
    clearBackgroundChoices();
  }

  function toggleCustomBackground() {
    if (!customBg.on) {
      setPick({ ...pick, background: '', originFeat: '' });
      setConcept({ ...concept, background: '' });
    }
    setCustomBg({ ...customBg, on: !customBg.on });
    clearBackgroundChoices();
  }

  function clearBackgroundEquipment() {
    const keep = ([k]: [string, unknown]) => !k.startsWith('b');
    setEquipSel(Object.fromEntries(Object.entries(equipSel).filter(keep)));
    setEquipPicks(Object.fromEntries(Object.entries(equipPicks).filter(keep)));
  }

  function clearBackgroundChoices() {
    setProfPicks(Object.fromEntries(Object.entries(profPicks).filter(([k]) => !k.startsWith('background') && !k.startsWith('extra:'))));
    setFeatState(Object.fromEntries(Object.entries(featState).filter(([k]) => k !== 'origin')));
    setBonusPicks(['', '', '']);
    clearBackgroundEquipment();
  }

  // Registro da criação: o estado do assistente e o que ele pôs na ficha (edição guiada).
  function buildSheet(scores: Scores): CharacterSheet {
    const sheet = buildChoices(scores);
    const state: WizardState = {
      concept,
      pick,
      picks,
      customBg,
      masteries,
      spellSel,
      spellOpt,
      multi,
      allSpells,
      equipSel,
      equipPicks,
      method,
      pool,
      assign,
      pointBuy,
      manual,
      bonusMode,
      bonusPicks,
      racePicks,
      raceAlt,
      tasha,
      profPicks,
      customAll,
      prof,
      featState,
      orders,
    };
    const ids = (xs: { id: string }[]) => xs.map((x) => x.id);
    sheet.creation = {
      v: 1,
      state,
      generated: {
        features: ids(sheet.features),
        spells: ids(sheet.spellcasting.spells),
        attacks: ids(sheet.attacks),
        items: ids(sheet.inventory),
        gp: sheet.currency.gp,
      },
    };
    return sheet;
  }

  // A ficha guarda a opção para o seletor de magias saber qual lista expandida vale.
  const chosenOption = (k: ClassEntry | undefined) => {
    const o = k && spellOptionsOf(k).length ? subSpellOption(k) : undefined;
    return o ? { spellOption: o.name.slice(0, 80) } : {};
  };

  function buildChoices(scores: Scores): CharacterSheet {
    const sheet = newCharacterSheet(concept.name.trim() || t('Personagem sem nome'), classId, edition);
    sheet.playerName = concept.playerName;
    sheet.species = speciesName.slice(0, 60);
    sheet.background = backgroundName.slice(0, 60);
    if (customBg.on) sheet.backgroundDescription = customBg.description.slice(0, 4000);
    sheet.alignment = concept.alignment;
    sheet.trinket = concept.trinket;
    sheet.classes = [
      { classId, subclass: subclassName.slice(0, 80), level: concept.level, ...chosenOption(allClasses[0]) },
      ...extraClasses.map((e) => ({
        classId: e.cls.classId,
        subclass: (e.subclass?.name ?? '').slice(0, 80),
        level: e.level,
        ...chosenOption(e),
      })),
    ];
    sheet.abilities = withFeatBonus(applyBonus(scores, bonus));
    sheet.abilityCreation = { method, base: scores, backgroundBonus: bonus };
    sheet.skills = Object.fromEntries(
      proficientSkills.map((s) => [s, expAlloc.skills.includes(s) ? ('expertise' as const) : ('proficient' as const)]),
    );
    sheet.languages = valuesOf(profAlloc.keys, 'lang').join(', ').slice(0, 500);
    sheet.weaponProficiencies = weaponsText.slice(0, 500);
    sheet.toolProficiencies = valuesOf(profAlloc.keys, 'tool').join(', ').slice(0, 500);
    sheet.originFeat = originFeatName.slice(0, 80);
    sheet.armorTraining = armorTraining;
    if (featSaves.length || featureSaves.length) sheet.saveProficiencies = [...new Set([...classInfo.saves, ...featSaves, ...featureSaves])];
    if (originFeatName && !originFeat) {
      sheet.features = [
        {
          id: crypto.randomUUID(),
          name: originFeatName.slice(0, 80),
          source: `Antecedente: ${backgroundName}`,
          description: '',
        },
      ];
    }
    sheet.armorClass = armorEffects(sheet).armorClass;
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
      feats: [
        ...(speciesFeat ? [{ pick: `${speciesWord}: ${speciesName}`, feat: speciesFeat }] : []),
        ...activePicks
          .filter((a) => a.pick.kind === 'feat')
          .flatMap((a) => optionalOf(a).map((feat) => ({ pick: a.label, feat: feat as CatalogFeat }))),
      ],
      grantedSpells: [...(speciesSpells?.spells ?? []), ...featResults.flatMap((r) => r.spells.spells)],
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
  const skillBonus = (k: string) => (profKind(k) === 'skill' ? stats.skills[profValue(k) as Skill]?.bonus : undefined);

  const pending: Pending[] = [];
  if (!concept.name.trim()) pending.push({ text: t('Dê um nome ao personagem.'), step: 'identity', blocking: true });
  if (!speciesName)
    pending.push({
      text: is2014 ? t('Escolha uma raça.') : t('Escolha uma espécie.'),
      step: 'identity',
      blocking: false,
    });
  if (!hasClass) pending.push({ text: t('Escolha uma classe.'), step: 'class', blocking: true });
  if (cls && concept.level >= cls.subclassLevel && cls.subclasses.length && !subclass)
    pending.push({
      text: t('Escolha a subclasse ({title}).', { title: term(cls.subclassTitle) }),
      step: 'class',
      blocking: false,
    });
  if (!is2014)
    for (const k of featureClasses) {
      const order = CLASS_ORDERS[k.classId];
      if (order && !orders[k.classId])
        pending.push({ text: t('Escolha: {feature}.', { feature: term(order.label, 'feature') }), step: 'prof', blocking: false });
    }
  if (!base) pending.push({ text: t('Distribua todos os valores de atributo.'), step: 'abilities', blocking: true });
  if (method === 'pointBuy' && (pbCost ?? 99) > POINT_BUY_BUDGET)
    pending.push({ text: t('Pontos acima de {n}.', { n: POINT_BUY_BUDGET }), step: 'abilities', blocking: true });
  if (customBg.on && !backgroundName)
    pending.push({ text: t('Dê um nome ao antecedente personalizado.'), step: 'abilities', blocking: false });
  else if (!backgroundName) pending.push({ text: t('Escolha um antecedente.'), step: 'abilities', blocking: false });
  if (bonusError) pending.push({ text: bonusErrorText(bonusError), step: 'abilities', blocking: true });
  else if (is2014) {
    if (race.missing)
      pending.push({
        text: t('Aplique o bônus de atributo da raça (faltam {n}).', { n: race.missing }),
        step: 'abilities',
        blocking: false,
      });
  } else if (!bonusPicks.slice(0, bonusMode === '2-1' ? 2 : 3).every(Boolean))
    pending.push({ text: t('Aplique o bônus de atributo do antecedente.'), step: 'abilities', blocking: false });
  if (profAlloc.custom) {
    if (profAlloc.missing > 0)
      pending.push({
        text: t('Proficiências: escolha mais {n}.', { n: profAlloc.missing }),
        step: 'prof',
        blocking: false,
      });
  } else
    for (const r of profAlloc.sources)
      if (r.missing > 0)
        pending.push({
          text: t('{label}: escolha mais {n}.', {
            label: r.id.startsWith('extra:') ? t('Proficiência repetida') : r.label,
            n: r.missing,
          }),
          step: 'prof',
          blocking: false,
        });
  for (const r of expAlloc.sources)
    if (r.missing > 0)
      pending.push({
        text: t('{label}: escolha {n} especialização(ões).', { label: r.label, n: r.missing }),
        step: 'prof',
        blocking: false,
      });
  if (species?.featChoice && !speciesFeat)
    pending.push({
      text: t(is2014 ? '{species}: escolha o talento extra.' : '{species}: escolha o talento de origem extra.', {
        species: `${t(speciesWord)} ${term(species.name)}`,
      }),
      step: 'prof',
      blocking: false,
    });
  for (const r of featResults) {
    const n = r.spells.missing + r.ab.missing;
    if (n > 0)
      pending.push({
        text: t(r.inst.option ? '{name}: faltam {n} escolha(s).' : 'Talento {name}: faltam {n} escolha(s).', {
          name: term(r.inst.label, r.inst.option ? 'feature' : undefined),
          n,
        }),
        step: r.inst.step,
        blocking: false,
      });
  }
  if (speciesSpells?.missing)
    pending.push({
      text: t('{species}: faltam {n} escolha(s) de magia/linhagem.', {
        species: `${t(speciesWord)} ${term(speciesName)}`,
        n: speciesSpells.missing,
      }),
      step: 'identity',
      blocking: false,
    });
  if (cat && !is2014 && backgroundName && !originFeatName)
    pending.push({ text: t('Escolha o talento de origem.'), step: 'prof', blocking: false });
  for (const a of activePicks)
    if ((validPicks[a.key]?.length ?? 0) < a.count)
      pending.push({
        text: t('{label}: escolha {n}.', { label: term(a.label), n: a.count }),
        step: 'magic',
        blocking: false,
      });
  if (masteryCount && masteries.length < masteryCount)
    pending.push({ text: t('Maestria em armas: escolha {n}.', { n: masteryCount }), step: 'magic', blocking: false });
  if (missingWeapons)
    pending.push({ text: t('Equipamento: escolha {n} arma(s) à escolha.', { n: missingWeapons }), step: 'equip', blocking: false });
  if (spellCatalog)
    for (const k of casters) {
      const mine = chosenFor(k.key);
      const cantrips = mine.filter((s) => s.level === 0).length;
      const leveled = mine.length - cantrips;
      const who = casters.length > 1 ? ` (${term(CLASSES[k.cls.classId].name)})` : '';
      if (k.sc.cantrips && cantrips < k.sc.cantrips)
        pending.push({
          text: t('Truques{who}: {have} de {total}.', { who, have: cantrips, total: k.sc.cantrips }),
          step: 'magic',
          blocking: false,
        });
      if (k.sc.spells && leveled < k.sc.spells)
        pending.push({
          text: t('Magias{who}: {have} de {total}.', { who, have: leveled, total: k.sc.spells }),
          step: 'magic',
          blocking: false,
        });
    }
  // Subir de nível: a subclasse se escolhe na etapa do nível novo.
  if (levelUp) for (const p of pending) if (p.step === 'class') p.step = 'level';
  if (levelUp && !target) pending.unshift({ text: t('O personagem já está no nível 20.'), step: 'level', blocking: true });

  // ---- Subir de nível: a classe que ganha o nível, PV e o que muda ----
  const before = edit?.sheet;
  const targetIndex = !target ? -1 : 'index' in target ? target.index : allClasses.length - 1;
  const targetEntry = allClasses[targetIndex] as ClassEntry | undefined;
  const targetClassId: ClassId = targetEntry?.cls.classId ?? classId;
  const targetLevel = targetEntry?.level ?? concept.level;
  const hitDie = targetEntry?.cls.hitDie ?? CLASSES[targetClassId].hitDie;
  const averageHp = hitDie / 2 + 1;
  const extraHp = levelUp && hpMode === 'roll' && hpRoll ? hpRoll - averageHp : 0;
  // Como mergeEditedSheet: PV da ficha nova + o que a antiga tinha acima da sugestão.
  const levelUpHp = before ? Math.max(1, preview.hp.max + before.hp.max - suggestedMaxHp(before) + extraHp) : preview.hp.max;
  const newFeatures = targetEntry
    ? [
        ...(targetEntry.detail?.features ?? []).map((f) => ({ ...f, from: CLASSES[targetClassId].name })),
        ...((targetEntry.subclass && targetEntry.detail?.subclasses[catalogKey(targetEntry.subclass)]?.features) || []).map(
          (f) => ({ ...f, from: targetEntry.subclass!.name }),
        ),
      ].filter((f) => f.level === targetLevel)
    : [];
  const newPicks = targetEntry
    ? [...targetEntry.cls.picks, ...(targetEntry.subclass?.picks ?? [])].filter(
        (p) => atLevel(p.counts, targetLevel) > atLevel(p.counts, targetLevel - 1),
      )
    : [];
  const newSlots = before
    ? preview.spellcasting.slots
        .map((sl, i) => ({ circle: i + 1, from: before.spellcasting.slots[i]?.max ?? 0, to: sl.max }))
        .filter((x) => x.to !== x.from)
    : [];
  // Classes que a ficha ainda não tem, para multiclasse.
  const originalIds = new Set(
    [edit?.initial.pick.cls, ...(edit?.initial.multi ?? []).map((m) => m.cls)].map((k) => find(cat?.classes, k ?? '')?.classId),
  );
  const newClassOptions = cat && levelUp ? visible(cat.classes).filter((c) => !originalIds.has(c.classId)) : [];

  function chooseTarget(next: LevelTarget) {
    // Classe nova trocada ou desfeita: as escolhas e magias dela saem.
    const old = target && 'add' in target ? target.add : '';
    if (old && !('add' in next && next.add === old)) {
      setPicks(Object.fromEntries(Object.entries(picks).filter(([k]) => !k.startsWith(`${old}:`))));
      setSpellSel(Object.fromEntries(Object.entries(spellSel).filter(([k]) => k !== old)));
      setProfPicks(Object.fromEntries(Object.entries(profPicks).filter(([k]) => k !== `multi:${old}` && k !== `multi-tools:${old}`)));
    }
    const s = levelUpState(edit!.initial, next, { concept, multi });
    setConcept(s.concept);
    setMulti(s.multi);
    setTarget(next);
    setHpRoll(null);
  }

  function rollHp() {
    const value = 1 + Math.floor(Math.random() * hitDie);
    setHpMode('roll');
    setHpRoll(value);
    void roll3d([{ sides: hitDie, value }]);
  }
  const blocking = pending.filter((p) => p.blocking);

  // Ao subir de nível só aparecem as etapas que mudam (e as que ainda têm pendências,
  // nas fichas antigas).
  const STEPS: Step[] = levelUp
    ? (['level', 'identity', 'abilities', 'prof', 'magic', 'review'] as Step[]).filter(
        (s) => (s !== 'magic' || !!cat) && (!['identity', 'abilities'].includes(s) || s === step || pending.some((p) => p.step === s)),
      )
    : cat
      ? ['identity', 'class', 'abilities', 'prof', 'magic', 'equip', 'review']
      : ['identity', 'class', 'abilities', 'prof', 'review'];
  const stepIndex = STEPS.indexOf(step);

  function go(s: Step) {
    setStep(s);
    setVisited(new Set(visited).add(s));
    setError('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  // Na edição, as listas do catálogo precisam ter chegado para nada sumir da ficha.
  const loadingCatalog =
    !!edit &&
    !!cat &&
    (!spellCatalog || !itemCatalog || (!!cls && !detail) || extraBase.some((e) => !extraDetails[e.key]));

  async function create() {
    if (blocking.length) {
      setError(blocking[0].text);
      return;
    }
    if (edit) {
      if (loadingCatalog) return;
      setSaving(true);
      try {
        await edit.save(buildSheet(base!), keepInventory, extraHp);
      } catch (err) {
        setError((err as Error).message);
        setSaving(false);
      }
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
      setProfPicks(Object.fromEntries(Object.entries(profPicks).filter(([k]) => k !== `multi:${old}` && k !== `multi-tools:${old}`)));
    }
    setMulti(next);
  };
  const multiclassEditor = cls && cat && (
    <>
      <SectionHead
        icon="🔀"
        title={t('Multiclasse')}
        hint={t(
          'Nível de personagem {charLevel}. Cada classe nova pede 13 no atributo principal dela e no da classe inicial; as salvaguardas vêm só da classe inicial.',
          { charLevel },
        )}
      />
      {extraClasses.map((e, i) => {
        const subs = visible(e.cls.subclasses);
        return (
          <div key={e.key}>
            <div className="multi-row">
              <label className="field">
                <span className="field-label">{t('Classe')}</span>
                <select value={e.key} onChange={(ev) => updateMulti(i, { cls: ev.target.value, sub: '' })}>
                  {[e.cls, ...freeClasses].map((c) => (
                    <option key={catalogKey(c)} value={catalogKey(c)}>
                      {term(CLASSES[c.classId].name)} ({c.source})
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                <span className="field-label">{t('Nível')}</span>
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
                <span className="field-label">{e.cls.subclassTitle || t('Subclasse')}</span>
                <select
                  value={multi[i].sub}
                  disabled={!subs.length}
                  onChange={(ev) => updateMulti(i, { sub: ev.target.value })}
                >
                  <option value="">
                    {e.level < e.cls.subclassLevel
                      ? t('A partir do nível {subclassLevel}', { subclassLevel: e.cls.subclassLevel })
                      : '—'}
                  </option>
                  {subs.map((sc) => (
                    <option key={catalogKey(sc)} value={catalogKey(sc)}>
                      {term(sc.name)} ({sc.source}
                      {sc.legacy && !is2014 ? t(', pré-5.5') : ''})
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
                {t('Remover')}
              </button>
            </div>
            {finalAbilities && !meetsMulticlass(e.cls.classId, finalAbilities) && (
              <p className="muted small">
                {t('⚠ {name} pede 13 no atributo principal (o mestre pode liberar).', {
                  name: term(CLASSES[e.cls.classId].name),
                })}
              </p>
            )}
          </div>
        );
      })}
      {extraClasses.length > 0 && finalAbilities && !meetsMulticlass(cls.classId, finalAbilities) && (
        <p className="muted small">
          {t('⚠ Para multiclasse, {name} também pede 13 no atributo principal.', { name: term(classInfo.name) })}
        </p>
      )}
      {freeClasses.length > 0 && (
        <button
          disabled={charLevel >= 20}
          onClick={() => setMulti([...multi, { cls: catalogKey(freeClasses[0]), sub: '', level: 1 }])}
        >
          {t('+ Adicionar classe')}
        </button>
      )}
    </>
  );

  const keepInventoryToggle = edit && !levelUp && (
    <label className="check-row small">
      <input type="checkbox" checked={keepInventory} onChange={(e) => setKeepInventory(e.target.checked)} />
      <span>
        {t('Manter o inventário, as moedas e os ataques atuais')}
        <span className="muted" style={{ display: 'block' }}>
          {keepInventory
            ? t('O equipamento escolhido aqui não entra na ficha.')
            : t('O equipamento inicial antigo sai e entra o escolhido aqui; itens comprados depois continuam.')}
        </span>
      </span>
    </label>
  );
  const finishLabel = edit
    ? saving
      ? t('Salvando…')
      : levelUp
        ? t('Subir para o nível {level}', { level: charLevel })
        : t('Salvar alterações')
    : t('Criar ficha');

  return (
    <div>
      {edit && (
        <div className="banner">
          <span style={{ flex: 1 }}>
            {levelUp
              ? t('Subindo {name} de nível. Inventário, PV perdidos, condições, espaços de magia gastos, XP e história continuam como estão.', {
                  name: edit.sheet.name,
                })
              : t('Editando {name}. PV perdidos, condições, espaços de magia gastos, XP e história continuam como estão.', {
                  name: edit.sheet.name,
                })}
            {edit.legacy && (
              <span className="muted small" style={{ display: 'block' }}>
                {t('Esta ficha foi criada antes da edição guiada: perícias, talentos, opções de classe e magias precisam ser escolhidos de novo.')}
              </span>
            )}
          </span>
          <button onClick={edit.cancel}>{t('Cancelar')}</button>
        </div>
      )}
      <ol className="stepbar">
        {STEPS.map((s, i) => (
          <li key={s} className={s === step ? 'active' : stepDone(s) ? 'done' : ''}>
            <button onClick={() => go(s)}>
              <span className="num">{stepDone(s) ? '✓' : i + 1}</span>
              {t(STEP_LABELS[s])}
            </button>
          </li>
        ))}
      </ol>

      <div className="builder">
        <div className="builder-main">
          <div className="builder-title">
            <div>
              <span className="eyebrow accent">
                {t('Etapa {n} de {steps}', { n: stepIndex + 1, steps: STEPS.length })}
              </span>
              <h1>{t(STEP_LABELS[step])}</h1>
            </div>
            <div className="content-filter">
              <EditionTag edition={edition} />
            </div>
          </div>

          {step === 'level' && edit && (
            <>
              <SectionHead
                icon="⬆️"
                title={t('Classe do novo nível')}
                hint={
                  target
                    ? t('Nível de personagem {from} → {to}. Escolha a classe que ganha o nível ou comece uma nova (multiclasse).', {
                        from: charLevel - 1,
                        to: charLevel,
                      })
                    : t('O personagem já está no nível 20.')
                }
              />
              {target && (
                <div className="choice-grid">
                  {[
                    { classId: classId, level: edit.initial.concept.level, sub: subclassName },
                    ...extraClasses.slice(0, edit.initial.multi.length).map((e, i) => ({
                      classId: e.cls.classId,
                      level: edit.initial.multi[i].level,
                      sub: e.subclass?.name ?? '',
                    })),
                  ].map((k, i) => (
                    <button
                      key={`${k.classId}-${i}`}
                      className={`choice ${targetIndex === i && 'index' in target ? 'on' : ''}`}
                      onClick={() => chooseTarget({ index: i })}
                    >
                      <span className="emoji">{CLASS_BLURB[k.classId as ClassId][0]}</span>
                      <span>
                        <strong>
                          {term(CLASSES[k.classId as ClassId].name)} {k.level} → {k.level + 1}
                        </strong>
                        {k.sub && <span className="desc">{term(k.sub)}</span>}
                        <span className="tags">
                          <span className="tag">{t('d{hitDie}', { hitDie: CLASSES[k.classId as ClassId].hitDie })}</span>
                        </span>
                      </span>
                    </button>
                  ))}
                </div>
              )}
              {target && newClassOptions.length > 0 && (
                <label className="field">
                  <span className="field-label">{t('Nova classe (multiclasse)')}</span>
                  <select
                    value={'add' in target ? target.add : ''}
                    onChange={(e) => chooseTarget(e.target.value ? { add: e.target.value } : { index: 0 })}
                  >
                    <option value="">—</option>
                    {newClassOptions.map((c) => (
                      <option key={catalogKey(c)} value={catalogKey(c)}>
                        {term(CLASSES[c.classId].name)} ({c.source}) · {t('d{hitDie}', { hitDie: c.hitDie })}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              {target && 'add' in target && targetEntry && finalAbilities && (
                <>
                  {!meetsMulticlass(targetEntry.cls.classId, finalAbilities) && (
                    <p className="muted small">
                      {t('⚠ {name} pede 13 no atributo principal (o mestre pode liberar).', {
                        name: term(CLASSES[targetEntry.cls.classId].name),
                      })}
                    </p>
                  )}
                  {!meetsMulticlass(classId, finalAbilities) && (
                    <p className="muted small">
                      {t('⚠ Para multiclasse, {name} também pede 13 no atributo principal.', { name: term(classInfo.name) })}
                    </p>
                  )}
                </>
              )}

              {targetEntry && targetLevel >= targetEntry.cls.subclassLevel && visible(targetEntry.cls.subclasses).length > 0 &&
                (!targetEntry.subclass || targetLevel === targetEntry.cls.subclassLevel) && (
                  <>
                    <SectionHead
                      icon="🎓"
                      title={term(targetEntry.cls.subclassTitle) || t('Subclasse')}
                      hint={t('{name} {level}: hora de escolher a subclasse.', {
                        name: term(CLASSES[targetClassId].name),
                        level: targetLevel,
                      })}
                    />
                    <CatalogList
                      items={visible(targetEntry.cls.subclasses)}
                      books={books}
                      compact={false}
                      selected={targetEntry.subclass ? [catalogKey(targetEntry.subclass)] : []}
                      onToggle={(sc) => {
                        const key = targetEntry.subclass && catalogKey(targetEntry.subclass) === catalogKey(sc) ? '' : catalogKey(sc);
                        if (targetIndex === 0) {
                          setPick({ ...pick, sub: key });
                          setPicks(
                            Object.fromEntries(
                              Object.entries(picks).filter(([k]) => k.includes(':') || targetEntry.cls.picks.some((p) => p.name === k)),
                            ),
                          );
                        } else updateMulti(targetIndex - 1, { sub: key });
                      }}
                      describe={(sc) => (sc.adapted ? t('Pré-5.5, adaptada às regras 5.5') : '')}
                    />
                  </>
                )}
              {!cat && (
                <label>
                  <span className="field-label">{t('Subclasse')}</span>
                  <input
                    placeholder={concept.level < 3 ? t('A partir do nível 3') : t('Ex.: Campeão')}
                    value={concept.subclass}
                    onChange={(e) => setConcept({ ...concept, subclass: e.target.value })}
                  />
                </label>
              )}
              {targetEntry && spellOptionsOf(targetEntry).length > 1 && (
                <label>
                  <span className="field-label">{t('Magias de {name}', { name: term(targetEntry.subclass!.name) })}</span>
                  <select
                    value={subSpellOption(targetEntry)?.name ?? ''}
                    onChange={(e) => setSpellOpt({ ...spellOpt, [targetEntry.key]: e.target.value })}
                  >
                    {spellOptionsOf(targetEntry).map((o) => (
                      <option key={o.name} value={o.name}>
                        {optionLabel(o)}
                      </option>
                    ))}
                  </select>
                </label>
              )}

              {target && (
                <>
                  <SectionHead
                    icon="♥"
                    title={t('Pontos de vida')}
                    hint={t('Dado de vida d{hitDie}: pegue a média fixa ou role. O modificador de Constituição entra nos dois.', {
                      hitDie,
                    })}
                  />
                  <div className="choice-grid compact">
                    <button className={`choice ${hpMode === 'average' ? 'on' : ''}`} onClick={() => setHpMode('average')}>
                      <span>
                        <strong>{t('Média: {n}', { n: averageHp })}</strong>
                        <span className="desc">{t('Valor fixo da classe')}</span>
                      </span>
                    </button>
                    <button className={`choice ${hpMode === 'roll' ? 'on' : ''}`} onClick={rollHp}>
                      <span>
                        <strong>
                          {hpRoll ? t('Rolou {n}', { n: hpRoll }) : t('🎲 Rolar d{hitDie}', { hitDie })}
                        </strong>
                        <span className="desc">{hpRoll ? t('Toque para rolar de novo') : t('Ou digite o que tirou na mesa')}</span>
                      </span>
                    </button>
                  </div>
                  {hpMode === 'roll' && (
                    <label className="field">
                      <span className="field-label">{t('Resultado do d{hitDie}', { hitDie })}</span>
                      <input
                        type="number"
                        min={1}
                        max={hitDie}
                        value={hpRoll ?? ''}
                        onChange={(e) => {
                          const v = Math.round(Number(e.target.value));
                          setHpRoll(e.target.value === '' ? null : Math.min(hitDie, Math.max(1, v || 1)));
                        }}
                      />
                    </label>
                  )}
                  <p>
                    {t('PV máximo: {from} → {to}', { from: edit.sheet.hp.max, to: levelUpHp })}{' '}
                    <span className="muted small">
                      ({formatModifier(levelUpHp - edit.sheet.hp.max)})
                    </span>
                  </p>

                  <SectionHead icon="✨" title={t('O que muda no nível {level}', { level: charLevel })} />
                  <ul className="small" style={{ margin: '0 0 12px', paddingLeft: 18 }}>
                    {proficiencyBonus(charLevel) !== proficiencyBonus(charLevel - 1) && (
                      <li>
                        {t('Bônus de proficiência: {from} → {to}', {
                          from: formatModifier(proficiencyBonus(charLevel - 1)),
                          to: formatModifier(proficiencyBonus(charLevel)),
                        })}
                      </li>
                    )}
                    {newSlots.map((x) => (
                      <li key={x.circle}>
                        {t('Espaços de {circle}: {from} → {to}', { circle: circle(x.circle), from: x.from, to: x.to })}
                      </li>
                    ))}
                    {newPicks.map((p) => (
                      <li key={p.name}>
                        <button className="link" onClick={() => go('magic')}>
                          {t('Nova escolha: {name}', { name: term(p.name, 'feature') })} →
                        </button>
                      </li>
                    ))}
                    {!cat && <li className="muted">{t('Acrescente as características novas na ficha depois de subir.')}</li>}
                    {cat && targetEntry?.detail && !newFeatures.length && (
                      <li className="muted">{t('Nenhuma característica nova de classe neste nível.')}</li>
                    )}
                  </ul>
                  {targetEntry && !targetEntry.detail && <p className="muted small">{t('Carregando características…')}</p>}
                  {newFeatures.length > 0 && (
                    <div className="feature-list">
                      {newFeatures.map((f, i) => (
                        <RulesText
                          key={`${f.name}-${i}`}
                          title={
                            <>
                              <span className="lvl">{t('Nv {level}', { level: f.level })}</span> {term(f.name, 'feature')}{' '}
                              <span className="muted small">· {term(f.from)}</span>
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

          {step === 'identity' && (
            <>
              <SectionHead
                icon="📜"
                title={t('Quem é o seu personagem')}
                hint={t('Comece pelo essencial. Tudo pode ser ajustado depois.')}
              />
              <div className="grid2">
                <label>
                  <span className="field-label">{t('Nome do personagem')}</span>
                  <input
                    placeholder={t('Ex.: Kaela Brasafria')}
                    value={concept.name}
                    onChange={(e) => setConcept({ ...concept, name: e.target.value })}
                    autoFocus
                  />
                </label>
                <label>
                  <span className="field-label">{t('Jogador')}</span>
                  <input
                    placeholder={t('Seu nome')}
                    value={concept.playerName}
                    onChange={(e) => setConcept({ ...concept, playerName: e.target.value })}
                  />
                </label>
              </div>
              <span className="field-label">{t('Tendência')}</span>{' '}
              {!is2014 && <span className="muted small">{t('No PHB 2024 o alinhamento é opcional.')}</span>}
              <div className="pills" style={{ marginTop: 8 }}>
                {ALIGNMENTS.map((a) => (
                  <button
                    key={a}
                    className={`pill ${concept.alignment === a ? 'on' : ''}`}
                    onClick={() => setConcept({ ...concept, alignment: concept.alignment === a ? '' : a })}
                  >
                    {t(a)}
                  </button>
                ))}
              </div>
              <SectionHead
                icon="🧝"
                title={t(speciesWord)}
                hint={
                  is2014
                    ? t('Define tamanho, deslocamento, traços e os aumentos de atributo.')
                    : t('Define tamanho, deslocamento e traços inatos.')
                }
              />
              {cat ? (
                <>
                  <CatalogList
                    // Na 2014 a raça que exige sub-raça (Elf, Dwarf…) aparece só pelas sub-raças.
                    items={visible(cat.species).filter((s) => !(is2014 && s.requiresSubrace))}
                    books={books}
                    selected={pick.species ? [pick.species] : []}
                    onToggle={chooseSpecies}
                    describe={(s) =>
                      `${s.size.map((z) => t(SIZE_NAMES[z] ?? z)).join(` ${t('ou')} `)} · ${feet(s.speed)}`
                    }
                  />
                  {species && (
                    <div className="catalog-detail">
                      <h3>
                        {term(species.name)} <SourceTag item={species} books={books} />
                      </h3>
                      <p className="muted small">
                        {t('{size} · Deslocamento {speedText}', {
                          size: species.size.map((z) => t(SIZE_NAMES[z] ?? z)).join(` ${t('ou')} `),
                          speedText: terms(species.speedText),
                        })}
                        {species.darkvision
                          ? ` ${t('· Visão no escuro {darkvision} pés', { darkvision: species.darkvision })}`
                          : ''}
                        {species.skillText ? ` ${t('· Perícia: {skillText}', { skillText: species.skillText })}` : ''}
                      </p>
                      {is2014 && species.abilityText && (
                        <p className="small">
                          {t('Aumentos de atributo: {abilityText}', { abilityText: species.abilityText })}
                        </p>
                      )}
                      {!is2014 && species.abilityText && (
                        <div className="callout">
                          {t(
                            'No livro original esta espécie dava {abilityText}. Nas regras 5.5 isso não se aplica: os aumentos de atributo vêm do antecedente.',
                            { abilityText: species.abilityText },
                          )}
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
                              {t(SIZE_NAMES[z] ?? z)}
                            </button>
                          ))}
                        </div>
                      )}
                      {species.traits.map((tr) => (
                        <RulesText key={tr.name} title={term(tr.name, 'feature')} text={tr.text} />
                      ))}
                      {species.spells && (
                        <>
                          <span className="field-label" style={{ marginTop: 12 }}>
                            {species.spells.length > 1
                              ? t('Linhagem / legado e magias')
                              : t('Magias da {speciesWord}', { speciesWord: t(speciesWord).toLowerCase() })}
                          </span>
                          <FeatChoices
                            spells={species.spells}
                            state={featState.species ?? {}}
                            onChange={(st) => setFeat('species', st)}
                            spellCatalog={spellCatalog}
                            visibleSpell={(x) => contentVisible(x, mode)}
                            books={books}
                            level={charLevel}
                            optionLabel={t('Linhagem / legado')}
                          />
                        </>
                      )}
                    </div>
                  )}
                </>
              ) : (
                <>
                  <div className="choice-grid compact">
                    {speciesList.map((s) => (
                      <button
                        key={s}
                        className={`choice ${concept.species === s ? 'on' : ''}`}
                        onClick={() => setConcept({ ...concept, species: s })}
                      >
                        <strong>{term(s)}</strong>
                      </button>
                    ))}
                  </div>
                  <label style={{ marginTop: 12 }}>
                    <span className="field-label">
                      {t('Outra {speciesWord}', { speciesWord: t(speciesWord).toLowerCase() })}
                    </span>
                    <input
                      placeholder={t('Digite se não estiver na lista')}
                      value={speciesList.includes(concept.species) ? '' : concept.species}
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
                title={t('Classe')}
                hint={t('A classe define o papel do personagem, o dado de vida e as salvaguardas.')}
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
                            <strong>{term(CLASSES[c.classId].name)}</strong>
                            <span className="desc">{t(blurb)}</span>
                            <span className="tags">
                              <span className="tag">{t('d{hitDie}', { hitDie: c.hitDie })}</span>
                              <span className="tag">
                                {t('Salv. {saves}', { saves: c.saves.map((a) => t(ABILITY_ABBR[a])).join(' · ') })}
                              </span>
                              {c.spellcasting?.ability && (
                                <span className="tag gold">
                                  {t('Magia · {ability_abbr}', {
                                    ability_abbr: t(ABILITY_ABBR[c.spellcasting.ability]),
                                  })}
                                </span>
                              )}
                              <span className="tag">
                                {c.subclasses.filter((s) => contentVisible(s, mode)).length} {t('subclasses')}
                              </span>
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
                            <strong>{term(info.name)}</strong>
                            <span className="desc">{t(blurb)}</span>
                            <span className="tags">
                              <span className="tag">{t('Dado de vida d{hitDie}', { hitDie: info.hitDie })}</span>
                              <span className="tag">
                                {t('Salv. {saves}', { saves: info.saves.map((a) => t(ABILITY_ABBR[a])).join(' · ') })}
                              </span>
                              {'spellcasting' in info && (
                                <span className="tag gold">
                                  {t('Magia · {ability_abbr}', { ability_abbr: t(ABILITY_ABBR[info.spellcasting]) })}
                                </span>
                              )}
                            </span>
                          </span>
                        </button>
                      );
                    })}
              </div>

              <SectionHead
                icon="🎓"
                title={t('Nível e subclasse')}
                hint={
                  cls
                    ? t('Subclasse a partir do nível {subclassLevel}.', { subclassLevel: cls.subclassLevel })
                    : is2014
                      ? t(
                          'No PHB 2014 cada classe escolhe a subclasse num nível próprio (Clérigo, Feiticeiro e Bruxo no 1; Druida e Mago no 2; as demais no 3).',
                        )
                      : t('No PHB 2024 todas as classes escolhem a subclasse no nível 3.')
                }
              />
              <div className="grid2">
                <label>
                  <span className="field-label">
                    {extraClasses.length ? t('Nível em {name}', { name: term(classInfo.name) }) : t('Nível')}
                  </span>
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
                    <span className="field-label">{t('Subclasse')}</span>
                    <input
                      placeholder={concept.level < 3 ? t('A partir do nível 3') : t('Ex.: Campeão')}
                      value={concept.subclass}
                      onChange={(e) => setConcept({ ...concept, subclass: e.target.value })}
                    />
                  </label>
                )}
              </div>
              {cls && (
                <>
                  {concept.level < cls.subclassLevel && (
                    <p className="muted small">
                      {t('Você já pode escolher, mas as características só entram no nível {subclassLevel}.', {
                        subclassLevel: cls.subclassLevel,
                      })}
                    </p>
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
                    describe={(s) => (s.adapted ? t('Pré-5.5, adaptada às regras 5.5') : '')}
                  />
                  {allClasses
                    .filter((k) => spellOptionsOf(k).length > 1)
                    .map((k) => (
                      <label key={`spell-opt-${k.key}`}>
                        <span className="field-label">
                          {t('Magias de {name}', { name: term(k.subclass!.name) })}
                        </span>
                        <select
                          value={subSpellOption(k)?.name ?? ''}
                          onChange={(e) => setSpellOpt({ ...spellOpt, [k.key]: e.target.value })}
                        >
                          {spellOptionsOf(k).map((o) => (
                            <option key={o.name} value={o.name}>
                              {optionLabel(o)}
                            </option>
                          ))}
                  {multiclassEditor}
                        </select>
                      </label>
                    ))}
                  <SectionHead
                    icon="📘"
                    title={
                      extraClasses.length
                        ? t('Características (nível de personagem {charLevel})', { charLevel })
                        : t('Características até o nível {level}', { level: concept.level })
                    }
                  />
                  {!detail && <p className="muted small">{t('Carregando características…')}</p>}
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
                                <span className="lvl">{t('Nv {level}', { level: f.level })}</span>{' '}
                                {term(f.name, 'feature')} <span className="muted small">· {term(f.from)}</span>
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
                title={t('Atributos')}
                hint={
                  is2014
                    ? t('Modificadores e bônus da raça atualizam a prévia na hora.')
                    : t('Modificadores e bônus do antecedente atualizam a prévia na hora.')
                }
              />
              <div className="pills">
                {(
                  [
                    ['standardArray', tk('Array padrão')],
                    ['pointBuy', tk('Compra de pontos')],
                    ['roll', tk('Rolar 4d6')],
                    ['manual', tk('Manual')],
                  ] as const
                ).map(([m, label]) => (
                  <button key={m} className={`pill ${method === m ? 'on' : ''}`} onClick={() => chooseMethod(m)}>
                    {t(label)}
                  </button>
                ))}
              </div>
              {(method === 'standardArray' || method === 'roll') && (
                <p className="muted small">
                  {method === 'roll' ? t('Rolagens') : t('Array padrão')}:{' '}
                  <strong style={{ color: 'var(--gold)' }}>{pool.join(', ')}</strong>
                  {t('. Toque num valor para atribuir; tocar num valor já usado troca os dois.')}{' '}
                  {method === 'roll' && (
                    <button className="link" onClick={() => chooseMethod('roll')}>
                      {t('rolar de novo')}
                    </button>
                  )}
                </p>
              )}
              {method === 'pointBuy' && (
                <>
                  <span className="budget">
                    {t('Pontos gastos')} <strong>{pbCost}</strong> / {POINT_BUY_BUDGET}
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
                      <span className="field-label">{t(ABILITY_NAMES[a])}</span>
                      <div className="top">
                        <span>
                          <span className={`score ${assigned ? '' : 'empty'}`}>{assigned ? score : '—'}</span>
                          {bonus[a] ? (
                            <span className="bonus">
                              {formatModifier(bonus[a]!)} {is2014 ? t('raça') : t('antec.')}
                            </span>
                          ) : null}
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
                                title={
                                  takenBy
                                    ? t('Em uso por {ability_abbr}', { ability_abbr: t(ABILITY_ABBR[takenBy]) })
                                    : undefined
                                }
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

              {is2014 && (
                <>
                  <span className="field-label">
                    {t('Bônus da raça')}
                    {species ? ` (${term(species.name)})` : ''}
                  </span>
                  {species && raceOptions.length > 1 && !tasha && (
                    <div className="pills" style={{ marginTop: 8 }}>
                      {raceOptions.map((o, i) => (
                        <button
                          key={i}
                          className={`pill ${Math.min(raceAlt, raceOptions.length - 1) === i ? 'on' : ''}`}
                          onClick={() => {
                            setRaceAlt(i);
                            setRacePicks([]);
                          }}
                        >
                          {[...Object.values(o.fixed), ...o.choices.map((c) => c.amount)].map((n) => formatModifier(n)).join(', ')}
                        </button>
                      ))}
                    </div>
                  )}
                  {raceSlots.map((slot, i) => (
                    <div key={i} className="row wrap">
                      <strong style={{ width: 28, color: 'var(--gold)' }}>{formatModifier(slot.amount)}</strong>
                      <div className="value-chips">
                        {slot.fixed ? (
                          <button className="on" disabled>
                            {t(ABILITY_ABBR[slot.fixed])}
                          </button>
                        ) : (
                          slot.from.map((a) => (
                            <button
                              key={a}
                              className={racePicks[i] === a ? 'on' : ''}
                              disabled={raceSlots.some((o, j) => j !== i && (o.fixed ?? racePicks[j]) === a)}
                              onClick={() => {
                                const next = [...racePicks];
                                next[i] = racePicks[i] === a ? '' : a;
                                setRacePicks(next);
                              }}
                            >
                              {t(ABILITY_ABBR[a])}
                            </button>
                          ))
                        )}
                      </div>
                    </div>
                  ))}
                  {species && !raceSlots.length && (
                    <p className="muted small">{t('Esta raça não dá aumentos de atributo.')}</p>
                  )}
                  {species && (
                    <label className="check-row small">
                      <input
                        type="checkbox"
                        checked={tasha}
                        onChange={(e) => {
                          setTasha(e.target.checked);
                          setRacePicks([]);
                        }}
                      />
                      {t(
                        "Origem customizada (Tasha's Cauldron of Everything): os mesmos aumentos, em quaisquer atributos.",
                      )}
                    </label>
                  )}
                  {bonusError ? (
                    <div className="callout">⚠ {bonusErrorText(bonusError)}</div>
                  ) : (
                    <p className="muted small">
                      {species
                        ? t('Nas regras 2014 os aumentos de atributo vêm da raça; nenhum valor pode passar de 20.')
                        : t(
                            'Sem raça do catálogo: distribua +2 e +1 (regra do Tasha). Nenhum valor pode passar de 20.',
                          )}
                    </p>
                  )}
                </>
              )}
              <SectionHead
                icon="📚"
                title={t('Antecedente')}
                hint={
                  is2014
                    ? t(
                        'Nas regras 2014 o antecedente dá perícias, ferramentas, idiomas, equipamento e uma característica.',
                      )
                    : t('No D&D 5.5 é o antecedente que dá os aumentos de atributo e um talento de origem.')
                }
              />
              <div className="pills" style={{ marginBottom: 12 }}>
                <button className={`pill ${customBg.on ? 'on' : ''}`} onClick={toggleCustomBackground}>
                  ✎ {t('Antecedente personalizado')}
                </button>
              </div>
              {customBg.on && (
                <div className="catalog-detail">
                  <h3>{t('Antecedente personalizado')}</h3>
                  <p className="muted small">
                    {is2014
                      ? t(
                          'Regras 2014: 2 perícias, 2 entre ferramentas e idiomas, uma característica e o equipamento de um antecedente. Sem aumento de atributo nem talento.',
                        )
                      : t(
                          'Regras 5.5: +2/+1 ou +1/+1/+1 em quaisquer atributos, um talento de origem, 2 perícias, 1 ferramenta e {gp} PO de equipamento.',
                          { gp: CUSTOM_BACKGROUND_GP },
                        )}
                  </p>
                  <div className="grid2">
                    <label>
                      <span className="field-label">{t('Nome do antecedente')}</span>
                      <input
                        maxLength={60}
                        placeholder={t('Ex.: Caçador de recompensas')}
                        value={customBg.name}
                        onChange={(e) => setCustomBg({ ...customBg, name: e.target.value })}
                      />
                    </label>
                    {is2014 && cat && (
                      <label>
                        <span className="field-label">{t('Característica e equipamento de')}</span>
                        <select
                          value={customBg.base}
                          onChange={(e) => {
                            setCustomBg({ ...customBg, base: e.target.value });
                            clearBackgroundEquipment();
                          }}
                        >
                          <option value="">{t('Nenhum antecedente')}</option>
                          {visible(cat.backgrounds).map((b) => (
                            <option key={catalogKey(b)} value={catalogKey(b)}>
                              {term(b.name)} ({b.source})
                            </option>
                          ))}
                        </select>
                      </label>
                    )}
                  </div>
                  <label>
                    <span className="field-label">{t('Descrição')}</span>
                    <textarea
                      rows={3}
                      maxLength={4000}
                      placeholder={t('Quem o personagem era antes de se aventurar.')}
                      value={customBg.description}
                      onChange={(e) => setCustomBg({ ...customBg, description: e.target.value })}
                    />
                  </label>
                  {is2014 && (
                    <>
                      <label>
                        <span className="field-label">{t('Característica própria (opcional, combine com o mestre)')}</span>
                        <input
                          maxLength={80}
                          placeholder={t('Nome da característica')}
                          value={customBg.featureName}
                          onChange={(e) => setCustomBg({ ...customBg, featureName: e.target.value })}
                        />
                      </label>
                      {customBg.featureName.trim() && (
                        <label>
                          <span className="field-label">{t('O que a característica faz')}</span>
                          <textarea
                            rows={3}
                            value={customBg.featureText}
                            onChange={(e) => setCustomBg({ ...customBg, featureText: e.target.value })}
                          />
                        </label>
                      )}
                      {background?.traits.map((tr) => (
                        <RulesText key={tr.name} title={term(tr.name, 'feature')} text={tr.text} />
                      ))}
                    </>
                  )}
                </div>
              )}
              {(cat || !is2014) && <SkillFilter value={bgSkills} onChange={setBgSkills} />}
              {cat ? (
                <>
                  <CatalogList
                    items={visible(cat.backgrounds).filter(
                      (b) => grantsAllSkills(b, bgSkills) || catalogKey(b) === pick.background,
                    )}
                    books={books}
                    selected={pick.background ? [pick.background] : []}
                    onToggle={chooseBackground}
                    describe={(b) =>
                      is2014
                        ? b.skills.map((k) => term(SKILLS[k].name)).join(' · ') || b.skillText
                        : b.abilities.length
                          ? b.abilities.map((a) => t(ABILITY_ABBR[a])).join(' · ')
                          : t('Atributos à escolha')
                    }
                  />
                  {background && !customBg.on && (
                    <div className="catalog-detail">
                      <h3>
                        {term(background.name)} <SourceTag item={background} books={books} />
                      </h3>
                      <p className="muted small">
                        {[
                          background.abilities.length
                            ? `${t('Atributos')}: ${background.abilities.map((a) => t(ABILITY_NAMES[a])).join(', ')}`
                            : t('Atributos: três à sua escolha'),
                          background.feat && `${t('Talento')}: ${term(background.feat, 'feature')}`,
                          background.skills.length &&
                            `${t('Perícias')}: ${background.skills.map((x) => term(SKILLS[x].name)).join(', ')}`,
                          background.skillText && `${t('Perícias à escolha')}: ${background.skillText}`,
                          background.tools && `${t('Ferramentas')}: ${terms(background.tools)}`,
                          background.languages && `${t('Idiomas')}: ${terms(background.languages)}`,
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </p>
                      {!is2014 && !background.abilities.length && (
                        <div className="callout">
                          {t(
                            'Antecedente pré-5.5: bônus de atributo antigos são ignorados. Distribua +2/+1 ou +1/+1/+1 entre quaisquer atributos e escolha um talento de origem adequado à história do personagem.',
                          )}
                        </div>
                      )}
                      {background.traits.map((tr) => (
                        <RulesText key={tr.name} title={term(tr.name, 'feature')} text={tr.text} />
                      ))}
                    </div>
                  )}
                </>
              ) : (
                <>
                  <div className="choice-grid compact">
                    {backgroundList
                      .filter(
                        (b) => grantsAllSkills({ skills: BACKGROUND_SKILLS[b] ?? [] }, bgSkills) || concept.background === b,
                      )
                      .map((b) => (
                        <button
                          key={b}
                          className={`choice ${!customBg.on && concept.background === b ? 'on' : ''}`}
                          onClick={() => {
                            setConcept({ ...concept, background: b });
                            if (customBg.on) {
                              setCustomBg({ ...customBg, on: false });
                              clearBackgroundChoices();
                            }
                          }}
                        >
                          <strong>{term(b)}</strong>
                        </button>
                      ))}
                  </div>
                </>
              )}

              {!is2014 && (
                <>
                  <span className="field-label">{t('Bônus do antecedente')}</span>
                  <div className="pills" style={{ marginTop: 8 }}>
                    {(
                      [
                        ['2-1', tk('+2 e +1')],
                        ['1-1-1', tk('+1, +1 e +1')],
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
                        {t(label)}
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
                            {t(ABILITY_ABBR[a])}
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}
                  {bonusError ? (
                    <div className="callout">⚠ {bonusErrorText(bonusError)}</div>
                  ) : (
                    <p className="muted small">
                      {t('O antecedente lista três atributos; nenhum valor pode passar de 20.')}
                    </p>
                  )}
                </>
              )}
            </>
          )}

          {step === 'prof' && (
            <>
              <SectionHead
                icon="🎯"
                title={t('Perícias')}
                hint={t(
                  is2014
                    ? 'Salvaguardas de {name}: {saves} (automáticas). Tudo nesta etapa vem da classe, raça, antecedente e talentos: cada área tem seu limite e o que já veio de uma área fica travado nas outras.'
                    : 'Salvaguardas de {name}: {saves} (automáticas). Tudo nesta etapa vem da classe, espécie, antecedente e talentos: cada área tem seu limite e o que já veio de uma área fica travado nas outras.',
                  {
                    name: term(classInfo.name),
                    saves: classInfo.saves.map((a) => t(ABILITY_NAMES[a])).join(` ${t('e')} `),
                  },
                )}
              />
              <label className="check-row small">
                <input
                  type="checkbox"
                  checked={customAll}
                  onChange={(e) => {
                    // Ao ligar, parte do que já estava calculado.
                    if (e.target.checked) {
                      setProfPicks({ ...profPicks, custom: profAlloc.keys });
                      setProf({ weaponProficiencies: derivedWeapons, armor: derivedArmor, originFeat: originFeatName });
                    }
                    setCustomAll(e.target.checked);
                  }}
                />
                {t(
                  'Customização completa (regra opcional do mestre): mesmo total de perícias, ferramentas e idiomas, escolhidos livremente, e armas, armaduras e talento editáveis',
                )}
              </label>
              {!profSources.length && (
                <p className="muted small">{is2014 ? t('Escolha classe, raça e antecedente para ver as perícias.') : t('Escolha classe, espécie e antecedente para ver as perícias.')}</p>
              )}
              {customAll
                ? KIND_SECTIONS.map(([kind, icon, title]) => {
                    const total = profAlloc.total[kind];
                    if (!total) return null;
                    const mine = profAlloc.keys.filter((k) => profKind(k) === kind);
                    const all = kind === 'lang' ? ALL_LANGUAGE_KEYS : ALL_KEYS[kind];
                    return (
                      <div key={kind} className={kind === 'skill' ? '' : 'prof-section'}>
                        {kind !== 'skill' && <SectionHead icon={icon} title={t(title)} />}
                        <div className="skill-area">
                          <div className="row between">
                            <strong>{t(ANY_LABEL[kind])}</strong>
                            <span className={`tag ${mine.length >= total ? 'gold' : ''}`}>
                              {mine.length}/{total}
                            </span>
                          </div>
                          <div className="skills-pick">
                            {all.map((k) => {
                              const on = mine.includes(k);
                              return (
                                <ProfButton
                                  key={k}
                                  k={k}
                                  bonus={skillBonus(k)}
                                  on={on}
                                  disabled={!on && mine.length >= total}
                                  onClick={() =>
                                    setProfPicks({ ...profPicks, custom: on ? profAlloc.keys.filter((x) => x !== k) : [...profAlloc.keys, k] })
                                  }
                                />
                              );
                            })}
                          </div>
                        </div>
                      </div>
                    );
                  })
                : KIND_SECTIONS.map(([kind, icon, title]) => {
                    const areas = profAlloc.sources.filter((r) => mainKind(r) === kind);
                    if (!areas.length) return null;
                    return (
                      <div key={kind} className={kind === 'skill' ? '' : 'prof-section'}>
                        {kind !== 'skill' && <SectionHead icon={icon} title={t(title)} />}
                        {areas.map((r) => {
                          const count = r.fixed.length + (r.choice?.count ?? 0);
                          const have = r.fixed.length + r.chosen.length;
                          return (
                            <div className="skill-area" key={r.id}>
                              <div className="row between">
                                <strong>{r.id.startsWith('extra:') ? t('Repetida: escolha outra') : r.label}</strong>
                                {count > 0 && (
                                  <span className={`tag ${have >= count ? 'gold' : ''}`}>
                                    {have}/{count}
                                  </span>
                                )}
                              </div>
                              <p className="muted small">
                                {r.id.startsWith('extra:')
                                  ? t('Duas fontes deram a mesma proficiência; escolha outra livremente.')
                                  : [
                                      r.fixed.length
                                        ? t('Já dá {list} (travadas).', { list: r.fixed.map(profName).join(', ') })
                                        : '',
                                      r.repeated.length
                                        ? t('{list} já vem de outra fonte e virou escolha livre.', {
                                            list: r.repeated.map(profName).join(', '),
                                          })
                                        : '',
                                      r.choice ? t('Escolha {n}.', { n: r.choice.count }) : '',
                                    ]
                                      .filter(Boolean)
                                      .join(' ')}
                              </p>
                              <div className="skills-pick">
                                {r.fixed.map((k) => (
                                  <ProfButton key={k} k={k} bonus={skillBonus(k)} on locked />
                                ))}
                                {r.choice?.from
                                  .filter((k) => !r.fixed.includes(k))
                                  .map((k) => {
                                    const on = r.chosen.includes(k);
                                    const owner = profAlloc.owner[k];
                                    const taken = !on && owner ? sourceLabel(owner) || t('outra área') : '';
                                    return (
                                      <ProfButton
                                        key={k}
                                        k={k}
                                        bonus={skillBonus(k)}
                                        on={on}
                                        taken={taken}
                                        disabled={!!taken || (!on && r.missing <= 0)}
                                        onClick={() => setProfPicks({ ...profPicks, [r.id]: toggle(r.chosen, k, r.choice!.count) })}
                                      />
                                    );
                                  })}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    );
                  })}

              {expAlloc.sources.length > 0 && (
                <div className="prof-section">
                  <SectionHead
                    icon="⭐"
                    title={t('Especialização')}
                    hint={t('Dobra o bônus de proficiência em perícias que você já tem.')}
                  />
                  {expAlloc.sources.map((r) => (
                    <div className="skill-area" key={r.id}>
                      <div className="row between">
                        <strong>{r.label}</strong>
                        <span className={`tag ${r.chosen.length >= r.count ? 'gold' : ''}`}>
                          {r.chosen.length}/{r.count}
                        </span>
                      </div>
                      {!r.options.length && <p className="muted small">{t('Escolha as perícias acima primeiro.')}</p>}
                      <div className="skills-pick">
                        {r.options.map((k) => {
                          const on = r.chosen.includes(k);
                          const taken = !on && expAlloc.skills.includes(k) ? t('outra especialização') : '';
                          return (
                            <ProfButton
                              key={k}
                              k={profKey('skill', k)}
                              bonus={skillBonus(profKey('skill', k))}
                              on={on}
                              taken={taken}
                              expertise
                              disabled={!!taken || (!on && r.chosen.length >= r.count)}
                              onClick={() => setProfPicks({ ...profPicks, [r.id]: toggle(r.chosen, k, r.count) })}
                            />
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {cat && (
                <>
                  {(!is2014 || originFeat) && (
                    <>
                      <SectionHead
                        icon="🌟"
                        title={t('Talento de origem')}
                        hint={
                          background?.feat
                            ? t('{name} dá {feat}.', {
                                name: term(background.name),
                                feat: term(background.feat, 'feature'),
                              })
                            : customBg.on
                              ? t('Antecedente personalizado: escolha qualquer talento de origem.')
                              : t('Escolha um talento de origem (antecedentes antigos não definem um).')
                        }
                      />
                      {background?.featRef && !customAll ? (
                        <p className="muted small">
                          {t(
                            'Definido pelo antecedente. Para trocar, ligue a customização completa no topo desta etapa.',
                          )}
                        </p>
                      ) : (
                        <CatalogList
                          items={visible(cat.feats).filter((f) => f.category === 'O')}
                          books={books}
                          selected={pick.originFeat ? [pick.originFeat] : []}
                          details={(f) => f.text}
                          onToggle={(f) => {
                            setPick({ ...pick, originFeat: pick.originFeat === catalogKey(f) ? '' : catalogKey(f) });
                            setFeatState({ ...featState, origin: {} });
                          }}
                        />
                      )}
                      {originFeat && <RulesText title={term(originFeatName, 'feature')} text={originFeat.text} />}
                      {featResults
                        .filter((r) => r.inst.key === 'origin')
                        .map((r) => (
                          <FeatChoices
                            key={r.inst.key}
                            spells={r.inst.feat.spells}
                            abilities={r.inst.feat.abilities}
                            state={r.st}
                            onChange={(st) => setFeat(r.inst.key, st)}
                            spellCatalog={spellCatalog}
                            visibleSpell={(x) => contentVisible(x, mode)}
                            books={books}
                            level={charLevel}
                            lockedOption={r.inst.presetOption !== undefined && r.inst.presetOption >= 0}
                            optionLabel={t('Lista de magias')}
                          />
                        ))}
                    </>
                  )}
                  {species?.featChoice && (
                    <>
                      <SectionHead
                        icon="🧑"
                        title={t('Talento da {speciesWord} ({name})', {
                          speciesWord: t(speciesWord).toLowerCase(),
                          name: term(species.name),
                        })}
                        hint={
                          is2014
                            ? t('Esta raça dá um talento à sua escolha.')
                            : t('Esta espécie dá mais um talento de origem (Versatile).')
                        }
                      />
                      <CatalogList
                        items={visible(cat.feats).filter(
                          (f) =>
                            (!species.featChoice!.categories.length
                              ? f.name !== 'Ability Score Improvement'
                              : species.featChoice!.categories.includes(f.category)) &&
                            (f.repeatable || catalogKey(f) !== pick.originFeat),
                        )}
                        books={books}
                        selected={pick.speciesFeat ? [pick.speciesFeat] : []}
                        details={(f) => f.text}
                        onToggle={(f) => {
                          setPick({ ...pick, speciesFeat: pick.speciesFeat === catalogKey(f) ? '' : catalogKey(f) });
                          setFeatState({ ...featState, speciesFeat: {} });
                        }}
                      />
                      {featResults
                        .filter((r) => r.inst.key === 'speciesFeat')
                        .map((r) => (
                          <FeatChoices
                            key={r.inst.key}
                            spells={r.inst.feat.spells}
                            abilities={r.inst.feat.abilities}
                            state={r.st}
                            onChange={(st) => setFeat(r.inst.key, st)}
                            spellCatalog={spellCatalog}
                            visibleSpell={(x) => contentVisible(x, mode)}
                            books={books}
                            level={charLevel}
                            optionLabel={t('Lista de magias')}
                          />
                        ))}
                    </>
                  )}
                  {featResults.some((r) => !isEmptyGrant(r.inst.feat.grants)) && (
                    <p className="muted small">
                      {t('As perícias, ferramentas e idiomas dos talentos aparecem nas áreas acima.')}
                    </p>
                  )}
                </>
              )}

              <SectionHead
                icon="🛡️"
                title={cat ? t('Armas e armaduras') : t('Talento, armas e armaduras')}
                hint={
                  customAll
                    ? t('Customização completa: edite à vontade.')
                    : t('Calculado pela classe, multiclasse e talentos.')
                }
              />
              {!is2014 &&
                featureClasses.map((k) => {
                  const order = CLASS_ORDERS[k.classId];
                  if (!order) return null;
                  return (
                    <label key={`order-${k.classId}`} className="field" style={{ marginBottom: 12 }}>
                      <span className="field-label">
                        {term(CLASSES[k.classId].name)}: {term(order.label, 'feature')}
                      </span>
                      <select value={orders[k.classId] ?? ''} onChange={(e) => setOrders({ ...orders, [k.classId]: e.target.value })}>
                        <option value="">{t('Escolha…')}</option>
                        {order.options.map((o) => (
                          <option key={o.name} value={o.name}>
                            {term(o.name, 'feature')}
                          </option>
                        ))}
                      </select>
                    </label>
                  );
                })}
              <div className="grid2">
                {!cat && (
                  <label>
                    <span className="field-label">{t('Talento de origem')}</span>
                    {customAll || (customBg.on && !is2014) ? (
                      <input value={originFeatName} onChange={(e) => setProf({ ...prof, originFeat: e.target.value })} />
                    ) : (
                      <span>{term(originFeatName, 'feature') || '—'}</span>
                    )}
                  </label>
                )}
                <label>
                  <span className="field-label">{t('Armas')}</span>
                  {customAll ? (
                    <input value={weaponsText} onChange={(e) => setProf({ ...prof, weaponProficiencies: e.target.value })} />
                  ) : (
                    <span>{terms(weaponsText) || '—'}</span>
                  )}
                </label>
              </div>
              <span className="field-label">{t('Treinamento em armaduras')}</span>
              <div className="pills" style={{ marginTop: 8 }}>
                {(
                  [
                    ['light', tk('Leve')],
                    ['medium', tk('Média')],
                    ['heavy', tk('Pesada')],
                    ['shields', tk('Escudos')],
                  ] as const
                ).map(([k, label]) => (
                  <button
                    key={k}
                    className={`pill ${armorTraining[k] ? 'on' : ''}`}
                    disabled={!customAll}
                    onClick={() => setProf({ ...prof, armor: { ...prof.armor, [k]: !prof.armor[k] } })}
                  >
                    {t(label)}
                  </button>
                ))}
              </div>
            </>
          )}

          {step === 'magic' && cat && (
            <>
              {!cls && <div className="callout">{t('Escolha uma classe primeiro.')}</div>}
              {activePicks.map((a) => {
                const n = a.count;
                const chosen = validPicks[a.key] ?? [];
                // Só o que o personagem pode pegar agora (nível, classe, subclasse, pacto…).
                const options = pickOptions(a.pick).filter((o) => chosen.includes(catalogKey(o)) || meetsRequirements(o.requires, reqCtx));
                return (
                  <div key={a.key}>
                    <SectionHead
                      icon={a.pick.kind === 'feat' ? '🌟' : '✦'}
                      title={`${term(a.label)} (${chosen.length}/${n})`}
                      hint={
                        a.pick.categories.includes('G') && is2014
                          ? t(
                              'Escolha "Ability Score Improvement" (+2 em um atributo ou +1 em dois) ou um talento, se o mestre usar talentos.',
                            )
                          : a.pick.categories.includes('G')
                            ? t(
                                'O PHB 2024 trata o Aumento de Atributo como um talento: escolha "Ability Score Improvement" e os atributos logo abaixo.',
                              )
                            : t('Só aparecem as opções cujos pré-requisitos o personagem já cumpre.')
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
                      .map((o) => {
                        const r = featResults.find((x) => x.inst.key === `${a.key}|${catalogKey(o)}`);
                        return (
                          <div key={catalogKey(o)}>
                            <RulesText title={term(o.name, 'feature')} text={o.text} />
                            {r && (
                              <FeatChoices
                                spells={r.inst.feat.spells}
                                abilities={r.inst.feat.abilities}
                                state={r.st}
                                onChange={(st) => setFeat(r.inst.key, st)}
                                spellCatalog={spellCatalog}
                                visibleSpell={(x) => contentVisible(x, mode)}
                                books={books}
                                level={charLevel}
                                optionLabel={t('Lista de magias')}
                              />
                            )}
                            {r && !isEmptyGrant(r.inst.feat.grants) && (
                              <p className="muted small">
                                {t(
                                  'As perícias, ferramentas ou idiomas deste talento são escolhidos na etapa Proficiências.',
                                )}
                              </p>
                            )}
                          </div>
                        );
                      })}
                  </div>
                );
              })}

              {masteryCount > 0 && (
                <>
                  <SectionHead
                    icon="🗡️"
                    title={t('Maestria em armas ({masteries}/{masteryCount})', {
                      masteries: masteries.length,
                      masteryCount,
                    })}
                    hint={t('Você usa a propriedade de maestria das armas escolhidas.')}
                  />
                  {!itemCatalog && <p className="muted small">{t('Carregando armas…')}</p>}
                  <div className="pills">
                    {masteryWeapons.map((w) => (
                      <button
                        key={w}
                        className={`pill ${masteries.includes(w) ? 'on' : ''}`}
                        disabled={!masteries.includes(w) && masteries.length >= masteryCount}
                        onClick={() => setMasteries(toggle(masteries, w, masteryCount))}
                      >
                        {term(w, 'item')}
                      </button>
                    ))}
                  </div>
                </>
              )}

              {classGranted.length > 0 && (
                <>
                  <SectionHead
                    icon="✨"
                    title={t('Magias da classe e da subclasse')}
                    hint={t('Sempre preparadas, sem contar no limite de magias. As próximas entram ao subir de nível.')}
                  />
                  {classGranted.map((g) => (
                    <div key={g.key} className="small">
                      <strong>{g.label}</strong>
                      {g.now.length > 0 && (
                        <p>
                          {t('Sempre preparadas: {alwaysPrepared}.', {
                            alwaysPrepared: g.now.map((x) => term(x.name, 'spell')).join(', '),
                          })}
                        </p>
                      )}
                      {g.later.map((l) => (
                        <p key={l.level} className="muted">
                          {t('No nível {n}: {spells}.', { n: l.level, spells: l.spells.map((x) => term(x.name, 'spell')).join(', ') })}
                        </p>
                      ))}
                    </div>
                  ))}
                </>
              )}
              {casters.map((k) => {
                const list = spellLists[k.key] ?? [];
                const sel = spellSel[k.key] ?? [];
                const mine = chosenFor(k.key);
                const acc = spellAccess(k.list ? [k.list] : [], mine);
                const offList = (x: CatalogSpell) => !allSpells && !sel.includes(catalogKey(x)) && acc(x) === 'full';
                const pickNote = (x: CatalogSpell) => (!allSpells && acc(x) !== 'list' ? ` · ${t('escolha fora da lista')}` : '');
                const setSel = (next: string[]) => setSpellSel({ ...spellSel, [k.key]: next });
                const filter = spellFilters[k.key] ?? NO_SPELL_FILTER;
                const filtered = list.filter((x) => matchSpell(filter, x));
                const showCantrips = (k.sc.cantrips > 0 || allSpells) && (!filter.level || filter.level === '0');
                return (
                  <div key={k.key}>
                    <SectionHead
                      icon="🪄"
                      title={
                        casters.length > 1
                          ? t('Magias de {name}', { name: term(CLASSES[k.cls.classId].name) })
                          : t('Magias')
                      }
                      hint={[
                        k.sc.cantrips ? t('Truques: {n}', { n: k.sc.cantrips }) : '',
                        k.sc.spells ? t('Magias: {n}', { n: k.sc.spells }) : '',
                        k.sc.maxLevel ? t('até o {n}º círculo', { n: k.sc.maxLevel }) : t('ainda sem espaços de magia'),
                        k.sc.ability ? t('atributo {name}', { name: t(ABILITY_NAMES[k.sc.ability]) }) : '',
                        ...(k.list ? spellListNotes(k.list) : []),
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    >
                      <label className="row small">
                        <input type="checkbox" checked={allSpells} onChange={(e) => setAllSpells(e.target.checked)} />
                        {t('Todas as magias')}
                      </label>
                    </SectionHead>
                    {!spellCatalog ? (
                      <p className="muted small">{t('Carregando magias…')}</p>
                    ) : (
                      <>
                        <SpellFilters
                          value={filter}
                          onChange={(f) => setSpellFilters({ ...spellFilters, [k.key]: f })}
                          spells={k.sc.cantrips > 0 || allSpells ? list : list.filter((x) => x.level > 0)}
                        />
                        {showCantrips && (
                          <>
                            <span className="field-label">
                              {t('Truques ({have}/{total})', {
                                have: mine.filter((x) => x.level === 0).length,
                                total: k.sc.cantrips,
                              })}
                            </span>
                            <CatalogList
                              items={filtered.filter((x) => x.level === 0)}
                              books={books}
                              selected={sel}
                              describe={(x) => `${term(x.school)}${pickNote(x)}`}
                              details={spellDetails}
                              disabled={(x) =>
                                offList(x) || (!allSpells && mine.filter((y) => y.level === 0).length >= k.sc.cantrips)
                              }
                              onToggle={(x) => setSel(toggle(sel, catalogKey(x)))}
                            />
                          </>
                        )}
                        {filter.level !== '0' && (
                          <>
                            <span className="field-label">
                              {t('Magias ({have}/{total})', {
                                have: mine.filter((x) => x.level > 0).length,
                                total: k.sc.spells,
                              })}
                            </span>
                            <CatalogList
                              items={filtered.filter((x) => x.level > 0)}
                              books={books}
                              selected={sel}
                              describe={(x) =>
                                `${circle(x.level)} · ${term(x.school)}${x.concentration ? ' · C' : ''}${x.ritual ? ' · R' : ''}${pickNote(x)}`
                              }
                              details={spellDetails}
                              disabled={(x) =>
                                offList(x) ||
                                (!allSpells && k.sc.spells > 0 && mine.filter((y) => y.level > 0).length >= k.sc.spells)
                              }
                              onToggle={(x) => setSel(toggle(sel, catalogKey(x)))}
                            />
                          </>
                        )}
                        {mine.map((x) => (
                          <RulesText
                            key={catalogKey(x)}
                            title={
                              <>
                                {term(x.name, 'spell')} <span className="muted small">· {circle(x.level)}</span>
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
                <p className="muted">{t('Nada para escolher aqui neste nível.')}</p>
              )}
            </>
          )}

          {step === 'equip' && cat && (
            <>
              <SectionHead
                icon="🎒"
                title={t('Equipamento inicial')}
                hint={t(
                  'Escolha entre os pacotes da classe e do antecedente (ou o ouro) e a arma das opções à escolha. Armas ficam equipadas e viram ataques; a armadura define a CA.',
                )}
              />
              {keepInventoryToggle}
              {!equipGroups.length && (
                <p className="muted">{t('Escolha classe e antecedente para ver o equipamento.')}</p>
              )}
              {equipGroups.map((g) => {
                const sel = equipSel[g.id] ?? g.options[0].key;
                return (
                  <div key={g.id} className="equip-group">
                    <span className="field-label">{term(g.label)}</span>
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
                        <div key={o.key}>
                          <p className="small">
                            {[
                              ...resolveWeaponChoices(
                                o.items,
                                (i, u) => equipPicks[equipPickKey(g.id, o.key, i, u)],
                                choiceWeapons,
                              ).map((it) => `${it.quantity > 1 ? `${it.quantity} ` : ''}${term(it.name, 'item')}`),
                              o.gp ? `${num(o.gp)} ${t('PO')}` : '',
                            ]
                              .filter(Boolean)
                              .join(', ') || '—'}
                          </p>
                          {o.items.map((it, i) => {
                            const ok = weaponChoiceFilter(it.choice);
                            if (!ok) return null;
                            const options = choiceWeapons.filter((w) => ok(w.weapon!));
                            return Array.from({ length: it.quantity }, (_, u) => {
                              const k = equipPickKey(g.id, o.key, i, u);
                              const value = options.some((w) => w.name === equipPicks[k]) ? equipPicks[k] : '';
                              return (
                                <label key={k} className="equip-choice">
                                  <span className="field-label">
                                    {term(it.name, 'item')}
                                    {it.quantity > 1 ? ` (${u + 1}/${it.quantity})` : ''}
                                  </span>
                                  {!itemCatalog ? (
                                    <span className="muted small">{t('Carregando armas…')}</span>
                                  ) : (
                                    <select
                                      value={value}
                                      onChange={(e) => setEquipPicks({ ...equipPicks, [k]: e.target.value })}
                                    >
                                      <option value="">{t('Escolha a arma')}</option>
                                      {options.map((w) => (
                                        <option key={w.name} value={w.name}>
                                          {term(w.name, 'item')} · {w.weapon!.damage} {term(w.weapon!.damageType)}
                                        </option>
                                      ))}
                                    </select>
                                  )}
                                </label>
                              );
                            });
                          })}
                        </div>
                      ))}
                  </div>
                );
              })}
              {cls?.equipmentText && <RulesText title={t('Texto original da classe')} text={cls.equipmentText} />}

              <p className="muted small">
                {t('Outros itens você compra no Mercado da ficha, depois de criá-la, com o ouro que sobrar.')}
              </p>
            </>
          )}

          {step === 'review' && (
            <>
              <SectionHead
                icon="🔍"
                title={t('Revisão final')}
                hint={
                  edit
                    ? t('Confira antes de salvar. Tudo continua editável na ficha.')
                    : cat
                    ? t('Confira antes de criar. Tudo continua editável na ficha.')
                    : t('Confira antes de criar. Equipamento, características e magias você completa na ficha.')
                }
              />
              {pending.length > 0 && (
                <div className="callout">
                  ⚠{' '}
                  {blocking.length
                    ? t('Faltam {blocking} item(ns) obrigatório(s) para criar a ficha.', { blocking: blocking.length })
                    : t('Há itens opcionais em aberto, mas já dá para criar.')}
                </div>
              )}
              {cat && keepInventoryToggle}
              <div className="choice-grid">
                {(
                  [
                    [tk('Personagem'), concept.name || '—', 'identity'],
                    [speciesWord, term(speciesName) || '—', 'identity'],
                    [tk('Classe'), hasClass ? classLabelText(classSummary) : '—', 'class'],
                    [tk('Subclasse'), term(subclassName) || '—', 'class'],
                    [tk('Antecedente'), term(backgroundName) || '—', 'abilities'],
                    [tk('Talento de origem'), term(originFeatName, 'feature') || '—', 'prof'],
                    ...(cat
                      ? ([
                          [tk('Características e talentos'), `${preview.features.length}`, 'magic'],
                          [tk('Magias'), `${preview.spellcasting.spells.length}`, 'magic'],
                          [
                            tk('Itens'),
                            `${preview.inventory.length} · ${num(preview.currency.gp)} ${t('PO')}`,
                            'equip',
                          ],
                        ] as const)
                      : []),
                  ] as const
                ).map(([label, value, s]) => (
                  <button key={label} className="choice" onClick={() => go(s)}>
                    <span className="grow">
                      <span className="field-label">{t(label)}</span>
                      <strong style={{ marginTop: 4 }}>{value}</strong>
                    </span>
                    <span className="muted">→</span>
                  </button>
                ))}
              </div>
              <SectionHead icon="📊" title={t('Estatísticas derivadas')} />
              <div className="stat-tiles" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(120px, 1fr))' }}>
                <Tile label={t('Pontos de vida')} value={levelUp ? levelUpHp : preview.hp.max} />
                <Tile label={t('Classe de armadura')} value={preview.armorClass} />
                <Tile label={t('Iniciativa')} value={formatModifier(stats.initiative)} />
                <Tile label={t('Deslocamento')} value={feet(stats.speed)} />
                <Tile label={t('Proficiência')} value={formatModifier(stats.proficiencyBonus)} />
                <Tile label={t('Percepção passiva')} value={stats.passivePerception} />
                {stats.spellSaveDc !== undefined && <Tile label={t('CD de magia')} value={stats.spellSaveDc} />}
              </div>
            </>
          )}

          {error && <p className="error">{error}</p>}
          <div className="builder-nav">
            {stepIndex > 0 ? (
              <button onClick={() => go(STEPS[stepIndex - 1])}>‹ {t(STEP_LABELS[STEPS[stepIndex - 1]])}</button>
            ) : (
              <span />
            )}
            {stepIndex < STEPS.length - 1 ? (
              <button className="primary cta" onClick={() => go(STEPS[stepIndex + 1])}>
                {t(STEP_LABELS[STEPS[stepIndex + 1]])} ›
              </button>
            ) : (
              <button className="primary cta" disabled={saving || loadingCatalog} onClick={create}>
                {finishLabel}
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
                  <h3>{concept.name.trim() || t('Personagem sem nome')}</h3>
                  <p>
                    {[term(speciesName), hasClass && classLabelText(classSummary)].filter(Boolean).join(' · ') || '—'}
                  </p>
                  {subclassName && <p>{term(subclassName)}</p>}
                  <p>{[term(backgroundName), concept.alignment && t(concept.alignment)].filter(Boolean).join(' · ')}</p>
                </div>
              </div>
              <div className="preview-section">
                <div className="stat-tiles">
                  <Tile icon="♥" label={t('PV')} value={hasClass ? (levelUp ? levelUpHp : preview.hp.max) : '—'} />
                  <Tile icon="⛨" label={t('CA')} value={preview.armorClass} />
                  <Tile icon="⚡" label={t('Ini')} value={formatModifier(stats.initiative)} />
                  <Tile icon="➜" label={t('Desl')} value={`${stats.speed}`} />
                </div>
              </div>
              <div className="preview-section">
                <span className="eyebrow">{t('Atributos')}</span>
                <div className="mini-abilities">
                  {ABILITIES.map((a) => (
                    <div key={a} className="mini-ability">
                      <span className="a">{t(ABILITY_ABBR[a])}</span>
                      <span className="s">{preview.abilities[a]}</span>
                      <span className={`m ${stats.modifiers[a] >= 0 ? 'pos' : ''}`}>
                        {formatModifier(stats.modifiers[a])}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
              <div className="preview-section">
                <span className="eyebrow">{t('Salvaguardas')}</span>
                <div className="save-list">
                  {ABILITIES.map((a) => (
                    <span key={a} className={hasClass && stats.saves[a].proficient ? 'prof' : ''}>
                      <span>
                        <i className="dot" />
                        {t(ABILITY_ABBR[a])}
                      </span>
                      <b>{formatModifier(stats.saves[a].bonus)}</b>
                    </span>
                  ))}
                </div>
              </div>
              <div className="preview-section">
                <span className="eyebrow">{t('Perícias')}</span>
                {proficientSkills.length ? (
                  <div className="save-list">
                    {proficientSkills.map((s) => (
                      <span key={s} className="prof">
                        <span>
                          <i className="dot" />
                          {term(SKILLS[s as keyof typeof SKILLS].name)}
                        </span>
                        <b>{formatModifier(stats.skills[s as keyof typeof SKILLS].bonus)}</b>
                      </span>
                    ))}
                  </div>
                ) : (
                  <span className="muted small">
                    <i>{t('Nenhuma ainda.')}</i>
                  </span>
                )}
                <div className="row between small muted" style={{ marginTop: 10 }}>
                  <span>
                    {t('PB')} <b style={{ color: 'var(--gold)' }}>{formatModifier(stats.proficiencyBonus)}</b>
                  </span>
                  <span>
                    {t('Perc. passiva')} <b style={{ color: 'var(--ink)' }}>{stats.passivePerception}</b>
                  </span>
                </div>
              </div>
            </div>

            <div className="preview-card">
              <div className="preview-section status-row">
                <span className="eyebrow" style={{ margin: 0 }}>
                  {t('Status')}
                </span>
                <span className={`badge ${blocking.length ? 'warn' : 'ok'}`}>
                  {blocking.length ? t('Rascunho') : t('Pronta')}
                </span>
              </div>
              {pending.length > 0 && (
                <div className="preview-section">
                  <span className="eyebrow accent">{t('Pendências ({pending})', { pending: pending.length })}</span>
                  <ul className="pending">
                    {pending.map((p) => (
                      <li key={p.text}>
                        <button onClick={() => go(p.step)}>
                          <span>
                            {p.text}
                            {!p.blocking && (
                              <span className="muted small" style={{ display: 'block' }}>
                                {t('Opcional')}
                              </span>
                            )}
                          </span>
                          <span className="go">{t(STEP_LABELS[p.step])} →</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
            <button className="primary cta" disabled={blocking.length > 0 || saving || loadingCatalog} onClick={create}>
              {finishLabel}
            </button>
            {loadingCatalog && <p className="muted small center">{t('Carregando…')}</p>}
          </div>
        </aside>
      </div>
    </div>
  );
}

function unique<T>(xs: T[]): T[] {
  return [...new Set(xs)];
}
