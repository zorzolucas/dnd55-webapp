import {
  ABILITIES,
  STANDARD_ARRAY,
  catalogKey,
  contentVisible,
  editionMode,
  raceBonus,
  raceBonusSlots,
  type Ability,
  type CatalogOrigin,
  type CharacterCatalog,
  type CharacterSheet,
  type ClassId,
  type FeatChoiceState,
  type ProfPicks,
} from '@dnd55/shared';

// Estado do assistente de criação (CreateCharacterPage). Vai para a ficha em
// creation.state, para a edição guiada reabrir o assistente com as mesmas escolhas.

export type Method = 'standardArray' | 'pointBuy' | 'roll' | 'manual';
export type Scores = Record<Ability, number>;
export const filled = (v: number): Scores => Object.fromEntries(ABILITIES.map((a) => [a, v])) as Scores;

export function defaultWizardState() {
  return {
    concept: {
      name: '',
      playerName: '',
      species: '',
      background: '',
      alignment: '',
      classId: '' as ClassId | '',
      subclass: '',
      level: 1,
      trinket: '',
    },
    // Escolhas do catálogo (chaves "Nome|LIVRO").
    pick: { cls: '', sub: '', species: '', background: '', originFeat: '', speciesFeat: '', size: '' },
    picks: {} as Record<string, string[]>,
    // Antecedente personalizado: nome e descrição; na 2014, a característica e o equipamento
    // vêm de outro antecedente (base) ou a característica é criada pelo jogador.
    customBg: { on: false, name: '', description: '', base: '', featureName: '', featureText: '' },
    masteries: [] as string[],
    spellSel: {} as Record<string, string[]>, // por classe
    spellOpt: {} as Record<string, string>, // opção de magias da subclasse, por classe (Gênio: Dao...)
    multi: [] as { cls: string; sub: string; level: number }[],
    allSpells: false,
    equipSel: {} as Record<string, string>,
    // Armas à escolha do equipamento inicial: "grupo:opção:item:unidade" → nome da arma no catálogo.
    equipPicks: {} as Record<string, string>,
    method: 'standardArray' as Method,
    pool: STANDARD_ARRAY as number[],
    assign: Object.fromEntries(ABILITIES.map((a) => [a, null])) as Record<Ability, number | null>,
    pointBuy: filled(8),
    manual: filled(10),
    bonusMode: '2-1' as '2-1' | '1-1-1',
    bonusPicks: ['', '', ''] as (Ability | '')[],
    racePicks: [] as (Ability | '')[],
    raceAlt: 0,
    tasha: false,
    profPicks: {} as ProfPicks,
    // Customização completa (regra do mestre): libera perícias, ferramentas, idiomas,
    // armas, armaduras e talento. Sem ela, tudo vem das escolhas anteriores.
    customAll: false,
    prof: {
      weaponProficiencies: '',
      originFeat: '',
      armor: { light: false, medium: false, heavy: false, shields: false },
    },
    featState: {} as Record<string, FeatChoiceState>,
    // Ordem Divina (Clérigo) e Ordem Primal (Druida) do PHB 2024, por classe.
    orders: {} as Partial<Record<ClassId, string>>,
  };
}
export type WizardState = ReturnType<typeof defaultWizardState>;

// Estado para reabrir uma ficha no assistente. Fichas com registro da criação voltam
// como estavam; nas antigas, o que dá para reconhecer na ficha (identidade, classes,
// espécie, antecedente, atributos e maestrias) é remontado, e o resto fica para escolher.
export function wizardStateFor(sheet: CharacterSheet, catalog: CharacterCatalog | null): { state: WizardState; legacy: boolean } {
  const d = defaultWizardState();
  const saved = sheet.creation?.state as Partial<WizardState> | undefined;
  if (saved) {
    const state = { ...d, ...saved };
    // Nome, jogador e descrição podem ter mudado na própria ficha.
    state.concept = { ...d.concept, ...saved.concept, name: sheet.name, playerName: sheet.playerName, alignment: sheet.alignment, trinket: sheet.trinket };
    if (state.customBg.on) state.customBg = { ...state.customBg, description: sheet.backgroundDescription };
    return { state, legacy: false };
  }

  const edition = sheet.edition ?? '55';
  const mode = editionMode(edition);
  const lc = (s: string) => s.trim().toLowerCase();
  const pickOf = <T extends CatalogOrigin & { name: string; source: string }>(xs: T[] | undefined, name: string, ok: (x: T) => boolean = () => true) => {
    const all = (xs ?? []).filter((x) => lc(x.name) === lc(name) && ok(x));
    return all.find((x) => contentVisible(x, mode)) ?? all[0];
  };
  const [first, ...rest] = sheet.classes;
  d.concept = {
    ...d.concept,
    name: sheet.name,
    playerName: sheet.playerName,
    alignment: sheet.alignment,
    trinket: sheet.trinket,
    species: sheet.species,
    background: sheet.background,
    classId: first.classId as ClassId,
    subclass: first.subclass,
    level: first.level,
  };
  d.masteries = [...sheet.weaponMasteries];

  const cat = catalog?.available ? catalog : null;
  if (cat) {
    const classOf = (id: string) =>
      cat.classes.filter((c) => c.classId === id).find((c) => contentVisible(c, mode)) ?? cat.classes.find((c) => c.classId === id);
    const cls = classOf(first.classId);
    const sub = cls && first.subclass ? pickOf(cls.subclasses, first.subclass) : undefined;
    const species = sheet.species ? pickOf(cat.species, sheet.species) : undefined;
    const background = sheet.background ? pickOf(cat.backgrounds, sheet.background) : undefined;
    const feat = background?.featRef
      ? cat.feats.find((f) => lc(f.name) === lc(background.featRef!.name) && f.source === background.featRef!.source)
      : sheet.originFeat
        ? pickOf(cat.feats, sheet.originFeat.replace(/\s*\(.*\)$/, ''))
        : undefined;
    d.pick = {
      ...d.pick,
      cls: cls ? catalogKey(cls) : '',
      sub: sub ? catalogKey(sub) : '',
      species: species ? catalogKey(species) : '',
      background: background ? catalogKey(background) : '',
      originFeat: feat ? catalogKey(feat) : '',
      size: species && species.size.length > 1 ? sheet.size : '',
    };
    if (sheet.background && !background)
      d.customBg = { ...d.customBg, on: true, name: sheet.background, description: sheet.backgroundDescription };
    d.multi = rest.flatMap((k) => {
      const c = classOf(k.classId);
      if (!c) return [];
      const s = k.subclass ? pickOf(c.subclasses, k.subclass) : undefined;
      return [{ cls: catalogKey(c), sub: s ? catalogKey(s) : '', level: k.level }];
    });

    // Bônus de raça (2014): procura as escolhas que dão o bônus guardado.
    const bonus = sheet.abilityCreation?.backgroundBonus ?? {};
    if (edition === '2014' && species?.abilities?.length)
      species.abilities.forEach((opt, alt) => {
        if (d.racePicks.length) return;
        const slots = raceBonusSlots(opt, false);
        const left = ABILITIES.filter((a) => bonus[a]);
        const picks = slots.map((s) => {
          if (s.fixed) return '' as const;
          const a = left.find((x) => s.from.includes(x) && bonus[x] === s.amount && !slots.some((f) => f.fixed === x));
          if (a) left.splice(left.indexOf(a), 1);
          return a ?? ('' as const);
        });
        const got = raceBonus(slots, picks).bonus;
        if (ABILITIES.every((a) => (got[a] ?? 0) === (bonus[a] ?? 0))) Object.assign(d, { racePicks: picks, raceAlt: alt });
      });
  }

  // Atributos: os valores base como foram gerados, e o bônus do antecedente (5.5).
  const ac = sheet.abilityCreation;
  if (ac) {
    const base = ac.base;
    const values = ABILITIES.map((a) => base[a]);
    if (ac.method === 'pointBuy') d.pointBuy = { ...base };
    else if (ac.method === 'manual') d.manual = { ...base };
    else {
      const pool = ac.method === 'standardArray' ? [...STANDARD_ARRAY] : [...values].sort((a, b) => b - a);
      const used = new Set<number>();
      for (const a of ABILITIES) {
        const i = pool.findIndex((v, j) => v === base[a] && !used.has(j));
        if (i >= 0) used.add(i);
        d.assign[a] = i >= 0 ? i : null;
      }
      d.pool = pool;
    }
    d.method = ac.method === 'standardArray' && ABILITIES.some((a) => d.assign[a] === null) ? 'manual' : ac.method;
    if (d.method === 'manual') d.manual = { ...base };
    if (edition !== '2014') {
      const entries = ABILITIES.filter((a) => ac.backgroundBonus[a]).map((a) => [a, ac.backgroundBonus[a]!] as const);
      const two = entries.find(([, v]) => v === 2);
      if (two) {
        d.bonusMode = '2-1';
        d.bonusPicks = [two[0], entries.find(([, v]) => v === 1)?.[0] ?? '', ''];
      } else if (entries.length) {
        d.bonusMode = '1-1-1';
        d.bonusPicks = [entries[0]?.[0] ?? '', entries[1]?.[0] ?? '', entries[2]?.[0] ?? ''];
      }
    }
  } else {
    d.method = 'manual';
    d.manual = { ...sheet.abilities };
  }
  return { state: d, legacy: true };
}

// Subir de nível: a classe que ganha o nível (índice em [classe inicial, ...multi]) ou
// uma classe nova da multiclasse (chave do catálogo).
export type LevelTarget = { index: number } | { add: string };

// Classes e níveis com um nível a mais no alvo, a partir do estado da ficha (base). A
// subclasse já escolhida no assistente (cur) continua.
export function levelUpState(
  base: WizardState,
  target: LevelTarget,
  cur: Pick<WizardState, 'concept' | 'multi'> = base,
): Pick<WizardState, 'concept' | 'multi'> {
  const idx = 'index' in target ? target.index : -1;
  return {
    concept: { ...cur.concept, level: base.concept.level + (idx === 0 ? 1 : 0) },
    multi: [
      ...base.multi.map((m, i) => ({ ...m, sub: cur.multi[i]?.sub ?? m.sub, level: m.level + (idx === i + 1 ? 1 : 0) })),
      ...('add' in target ? [{ cls: target.add, sub: '', level: 1 }] : []),
    ],
  };
}
