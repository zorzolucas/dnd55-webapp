import { Fragment, useMemo, useState, type ReactNode } from 'react';
import {
  ABILITIES,
  ABILITY_ABBR,
  ABILITY_NAMES,
  CLASSES,
  CLASS_IDS,
  CONDITIONS,
  CONDITION_KEYS,
  EXHAUSTION_2014,
  SKILLS,
  SKILL_KEYS,
  classLabel,
  contentVisible,
  editionMode,
  critFormula,
  bindFeatureWeapon,
  defaultAttackAbility,
  deriveStats,
  featureUsage,
  weaponAbilityOptions,
  describeBonuses,
  equipItem,
  formatModifier,
  hasSpellCombat,
  hitDice,
  itemGear,
  itemMagic,
  setItemProps,
  spellCombat,
  spellDamage,
  spellHealing,
  spellProjectiles,
  upcastNotes,
  slotOptions,
  spendSlot,
  pactMagic,
  recoverPactSlots,
  countsForClass,
  sheetSpellLists,
  spellAccess,
  spellToSheet,
  splitRollable,
  suggestedMaxHp,
  withDerivedAc,
  type Activation,
  type Attack,
  type BonusPart,
  type DerivedStats,
  type InventoryItem,
  type ItemArmor,
  type ItemBonuses,
  type CatalogSpell,
  type CharacterSheet as Sheet,
  type ProficiencyLevel,
  type SpellCombat,
  type TermKind,
} from '@dnd55/shared';
import { Avatar, DiceButton, RollButton, RollModeToggle, Tile, useRoller } from './ui';
import { BonusTip, type Breakdown } from './BonusBreakdown';
import { SpellNameInput } from './SpellNameInput';
import { matchSpell, NO_SPELL_FILTER, SpellFilters, spellFilterActive, type SpellFilter } from './SpellFilters';
import { ItemPropsEditor } from './ItemPropsEditor';
import { spellListNotes } from '../lib/spellLists';
import { useCharacterCatalog, useSpellCatalog } from '../lib/catalog';
import { classLabelText, feet, itemNotes, spellMeta, t, term, terms, tk } from '../lib/i18n';
import { GoogleTranslateLink } from '../lib/googleTranslate';

interface Props {
  sheet: Sheet;
  readOnly?: boolean;
  onChange?: (next: Sheet) => void;
}

// Os nomes das abas são as chaves de tradução.
const TABS = [tk('Principal'), tk('Ataques e magias'), tk('Inventário'), tk('Traços'), tk('História')] as const;
const PROF_CYCLE: ProficiencyLevel[] = ['none', 'proficient', 'expertise'];
const PROF_MARK = { none: '○', proficient: '●', expertise: '◆' };
const ABILITY_ORDER = ['str', 'dex', 'con', 'int', 'wis', 'cha'] as const;
const uid = () => crypto.randomUUID();
const ARMOR_KIND = { light: tk('leve'), medium: tk('média'), heavy: tk('pesada'), shield: tk('escudo') } as const;
type SheetSpell = Sheet['spellcasting']['spells'][number];

export function CharacterSheet({ sheet, readOnly = false, onChange }: Props) {
  const [tab, setTab] = useState<(typeof TABS)[number]>('Principal');
  const [hpDelta, setHpDelta] = useState('');
  const [castAt, setCastAt] = useState<Record<string, number>>({}); // círculo escolhido por magia
  const [lastCast, setLastCast] = useState<Record<string, number>>({}); // círculo da última conjuração
  const roller = useRoller();
  const [newSpell, setNewSpell] = useState(''); // linha recém-acrescentada, para focar o nome
  // Catálogo de magias para sugerir ao acrescentar uma. Na 5.5 entram também as magias
  // antigas que não ganharam versão 5.5 (modo compatível); na 2014, só as pré-5.5.
  // Por padrão só as listas que a classe/subclasse libera; "Qualquer magia" abre o livro
  // todo. Nos dois casos, até o maior círculo que as classes alcançam no nível atual
  // (no mínimo o 1º, para magias de talentos como Iniciado em Magia).
  const [anySpell, setAnySpell] = useState(false);
  // Filtros por escola, círculo e tipo: um para a seção Magias, outro para as tabelas da Conjuração.
  const [bookFilter, setBookFilter] = useState<SpellFilter>(NO_SPELL_FILTER);
  const [listFilter, setListFilter] = useState<SpellFilter>(NO_SPELL_FILTER);
  const spellTab = !readOnly && tab === 'Ataques e magias';
  const { data: spellCatalog } = useSpellCatalog(spellTab);
  const { data: charCatalog } = useCharacterCatalog(spellTab);
  const edition = sheet.edition ?? '55';
  const pinned = (sp: { id: string; source?: string }) => Number(sp.id === newSpell && !sp.source);
  const lists = useMemo(
    () => sheetSpellLists(sheet, charCatalog?.available ? charCatalog.classes : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [charCatalog, edition, JSON.stringify(sheet.classes), JSON.stringify(sheet.abilities)],
  );
  const maxCircle = Math.max(1, ...lists.map((l) => l.maxLevel));
  // Magias da classe já na ficha, para descontar as escolhas limitadas (escola livre do
  // Cavaleiro Arcano 2014, Segredos Mágicos 2014).
  const classSpellsSig = JSON.stringify(sheet.spellcasting.spells.filter(countsForClass).map((sp) => [sp.name, sp.source]));
  const access = useMemo(() => {
    const chosen = sheet.spellcasting.spells
      .filter(countsForClass)
      .map((sp) => (spellCatalog ?? []).find((s) => s.name === sp.name && (!sp.source || s.source === sp.source)))
      .filter((s): s is CatalogSpell => !!s);
    return spellAccess(lists, chosen);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [spellCatalog, lists, classSpellsSig]);
  const bookSpells = useMemo(
    () =>
      (spellCatalog ?? []).filter(
        (s) =>
          contentVisible(s, editionMode(edition, edition === '55')) &&
          (anySpell ? s.level <= maxCircle : access(s) === 'list' || access(s) === 'pick'),
      ),
    [spellCatalog, edition, anySpell, maxCircle, access],
  );
  const d = deriveStats(sheet);
  // Com a CA automática, armorClass acompanha o equipamento e os atributos.
  const set = (patch: Partial<Sheet>) => !readOnly && onChange?.(withDerivedAc({ ...sheet, ...patch }));
  const equip = (item: InventoryItem, on: boolean) => set(equipItem(sheet, item.id, on));
  const [propsOpen, setPropsOpen] = useState<string | null>(null);
  const armorReason = t('armadura sem treinamento');
  const stealthReason = t('armadura com desvantagem em Furtividade');
  const castable = d.spellSaveDc !== undefined;
  const castingMod = castable ? d.spellcastingModifier : undefined;
  const spellAttacks = [...sheet.spellcasting.spells]
    .filter((sp) => sp.level === 0 || sp.prepared)
    .map((sp) => ({ sp, combat: spellCombat(sp) }))
    .filter((x) => hasSpellCombat(x.combat))
    .sort((a, b) => a.sp.level - b.sp.level || a.sp.name.localeCompare(b.sp.name));
  // Livro de magias da aba Ataques e magias: as mesmas, mais as preparadas sem efeito de combate
  // (Escudo Arcano, Bênção), que também se conjuram e gastam espaço.
  const spellBook = [...sheet.spellcasting.spells]
    .filter((sp) => sp.name.trim() && (sp.level > 0 ? sp.prepared : hasSpellCombat(spellCombat(sp))))
    .map((sp) => ({ sp, combat: spellCombat(sp) }))
    .sort((a, b) => a.sp.level - b.sp.level || a.sp.name.localeCompare(b.sp.name));
  const bookShown = spellBook.filter((x) => matchSpell(bookFilter, x.sp));
  // Resumo: só as armas que estão na mão (ataques sem item do inventário contam como prontos).
  const quickAttacks = sheet.attacks
    .map((atk, i) => ({ atk, derived: d.attacks[i] }))
    .filter((x) => x.derived.equipped && (x.atk.name || x.derived.damage));
  // Perícias em ordem alfabética no idioma da tela.
  const skillOrder = [...SKILL_KEYS].sort((a, b) => term(SKILLS[a].name).localeCompare(term(SKILLS[b].name)));
  const skillDisadvantage = (s: (typeof SKILL_KEYS)[number]) =>
    d.skills[s].disadvantage ? (d.checkDisadvantage[SKILLS[s].ability] ? armorReason : stealthReason) : undefined;
  // De onde vem cada valor (balão ao passar o mouse ou segurar o dedo).
  const bd = d.breakdown;
  const acInfo: Breakdown = { title: t('Classe de armadura'), parts: bd.armorClass, plain: true };
  const spellAttackInfo = bd.spellAttack && { parts: bd.spellAttack };
  const spellDcInfo: Breakdown | undefined = bd.spellSaveDc && { title: t('CD de magia'), parts: bd.spellSaveDc, plain: true };
  const passiveInfo = (k: keyof typeof bd.passives, title: string): Breakdown => ({ title, parts: bd.passives[k], plain: true });
  const spellDc = () =>
    castable ? (
      <BonusTip info={spellDcInfo!}>{t('CD {dc}', { dc: d.spellSaveDc! })}</BonusTip>
    ) : null;

  const num = (value: number, apply: (n: number) => void, attrs: { min?: number; max?: number } = {}) => (
    <input
      type="number"
      value={value}
      disabled={readOnly}
      {...attrs}
      onChange={(e) => e.target.value !== '' && apply(Math.trunc(+e.target.value))}
    />
  );
  const text = (value: string, apply: (s: string) => void, placeholder = '') => (
    <input value={value} disabled={readOnly} placeholder={placeholder} onChange={(e) => apply(e.target.value)} />
  );
  // Nome de jogo: mostra o termo no idioma da tela; o que o jogador digitar é gravado como está.
  const named = (value: string, apply: (s: string) => void, kind?: TermKind, placeholder = '') => {
    const shown = value.includes(',') ? terms(value, kind) : term(value, kind);
    return (
      <input
        value={shown}
        disabled={readOnly}
        placeholder={placeholder}
        onChange={(e) => apply(e.target.value === shown ? value : e.target.value)}
      />
    );
  };
  const area = (value: string, apply: (s: string) => void, rows = 6) => (
    <textarea value={value} disabled={readOnly} rows={rows} onChange={(e) => apply(e.target.value)} />
  );

  // Tabela de truques ou de magias com círculo. O limite de cada uma vem das classes da
  // ficha no nível atual; magias de espécie, talento e subclasse não contam.
  function spellTable(cantrips: boolean) {
    const rows = sheet.spellcasting.spells.filter((sp) => (sp.level === 0) === cantrips);
    const limit = lists.reduce((n, l) => n + (cantrips ? l.cantrips : l.spells), 0);
    const have = rows.filter((sp) => sp.name.trim() && countsForClass(sp) && (cantrips || sp.prepared)).length;
    const options = bookSpells.filter((s) => (s.level === 0) === cantrips && matchSpell(listFilter, s));
    const filtering = spellFilterActive(listFilter);
    // A linha nova (ainda sem nome) continua à vista com o filtro ligado.
    const shown = rows.filter((sp) => pinned(sp) || !sp.name.trim() || matchSpell(listFilter, sp));
    if (listFilter.level && (listFilter.level === '0') !== cantrips) return null;
    return (
      <>
        <h4 className="spell-table-title">
          {cantrips ? t('Truques') : t('Magias')}
          {limit > 0 && (
            <span className={`tag ${have > limit ? 'warn' : ''}`} title={cantrips ? t('Truques conhecidos') : t('Magias preparadas')}>
              {cantrips
                ? t('{have} de {total} truques', { have, total: limit })
                : t('{have} de {total} preparadas', { have, total: limit })}
            </span>
          )}
          {have > limit && limit > 0 && <span className="muted small"> {t('acima do limite do nível')}</span>}
          {filtering && rows.length > 0 && (
            <span className="muted small"> {t('{n} de {total} com o filtro', { n: shown.length, total: rows.length })}</span>
          )}
        </h4>
        <table className="table spell-list align-top stack-sm">
          <thead>
            <tr>
              {!cantrips && <th>{t('Círculo')}</th>}
              <th>{cantrips ? t('Truque') : t('Magia')}</th>
              {!cantrips && <th>{t('Preparada')}</th>}
              <th>{t('Notas')}</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {shown
              // A linha nova fica no fim enquanto o nome é digitado, para não pular de lugar.
              .sort((a, b) => pinned(a) - pinned(b) || a.level - b.level || a.name.localeCompare(b.name))
              .map((sp) => {
                const upd = (p: Partial<typeof sp>) =>
                  set({
                    spellcasting: {
                      ...sheet.spellcasting,
                      spells: sheet.spellcasting.spells.map((x) => (x.id === sp.id ? { ...x, ...p } : x)),
                    },
                  });
                return (
                  <tr key={sp.id}>
                    {!cantrips && (
                      <td className="narrow" data-label={t('Círculo')}>
                        {num(sp.level, (n) => upd({ level: Math.max(1, Math.min(9, n)) }), { min: 1, max: 9 })}
                      </td>
                    )}
                    <td className="cell-name">
                      {sp.source || readOnly ? (
                        named(sp.name, (s) => upd({ name: s }), 'spell')
                      ) : (
                        <SpellNameInput
                          value={sp.name}
                          onChange={(s) => upd({ name: s })}
                          onPick={(s: CatalogSpell) => {
                            const book = spellToSheet(s);
                            upd({ ...book, id: sp.id, notes: [sp.notes, book.notes].filter(Boolean).join(' · ').slice(0, 500) });
                          }}
                          spells={options}
                          classIds={sheet.classes.map((c) => c.classId)}
                          known={sheet.spellcasting.spells.map((x) => x.name)}
                          noteOf={(s) => (!anySpell && access(s) === 'pick' ? t('escolha fora da lista') : '')}
                          markLegacy={edition === '55'}
                          browse={filtering}
                          autoFocus={sp.id === newSpell}
                          emptyHint={
                            filtering
                              ? t('Nenhuma magia com esse nome nos filtros escolhidos.')
                              : anySpell
                              ? t('Nenhuma magia do livro até o {n}º círculo com esse nome.', { n: maxCircle })
                              : t('Nenhuma magia das suas classes com esse nome. Marque "Qualquer magia" para ver o livro todo.')
                          }
                        />
                      )}
                      {sp.description && (
                        <details className="rules-text spell-details">
                          <summary>
                            {[term(sp.school), spellMeta(sp.castingTime), spellMeta(sp.range), spellMeta(sp.duration), sp.source]
                              .filter(Boolean)
                              .join(' · ')}
                          </summary>
                          <div className="body">
                            {sp.components && (
                              <p className="muted small">{t('Componentes: {components}', { components: sp.components })}</p>
                            )}
                            {sp.description}
                            <GoogleTranslateLink text={sp.description} />
                          </div>
                        </details>
                      )}
                    </td>
                    {!cantrips && (
                      <td data-label={t('Preparada')} className="cell-check">
                        <input
                          type="checkbox"
                          checked={sp.prepared}
                          disabled={readOnly}
                          onChange={(e) => upd({ prepared: e.target.checked })}
                        />
                      </td>
                    )}
                    <td data-label={t('Notas')} className="cell-notes">
                      {named(sp.notes, (s) => upd({ notes: s }))}
                    </td>
                    <td className="cell-remove">
                      {!readOnly && (
                        <button
                          className="link"
                          onClick={() =>
                            set({
                              spellcasting: {
                                ...sheet.spellcasting,
                                spells: sheet.spellcasting.spells.filter((x) => x.id !== sp.id),
                              },
                            })
                          }
                        >
                          ✕
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
          </tbody>
        </table>
        {!readOnly && (
          <button
            className="link"
            onClick={() => {
              const id = uid();
              setNewSpell(id);
              set({
                spellcasting: {
                  ...sheet.spellcasting,
                  spells: [
                    ...sheet.spellcasting.spells,
                    { id, name: '', level: cantrips ? 0 : 1, prepared: !cantrips, notes: '' },
                  ],
                },
              });
            }}
          >
            {cantrips ? t('+ truque') : t('+ magia')}
          </button>
        )}
      </>
    );
  }

  function applyHp(kind: 'damage' | 'heal') {
    const n = Math.abs(parseInt(hpDelta, 10));
    if (!n) return;
    const hp = { ...sheet.hp };
    if (kind === 'heal') hp.current = Math.min(hp.max, Math.max(0, hp.current) + n);
    else {
      // Dano consome PV temporários primeiro.
      const fromTemp = Math.min(hp.temp, n);
      hp.temp -= fromTemp;
      hp.current = Math.max(0, hp.current - (n - fromTemp));
    }
    set({ hp });
    setHpDelta('');
  }

  return (
    <div className="sheet">
      <header className="sheet-header card">
        <Avatar name={sheet.name} large />
        <div className="grow">
          {readOnly ? (
            <h1>{sheet.name}</h1>
          ) : (
            <input className="title-input" value={sheet.name} onChange={(e) => set({ name: e.target.value })} />
          )}
          <p className="muted">
            {[term(sheet.species), term(sheet.background), classLabelText(classLabel(sheet))]
              .filter(Boolean)
              .join(' · ')}{' '}
            · {t('nível {level}', { level: d.level })}
          </p>
        </div>
        <label className={`inspiration ${sheet.heroicInspiration ? 'on' : ''}`}>
          <input
            type="checkbox"
            checked={sheet.heroicInspiration}
            disabled={readOnly}
            onChange={(e) => set({ heroicInspiration: e.target.checked })}
          />
          {sheet.edition === '2014' ? t('Inspiração') : t('Inspiração heroica')}
        </label>
      </header>

      <div className="stat-strip">
        <Tile icon="⛨" label={t('Classe de armadura')} value={<BonusTip info={acInfo}>{d.armorClass}</BonusTip>} />
        <Tile
          icon="♥"
          label={t('Pontos de vida')}
          value={
            <>
              {sheet.hp.current}
              <span className="muted small"> / {sheet.hp.max}</span>
              {sheet.hp.temp > 0 && <span className="temp-hp"> +{sheet.hp.temp}</span>}
            </>
          }
        />
        <div className="stat-tile">
          <span className="i">⚡</span>
          <RollButton
            kind="initiative"
            label={t('Iniciativa')}
            bonus={d.initiative}
            className="v"
            disadvantage={d.checkDisadvantage.dex ? armorReason : undefined}
            breakdown={{ parts: bd.initiative }}
          />
          <span className="l">{t('Iniciativa')}</span>
        </div>
        <Tile
          icon="➜"
          label={t('Deslocamento')}
          value={
            <BonusTip info={{ title: t('Deslocamento'), parts: bd.speed, plain: true, unit: feet }}>{feet(d.speed)}</BonusTip>
          }
        />
        <Tile icon="★" label={t('Proficiência')} value={formatModifier(d.proficiencyBonus)} />
        <Tile
          icon="👁"
          label={t('Percepção passiva')}
          value={<BonusTip info={passiveInfo('perception', t('Percepção passiva'))}>{d.passivePerception}</BonusTip>}
        />
      </div>
      <div className="roll-bar">
        <p className="muted small">
          {t('Clique em qualquer bônus para rolar um d20. Passe o mouse (ou segure o dedo, no celular) para ver de onde ele vem.')}
        </p>
        <RollModeToggle />
      </div>

      <nav className="tabs">
        {TABS.map((name) => (
          <button key={name} className={name === tab ? 'active' : ''} onClick={() => setTab(name)}>
            {t(name)}
          </button>
        ))}
      </nav>

      {tab === 'Principal' && (
        <>
          <section className="card quick">
            <div className="quick-head">
              <h3>{t('Resumo rápido')}</h3>
              <button className="link small" onClick={() => setTab('Ataques e magias')}>
                {t('ver ataques e magias')}
              </button>
            </div>
            {spellAttacks.some((x) => x.sp.level > 0) && slotBar()}
            {quickAttacks.length === 0 && spellAttacks.length === 0 ? (
              <p className="muted small">{t('Nenhuma arma equipada nem magia de dano ou cura preparada.')}</p>
            ) : (
              <ul className="quick-attacks">
                {quickAttacks.map(({ atk, derived }) => {
                  const name = term(atk.name, 'item') || t('arma');
                  return (
                    <li key={atk.id}>
                      <span className="quick-name">{name}</span>
                      <RollButton
                        kind="attack"
                        label={t('Ataque: {name}', { name })}
                        bonus={derived.toHit}
                        className="strong"
                        disadvantage={derived.disadvantage.map((r) => t(r)).join(', ') || undefined}
                        breakdown={{ parts: derived.hitParts }}
                      />
                      <span className="quick-damage">
                        {derived.damage ? (
                          <DamageButtons
                            name={name}
                            damage={derived.damage}
                            crit={derived.crit}
                            versatile={derived.versatile}
                            parts={derived.damageParts}
                          />
                        ) : (
                          <span className="muted">—</span>
                        )}
                        <span className="quick-tags">
                          {atk.damageType && <span className="tag">{term(atk.damageType)}</span>}
                          {sheet.edition !== '2014' && atk.mastery && (
                            <span className="tag" title={t('Maestria')}>
                              {term(atk.mastery)}
                            </span>
                          )}
                        </span>
                      </span>
                    </li>
                  );
                })}
                {spellAttacks.map(({ sp, combat }) => {
                  const { damage, heal, name, rollName, rays, extra } = spellAt(sp, combat, castLevel(sp));
                  return (
                    <li key={sp.id} className="spell">
                      <span className="quick-name">
                        {name} <span className="quick-level">{sp.level === 0 ? t('Truque') : t('{n}º', { n: sp.level })}</span>
                        {extra}
                      </span>
                      {combat.attack && castable ? (
                        <RollButton
                          kind="attack"
                          label={t('Ataque: {name}', { name: rollName })}
                          count={rays}
                          bonus={d.spellAttack!}
                          className="strong"
                          disadvantage={d.armor.noSpellcasting ? armorReason : undefined}
                          breakdown={spellAttackInfo}
                        />
                      ) : combat.save ? (
                        <span className="spell-save">
                          {spellDc()} {t(ABILITY_ABBR[combat.save])}
                        </span>
                      ) : (
                        <span className="spell-save" />
                      )}
                      <span className="quick-damage">
                        <SpellEffect name={rollName} combat={combat} damage={damage} heal={heal} />
                      </span>
                      {sp.level > 0 && castButton(sp, combat)}
                    </li>
                  );
                })}
              </ul>
            )}

            <div className="quick-tests">
              <div>
                <span className="field-label">{t('Salvaguardas')}</span>
                <div className="quick-chips">
                  {ABILITIES.map((a) => (
                    <span key={a} className={`quick-chip ${d.saves[a].proficient ? 'prof' : ''}`}>
                      {t(ABILITY_ABBR[a])}
                      <RollButton
                        kind="save"
                        label={t('Salvaguarda de {ability}', { ability: t(ABILITY_NAMES[a]) })}
                        bonus={d.saves[a].bonus}
                        disadvantage={d.saves[a].disadvantage ? armorReason : undefined}
                        breakdown={{ parts: bd.saves[a] }}
                      />
                    </span>
                  ))}
                </div>
              </div>
              <div>
                <span className="field-label">{t('Perícias com proficiência')}</span>
                <div className="quick-chips">
                  {skillOrder.filter((s) => d.skills[s].level !== 'none').length === 0 && (
                    <span className="muted small">{t('nenhuma')}</span>
                  )}
                  {skillOrder
                    .filter((s) => d.skills[s].level !== 'none')
                    .map((s) => (
                      <span key={s} className="quick-chip prof">
                        {term(SKILLS[s].name)}
                        {d.skills[s].level === 'expertise' && <span title={t('Especialização')}>◆</span>}
                        <RollButton
                          kind="skill"
                          label={term(SKILLS[s].name)}
                          bonus={d.skills[s].bonus}
                          disadvantage={skillDisadvantage(s)}
                          breakdown={{ parts: bd.skills[s] }}
                        />
                      </span>
                    ))}
                </div>
              </div>
              {castable && (
                <div>
                  <span className="field-label">{t('Conjuração')}</span>
                  <div className="quick-chips">
                    <span className="quick-chip">
                      {t('CD de magia')}{' '}
                      <strong>
                        <BonusTip info={spellDcInfo!}>{d.spellSaveDc}</BonusTip>
                      </strong>
                    </span>
                    <span className="quick-chip">
                      {t('Ataque de magia')}
                      <RollButton
                        kind="attack"
                        label={t('Ataque de magia')}
                        bonus={d.spellAttack!}
                        disadvantage={d.armor.noSpellcasting ? armorReason : undefined}
                        breakdown={spellAttackInfo}
                      />
                    </span>
                  </div>
                </div>
              )}
            </div>
          </section>

          <div className="sheet-main">
            <div className="sheet-left">
              <section className="card">
                <h3>{t('Atributos')}</h3>
                <div className="ability-grid">
                  {ABILITY_ORDER.map((a) => (
                    <section key={a} className="ability-tile">
                      <span className="ability-name">{t(ABILITY_NAMES[a])}</span>
                      <div className="ability-values">
                        <span className="ability-mod">
                          <RollButton
                            kind="check"
                            label={t('Teste de {ability}', { ability: t(ABILITY_NAMES[a]) })}
                            bonus={d.modifiers[a] + d.checkBonus + d.d20Penalty}
                            className="mod"
                            disadvantage={d.checkDisadvantage[a] ? armorReason : undefined}
                            breakdown={{ parts: bd.checks[a] }}
                          />
                          <span className="field-label">{t('Modificador')}</span>
                        </span>
                        <span className="ability-score">
                          {num(sheet.abilities[a], (n) => set({ abilities: { ...sheet.abilities, [a]: n } }), {
                            min: 1,
                            max: 30,
                          })}
                          <span className="field-label">
                            {d.abilities[a] !== sheet.abilities[a]
                              ? t('Valor · {n} com itens', { n: d.abilities[a] })
                              : t('Valor')}
                          </span>
                        </span>
                      </div>
                      <div className={`ability-save ${d.saves[a].proficient ? 'prof' : ''}`}>
                        <span
                          className="prof-mark"
                          title={d.saves[a].proficient ? t('Proficiente') : t('Sem proficiência')}
                        >
                          {d.saves[a].proficient ? '●' : '○'}
                        </span>
                        <RollButton
                          kind="save"
                          label={t('Salvaguarda de {ability}', { ability: t(ABILITY_NAMES[a]) })}
                          bonus={d.saves[a].bonus}
                          className="bonus"
                          disadvantage={d.saves[a].disadvantage ? armorReason : undefined}
                          breakdown={{ parts: bd.saves[a] }}
                        />
                        <span>{t('Salvaguarda')}</span>
                      </div>
                    </section>
                  ))}
                </div>
              </section>

              <section className="card">
                <h3>{t('Perícias')}</h3>
                <ul className="skill-list">
                  {skillOrder.map((s) => {
                    const lvl = d.skills[s].level;
                    return (
                      <li key={s} className={lvl !== 'none' ? 'prof' : ''}>
                        <button
                          className="prof-toggle"
                          disabled={readOnly}
                          title={t('Clique: nenhuma → proficiente → especialização')}
                          onClick={() =>
                            set({ skills: { ...sheet.skills, [s]: PROF_CYCLE[(PROF_CYCLE.indexOf(lvl) + 1) % 3] } })
                          }
                        >
                          {PROF_MARK[lvl]}
                        </button>
                        <RollButton
                          kind="skill"
                          label={term(SKILLS[s].name)}
                          bonus={d.skills[s].bonus}
                          className="bonus"
                          disadvantage={skillDisadvantage(s)}
                          breakdown={{ parts: bd.skills[s] }}
                        />
                        <span className="grow">{term(SKILLS[s].name)}</span>
                        <span className="skill-ability">{t(ABILITY_ABBR[SKILLS[s].ability])}</span>
                      </li>
                    );
                  })}
                </ul>
                <p className="muted small passives">
                  {(
                    [
                      ['perception', t('Percepção passiva'), d.passivePerception],
                      ['insight', t('Intuição passiva'), d.passiveInsight],
                      ['investigation', t('Investigação passiva'), d.passiveInvestigation],
                    ] as const
                  ).map(([k, label, n], i) => (
                    <Fragment key={k}>
                      {i > 0 && ' · '}
                      {label} <BonusTip info={passiveInfo(k, label)}>{n}</BonusTip>
                    </Fragment>
                  ))}
                </p>
              </section>
            </div>
            <div className="sheet-side">
              <section className="card combat">
                <h3>{t('Combate')}</h3>
                <div className="fields">
                  <Field
                    label={t('Classe de armadura')}
                    hint={
                      !readOnly &&
                      (sheet.acMode === 'auto' ? (
                        <button className="link" onClick={() => set({ acMode: 'manual', armorClass: d.armorClass })}>
                          {t('digitar à mão')}
                        </button>
                      ) : (
                        <button className="link" onClick={() => set({ acMode: 'auto' })}>
                          {t('pelo equipamento: {n}', { n: d.armor.armorClass })}
                        </button>
                      ))
                    }
                  >
                    {sheet.acMode === 'auto' ? (
                      <span className="field-value">
                        <BonusTip info={acInfo}>{d.armorClass}</BonusTip>
                      </span>
                    ) : (
                      num(sheet.armorClass, (n) => set({ armorClass: Math.max(0, Math.min(40, n)) }))
                    )}
                  </Field>
                  {sheet.acMode === 'auto' && (
                    <Field label={t('Outros bônus de CA')}>
                      {num(sheet.acBonus, (n) => set({ acBonus: Math.max(-10, Math.min(20, n)) }))}
                    </Field>
                  )}
                  <Field label={t('Deslocamento')}>{num(sheet.speed, (n) => set({ speed: n }), { min: 0 })}</Field>
                  <Field label={t('Bônus de iniciativa')}>
                    {num(sheet.initiativeBonus, (n) => set({ initiativeBonus: n }))}
                  </Field>
                </div>
                <ArmorSummary d={d} edition={sheet.edition} />
                <ItemBonusSummary d={d} />

                <h3>{t('Pontos de vida')}</h3>
                <div className="hp-display">
                  <strong>{sheet.hp.current}</strong>
                  <span className="muted">/ {sheet.hp.max}</span>
                  {sheet.hp.temp > 0 && (
                    <span className="temp-hp">{t('+{temp} temporários', { temp: sheet.hp.temp })}</span>
                  )}
                </div>
                <div className="hp-bar">
                  <div style={{ width: `${Math.max(0, Math.min(100, (sheet.hp.current / sheet.hp.max) * 100))}%` }} />
                </div>
                <div className="fields">
                  <Field label={t('Atuais')}>
                    {num(sheet.hp.current, (n) => set({ hp: { ...sheet.hp, current: n } }))}
                  </Field>
                  <Field
                    label={t('Máximo')}
                    hint={
                      !readOnly && (
                        <button className="link" onClick={() => set({ hp: { ...sheet.hp, max: suggestedMaxHp(sheet) } })}>
                          {t('sugerido: {n}', { n: suggestedMaxHp(sheet) })}
                        </button>
                      )
                    }
                  >
                    {num(sheet.hp.max, (n) => set({ hp: { ...sheet.hp, max: Math.max(1, n) } }), { min: 1 })}
                  </Field>
                  <Field label={t('Temporários')}>
                    {num(sheet.hp.temp, (n) => set({ hp: { ...sheet.hp, temp: Math.max(0, n) } }), { min: 0 })}
                  </Field>
                </div>
                {!readOnly && (
                  <div className="hp-actions">
                    <input
                      type="number"
                      min={0}
                      placeholder={t('Valor')}
                      value={hpDelta}
                      onChange={(e) => setHpDelta(e.target.value)}
                    />
                    <button className="danger" onClick={() => applyHp('damage')}>
                      {t('Dano')}
                    </button>
                    <button className="ok" onClick={() => applyHp('heal')}>
                      {t('Cura')}
                    </button>
                  </div>
                )}

                <div className="fields">
                  <Field label={t('Dados de vida')}>
                    <span className="field-value">
                      {Object.entries(hitDice(sheet))
                        .map(([die, n]) => `${n}${die}`)
                        .join(' + ')}
                    </span>
                  </Field>
                  <Field label={t('Usados')}>
                    {num(sheet.hitDiceUsed, (n) => set({ hitDiceUsed: Math.max(0, Math.min(d.level, n)) }), {
                      min: 0,
                      max: d.level,
                    })}
                  </Field>
                  <Field label={t('Exaustão')} hint={sheet.exhaustion > 0 && exhaustionText(sheet)}>
                    {num(sheet.exhaustion, (n) => set({ exhaustion: Math.max(0, Math.min(6, n)) }), { min: 0, max: 6 })}
                  </Field>
                </div>

                {sheet.hp.current <= 0 && (
                  <div className="row">
                    <Pips
                      label={t('Sucessos')}
                      value={sheet.deathSaves.successes}
                      readOnly={readOnly}
                      onChange={(v) => set({ deathSaves: { ...sheet.deathSaves, successes: v } })}
                    />
                    <Pips
                      label={t('Falhas')}
                      value={sheet.deathSaves.failures}
                      readOnly={readOnly}
                      onChange={(v) => set({ deathSaves: { ...sheet.deathSaves, failures: v } })}
                    />
                  </div>
                )}

                <h3>{t('Condições')}</h3>
                <div className="chips">
                  {CONDITION_KEYS.map((c) => {
                    const on = sheet.conditions.includes(c);
                    if (readOnly && !on) return null;
                    return (
                      <button
                        key={c}
                        className={`chip ${on ? 'on' : ''}`}
                        disabled={readOnly}
                        onClick={() =>
                          set({ conditions: on ? sheet.conditions.filter((x) => x !== c) : [...sheet.conditions, c] })
                        }
                      >
                        {t(CONDITIONS[c])}
                      </button>
                    );
                  })}
                </div>
              </section>

              <section className="card">
                <h3>{t('Classes')}</h3>
                {sheet.classes.map((k, i) => (
                  <div key={i} className="row">
                    <select
                      value={k.classId}
                      disabled={readOnly}
                      onChange={(e) =>
                        set({ classes: sheet.classes.map((c, j) => (j === i ? { ...c, classId: e.target.value } : c)) })
                      }
                    >
                      {CLASS_IDS.map((c) => (
                        <option key={c} value={c}>
                          {t(CLASSES[c].name)}
                        </option>
                      ))}
                    </select>
                    {named(
                      k.subclass,
                      (s) => set({ classes: sheet.classes.map((c, j) => (j === i ? { ...c, subclass: s } : c)) }),
                      'feature',
                      t('Subclasse'),
                    )}
                    {num(
                      k.level,
                      (n) =>
                        set({
                          classes: sheet.classes.map((c, j) =>
                            j === i ? { ...c, level: Math.max(1, Math.min(20 - (d.level - c.level), n)) } : c,
                          ),
                        }),
                      { min: 1, max: 20 },
                    )}
                    {!readOnly && sheet.classes.length > 1 && (
                      <button className="link" onClick={() => set({ classes: sheet.classes.filter((_, j) => j !== i) })}>
                        {t('remover')}
                      </button>
                    )}
                  </div>
                ))}
                {!readOnly && d.level < 20 && (
                  <button
                    className="link"
                    onClick={() => set({ classes: [...sheet.classes, { classId: 'fighter', subclass: '', level: 1 }] })}
                  >
                    {t('+ multiclasse')}
                  </button>
                )}

                <h3>{t('Proficiências e idiomas')}</h3>
                <div className="fields stack">
                  <Field label={t('Idiomas')}>{named(sheet.languages, (s) => set({ languages: s }))}</Field>
                  <Field label={t('Armas')}>
                    {named(sheet.weaponProficiencies, (s) => set({ weaponProficiencies: s }), 'item')}
                  </Field>
                  <Field label={t('Ferramentas')}>
                    {named(sheet.toolProficiencies, (s) => set({ toolProficiencies: s }), 'item')}
                  </Field>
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
                  ).map(([k, label]) =>
                    readOnly && !sheet.armorTraining[k] ? null : (
                      <button
                        key={k}
                        className={`pill ${sheet.armorTraining[k] ? 'on' : ''}`}
                        disabled={readOnly}
                        onClick={() => set({ armorTraining: { ...sheet.armorTraining, [k]: !sheet.armorTraining[k] } })}
                      >
                        {t(label)}
                      </button>
                    ),
                  )}
                </div>
              </section>
            </div>
          </div>
        </>
      )}

      {tab === 'Ataques e magias' && (
        <div className="sheet-grid">
          <section className="card span-all">
            <h3>{t('Armas e truques de dano')}</h3>
            <table className="table attacks-table align-top stack-sm">
              <thead>
                <tr>
                  <th>{t('Nome')}</th>
                  <th>{t('Atributo')}</th>
                  <th>{t('Prof.')}</th>
                  <th>{t('Bônus')}</th>
                  <th>{t('Ataque')}</th>
                  <th>{t('Dano')}</th>
                  <th>{t('Tipo')}</th>
                  {sheet.edition !== '2014' && <th>{t('Maestria')}</th>}
                  <th />
                </tr>
              </thead>
              <tbody>
                {sheet.attacks.map((atk, i) => {
                  const upd = (p: Partial<typeof atk>) =>
                    set({ attacks: sheet.attacks.map((x, j) => (j === i ? { ...x, ...p } : x)) });
                  const derived = d.attacks[i];
                  const item = atk.itemId ? sheet.inventory.find((x) => x.id === atk.itemId) : undefined;
                  return (
                    <tr key={atk.id} className={derived.equipped ? '' : 'stowed'}>
                      <td className="cell-name">
                        {named(atk.name, (s) => upd({ name: s }), 'item')}
                        {item && !derived.equipped && (
                          <span className="muted small">
                            {t('guardada')}
                            {!readOnly && (
                              <>
                                {' · '}
                                <button className="link small" onClick={() => equip(item, true)}>
                                  {t('equipar')}
                                </button>
                              </>
                            )}
                          </span>
                        )}
                      </td>
                      <td data-label={t('Atributo')}>
                        <select
                          value={atk.ability}
                          disabled={readOnly}
                          onChange={(e) => upd({ ability: e.target.value as typeof atk.ability })}
                        >
                          {ABILITIES.map((a) => (
                            <option key={a} value={a}>
                              {t(ABILITY_ABBR[a])}
                            </option>
                          ))}
                        </select>
                        <AbilityOptions sheet={sheet} atk={atk} readOnly={readOnly} set={set} />
                      </td>
                      <td data-label={t('Prof.')} className="cell-check">
                        <input
                          type="checkbox"
                          checked={atk.proficient}
                          disabled={readOnly}
                          onChange={(e) => upd({ proficient: e.target.checked })}
                        />
                      </td>
                      <td className="narrow" data-label={t('Bônus')}>
                        {num(atk.bonus, (n) => upd({ bonus: n }))}
                        {derived.itemBonus !== 0 && (
                          <span className="muted small">{t('{n} de itens', { n: formatModifier(derived.itemBonus) })}</span>
                        )}
                      </td>
                      <td data-label={t('Ataque')} className="cell-roll">
                        <RollButton
                          kind="attack"
                          label={t('Ataque: {name}', { name: term(atk.name, 'item') || t('arma') })}
                          bonus={derived.toHit}
                          className="strong"
                          disadvantage={derived.disadvantage.map((r) => t(r)).join(', ') || undefined}
                          breakdown={{ parts: derived.hitParts }}
                        />
                      </td>
                      <td data-label={t('Dano')} className="cell-damage">
                        <div className="damage-cell">
                          {text(atk.damage, (s) => upd({ damage: s }), '1d8')}
                          {derived.damage && (
                            <DamageButtons
                              name={term(atk.name, 'item') || t('arma')}
                              damage={derived.damage}
                              crit={derived.crit}
                              versatile={derived.versatile}
                              parts={derived.damageParts}
                            />
                          )}
                        </div>
                      </td>
                      <td data-label={t('Tipo')}>{named(atk.damageType, (s) => upd({ damageType: s }))}</td>
                      {sheet.edition !== '2014' && (
                        <td data-label={t('Maestria')}>{named(atk.mastery, (s) => upd({ mastery: s }))}</td>
                      )}
                      <td className="cell-remove">
                        {!readOnly && (
                          <button
                            className="link"
                            onClick={() => set({ attacks: sheet.attacks.filter((_, j) => j !== i) })}
                          >
                            ✕
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {!readOnly && (
              <button
                className="link"
                onClick={() =>
                  set({
                    attacks: [
                      ...sheet.attacks,
                      {
                        id: uid(),
                        name: '',
                        ability: 'str',
                        proficient: true,
                        bonus: 0,
                        damage: '',
                        damageType: '',
                        mastery: '',
                        notes: '',
                      },
                    ],
                  })
                }
              >
                {t('+ ataque')}
              </button>
            )}
          </section>

          <UsableFeatures sheet={sheet} readOnly={readOnly} set={set} />

          {spellBook.length > 0 && (
            <section className="card span-all">
              <h3>{t('Magias')}</h3>
              {d.armor.noSpellcasting && (
                <p className="warn-line">{t('Vestindo armadura sem treinamento: não pode conjurar magias.')}</p>
              )}
              {slotBar()}
              <SpellFilters value={bookFilter} onChange={setBookFilter} spells={spellBook.map((x) => x.sp)} />
              <table className="table spell-effects stack-sm">
                <thead>
                  <tr>
                    <th>{t('Magia')}</th>
                    <th>{t('Conjurar')}</th>
                    <th>{t('Acerto ou CD')}</th>
                    <th>{t('Dano ou cura')}</th>
                  </tr>
                </thead>
                <tbody>
                  {bookShown.length === 0 && (
                    <tr>
                      <td colSpan={4} className="muted">
                        {t('Nenhuma magia preparada nesses filtros.')}
                      </td>
                    </tr>
                  )}
                  {bookShown.map(({ sp, combat }) => {
                    const slot = castLevel(sp);
                    const { damage, heal, name, rollName, rays, extra } = spellAt(sp, combat, slot);
                    const options = slotOptions(sheet.spellcasting.slots, sp.level);
                    return (
                      <tr key={sp.id} className={lastCast[sp.id] ? 'cast' : ''}>
                        <td className="cell-name">
                          <strong>{name}</strong> <span className="quick-level">{sp.level === 0 ? t('Truque') : t('{n}º', { n: sp.level })}</span>
                          {extra}
                          {lastCast[sp.id] && (
                            <span className="tag ok">{t('conjurada no {n}º', { n: lastCast[sp.id] })}</span>
                          )}
                        </td>
                        <td data-label={t('Conjurar')} className="cell-cast">
                          {sp.level === 0 ? (
                            <span className="muted small">{t('à vontade')}</span>
                          ) : (
                            <span className="cast-control">
                              {options.length > 1 && (
                                <select
                                  value={slot}
                                  aria-label={t('Círculo do espaço')}
                                  onChange={(e) => setCastAt({ ...castAt, [sp.id]: +e.target.value })}
                                >
                                  {options.map((o) => (
                                    <option key={o.level} value={o.level}>
                                      {t('{n}º ({left})', { n: o.level, left: o.left })}
                                    </option>
                                  ))}
                                </select>
                              )}
                              {castButton(sp, combat)}
                            </span>
                          )}
                        </td>
                        <td data-label={t('Acerto ou CD')}>
                          {combat.attack && castable && (
                            <RollButton
                              kind="attack"
                              label={t('Ataque: {name}', { name: rollName })}
                              count={rays}
                              bonus={d.spellAttack!}
                              className="strong"
                              disadvantage={d.armor.noSpellcasting ? armorReason : undefined}
                              breakdown={spellAttackInfo}
                            />
                          )}
                          {combat.save && (
                            <span className="spell-save">
                              {spellDc()} {t(ABILITY_ABBR[combat.save])}
                            </span>
                          )}
                          {(!combat.attack || !castable) && !combat.save && <span className="muted">—</span>}
                        </td>
                        <td data-label={t('Dano ou cura')} className="cell-effect">
                          <SpellEffect name={rollName} combat={combat} damage={damage} heal={heal} />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              <p className="muted small">
                {t('Conjurar gasta um espaço do círculo escolhido e já rola o ataque, o dano ou a cura. Os botões de rolar ao lado não gastam espaço (outro raio, rolar de novo). Truques não gastam espaço e ficam mais fortes nos níveis 5, 11 e 17.')}
              </p>
            </section>
          )}

          <section className="card span-all">
            <h3>{t('Conjuração')}</h3>
            <div className="row wrap">
              <label className="inline">
                {t('Atributo')}
                <select
                  value={sheet.spellcasting.ability ?? ''}
                  disabled={readOnly}
                  onChange={(e) =>
                    set({
                      spellcasting: {
                        ...sheet.spellcasting,
                        ability: (e.target.value || undefined) as typeof sheet.spellcasting.ability,
                      },
                    })
                  }
                >
                  <option value="">{t('da classe')}</option>
                  {ABILITIES.map((a) => (
                    <option key={a} value={a}>
                      {t(ABILITY_NAMES[a])}
                    </option>
                  ))}
                </select>
              </label>
              {d.spellSaveDc !== undefined ? (
                <>
                  <Tile label={t('CD de magia')} value={<BonusTip info={spellDcInfo!}>{d.spellSaveDc}</BonusTip>} />
                  <div className="stat-tile">
                    <RollButton
                      kind="attack"
                      label={t('Ataque de magia')}
                      bonus={d.spellAttack!}
                      className="v"
                      disadvantage={d.armor.noSpellcasting ? armorReason : undefined}
                      breakdown={spellAttackInfo}
                    />
                    <span className="l">{t('Ataque de magia')}</span>
                  </div>
                </>
              ) : (
                <span className="muted">{t('Classe sem conjuração. Escolha um atributo se precisar.')}</span>
              )}
            </div>
            <div className="slots">
              {sheet.spellcasting.slots.map((slot, i) => (
                <div key={i} className={`slot ${slot.max ? '' : 'empty'}`}>
                  <span className="muted small">{t('{n}º', { n: i + 1 })}</span>
                  {num(slot.used, (n) => updSlot(i, { used: Math.max(0, Math.min(slot.max, n)) }), { min: 0 })}
                  <span>/</span>
                  {num(slot.max, (n) => updSlot(i, { max: Math.max(0, n) }), { min: 0 })}
                </div>
              ))}
            </div>
            {!readOnly && spellCatalog && (
              <div className="row wrap spell-add">
                <label className="inline small">
                  <input type="checkbox" checked={anySpell} onChange={(e) => setAnySpell(e.target.checked)} />
                  {t('Qualquer magia')}
                </label>
                <span className="muted small">
                  {anySpell || !lists.length
                    ? t('Sugestões do livro todo até o {n}º círculo.', { n: maxCircle })
                    : t('Sugestões das suas classes: {lists}.', {
                        lists: lists
                          .map((l) => {
                            const id = l.listClass.split('|')[0].toLowerCase() as keyof typeof CLASSES;
                            const name = CLASSES[id] ? t(CLASSES[id].name) : l.listClass.split('|')[0];
                            const base = l.maxLevel
                              ? t('{cls} até o {n}º círculo', { cls: name, n: l.maxLevel })
                              : t('{cls} (só truques)', { cls: name });
                            return [base, ...spellListNotes(l)].join(' ');
                          })
                          .join(', '),
                      })}
                </span>
              </div>
            )}
            <SpellFilters
              value={listFilter}
              onChange={setListFilter}
              spells={[...sheet.spellcasting.spells.filter((sp) => sp.name.trim()), ...bookSpells]}
            />
            {spellTable(true)}
            {spellTable(false)}
          </section>
        </div>
      )}

      {tab === 'Inventário' && (
        <div className="sheet-grid">
          <section className="card span-all">
            <ArmorSummary d={d} edition={sheet.edition} />
            <div className="row wrap currency">
              {(['cp', 'sp', 'ep', 'gp', 'pp'] as const).map((c) => (
                <label key={c} className="boxed">
                  {t({ cp: 'PC', sp: 'PP', ep: 'PE', gp: 'PO', pp: 'PL' }[c])}
                  {num(sheet.currency[c], (n) => set({ currency: { ...sheet.currency, [c]: Math.max(0, n) } }), {
                    min: 0,
                  })}
                </label>
              ))}
            </div>
            <table className="table inventory-table align-top">
              <thead>
                <tr>
                  <th>{t('Item')}</th>
                  <th>{t('Qtd.')}</th>
                  <th>{t('Peso')}</th>
                  <th>{t('Equipado')}</th>
                  <th>{t('Sintonizado')}</th>
                  <th>{t('Notas')}</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {sheet.inventory.map((it, i) => {
                  const upd = (p: Partial<typeof it>) =>
                    set({ inventory: sheet.inventory.map((x, j) => (j === i ? { ...x, ...p } : x)) });
                  const gear = itemGear(it, sheet.edition);
                  const isGear = !!(gear.armor || gear.weapon);
                  const magic = itemMagic(it);
                  return (
                    <Fragment key={it.id}>
                    <tr>
                      <td>
                        {named(it.name, (s) => upd({ name: s }), 'item')}
                        {isGear && <GearLine armor={gear.armor} weapon={gear.weapon} trained={!gear.armor || armorOk(sheet, gear.armor)} />}
                        {(magic.bonuses || magic.attunement) && (
                          <span className="gear-line muted small">
                            {[magic.bonuses && bonusText(magic.bonuses), magic.attunement && t('requer sintonização')]
                              .filter(Boolean)
                              .join(' · ')}
                            {magic.attunement && it.equipped && !it.attuned && (
                              <span className="warn-text"> · {t('sintonize para o bônus valer')}</span>
                            )}
                          </span>
                        )}
                        <button className="link small" onClick={() => setPropsOpen(propsOpen === it.id ? null : it.id)}>
                          {propsOpen === it.id ? t('fechar propriedades') : t('dano, CA e bônus')}
                        </button>
                      </td>
                      <td className="narrow">
                        {num(it.quantity, (n) => upd({ quantity: Math.max(0, n) }), { min: 0 })}
                      </td>
                      <td className="narrow">
                        <input
                          type="number"
                          step="0.5"
                          min={0}
                          value={it.weight}
                          disabled={readOnly}
                          onChange={(e) => upd({ weight: Math.max(0, +e.target.value) })}
                        />
                      </td>
                      <td className={isGear ? 'cell-equip' : 'cell-check'}>
                        {isGear ? (
                          <button
                            className={`pill equip ${it.equipped ? 'on' : ''}`}
                            disabled={readOnly}
                            aria-pressed={it.equipped}
                            onClick={() => equip(it, !it.equipped)}
                          >
                            {it.equipped ? (gear.armor ? t('Vestindo') : t('Equipada')) : t('Equipar')}
                          </button>
                        ) : (
                          <input
                            type="checkbox"
                            checked={it.equipped}
                            disabled={readOnly}
                            onChange={(e) => upd({ equipped: e.target.checked })}
                          />
                        )}
                      </td>
                      <td className="cell-check">
                        <input
                          type="checkbox"
                          checked={it.attuned}
                          disabled={readOnly}
                          onChange={(e) => upd({ attuned: e.target.checked })}
                        />
                      </td>
                      <td>{text(itemNotes(it.notes), (s) => upd({ notes: s }))}</td>
                      <td className="cell-remove">
                        {!readOnly && (
                          <button
                            className="link"
                            onClick={() => set({ inventory: sheet.inventory.filter((_, j) => j !== i) })}
                          >
                            ✕
                          </button>
                        )}
                      </td>
                    </tr>
                    {propsOpen === it.id && (
                      <tr className="item-props-row">
                        <td colSpan={7}>
                          <ItemPropsEditor
                            readOnly={readOnly}
                            value={{ ...gear, bonuses: magic.bonuses, attunement: magic.attunement || undefined }}
                            onChange={(p) => onChange && !readOnly && onChange(setItemProps(sheet, it.id, p))}
                          />
                        </td>
                      </tr>
                    )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
            {!readOnly && (
              <button
                className="link"
                onClick={() =>
                  set({
                    inventory: [
                      ...sheet.inventory,
                      { id: uid(), name: '', quantity: 1, weight: 0, equipped: false, attuned: false, notes: '' },
                    ],
                  })
                }
              >
                {t('+ item')}
              </button>
            )}
            <p className="muted small">
              {t('Peso total: {weight} lb · Capacidade de carga: {capacity} lb · Sintonizados: {attuned}/3', {
                weight: sheet.inventory.reduce((s, it) => s + it.weight * it.quantity, 0),
                capacity: d.carryingCapacity,
                attuned: sheet.inventory.filter((it) => it.attuned).length,
              })}
            </p>
            <label>
              {t('Bugiganga')}
              {text(sheet.trinket, (s) => set({ trinket: s }))}
            </label>
          </section>
        </div>
      )}

      {tab === 'Traços' && (
        <div className="sheet-grid">
          <section className="card span-all">
            {(sheet.edition !== '2014' || sheet.originFeat) && (
              <p>
                {t('Talento de origem:')} <strong>{term(sheet.originFeat) || '—'}</strong>
              </p>
            )}
            {sheet.features.map((f, i) => {
              const upd = (p: Partial<typeof f>) =>
                set({ features: sheet.features.map((x, j) => (j === i ? { ...x, ...p } : x)) });
              return (
                <div key={f.id} className="feature">
                  <div className="row">
                    {named(f.name, (s) => upd({ name: s }), 'feature', t('Nome'))}
                    {named(f.source, (s) => upd({ source: s }), 'feature', t('Origem (classe, espécie, talento…)'))}
                    {!readOnly && (
                      <button
                        className="link"
                        onClick={() => set({ features: sheet.features.filter((_, j) => j !== i) })}
                      >
                        ✕
                      </button>
                    )}
                  </div>
                  {area(f.description, (s) => upd({ description: s }), 3)}
                  <FeatureDice name={f.name} text={f.description} />
                  <GoogleTranslateLink text={f.description} />
                  {!readOnly && (
                    <label className="check small muted">
                      <input
                        type="checkbox"
                        checked={!!featureUsage(sheet, f)}
                        onChange={(e) => upd({ usable: e.target.checked })}
                      />
                      {t('Usável (aparece em Ataques e magias)')}
                    </label>
                  )}
                </div>
              );
            })}
            {!readOnly && (
              <button
                className="link"
                onClick={() =>
                  set({ features: [...sheet.features, { id: uid(), name: '', source: '', description: '' }] })
                }
              >
                {t('+ traço ou característica')}
              </button>
            )}
          </section>
        </div>
      )}

      {tab === 'História' && (
        <div className="sheet-grid">
          <section className="card span-all">
            <div className="grid2">
              <label>
                {t('Jogador')}
                {text(sheet.playerName, (s) => set({ playerName: s }))}
              </label>
              <label>
                {t('Alinhamento')}
                {named(sheet.alignment, (s) => set({ alignment: s }))}
              </label>
              <label>
                {sheet.edition === '2014' ? t('Raça') : t('Espécie')}
                {named(sheet.species, (s) => set({ species: s }))}
              </label>
              <label>
                {t('Antecedente')}
                {named(sheet.background, (s) => set({ background: s }))}
              </label>
              <label>
                {t('XP')}
                {num(sheet.xp, (n) => set({ xp: Math.max(0, n) }), { min: 0 })}
              </label>
            </div>
            <label>
              {t('Descrição do antecedente')}
              {area(sheet.backgroundDescription, (s) => set({ backgroundDescription: s }), 3)}
            </label>
            <label>
              {t('Aparência')}
              {area(sheet.appearance, (s) => set({ appearance: s }), 3)}
            </label>
            <label>
              {t('História')}
              {area(sheet.backstory, (s) => set({ backstory: s }), 8)}
            </label>
            <label>
              {t('Anotações')}
              {area(sheet.notes, (s) => set({ notes: s }), 8)}
            </label>
          </section>
        </div>
      )}
    </div>
  );

  // Círculo em que a magia vai ser conjurada: o escolhido, ou o menor espaço que ainda resta.
  function castLevel(sp: SheetSpell) {
    const options = slotOptions(sheet.spellcasting.slots, sp.level);
    const chosen = castAt[sp.id];
    if (chosen && options.some((o) => o.level === chosen)) return chosen;
    return options.find((o) => o.left > 0)?.level ?? sp.level;
  }

  // Botão de conjurar (como no Baldur's Gate 3): gasta o espaço e rola o que a magia faz.
  function castButton(sp: SheetSpell, combat: SpellCombat) {
    const level = castLevel(sp);
    const left = slotOptions(sheet.spellcasting.slots, sp.level).find((o) => o.level === level)?.left ?? 0;
    const blocked = d.armor.noSpellcasting ? t('Vestindo armadura sem treinamento: não pode conjurar magias.') : '';
    return (
      <button
        type="button"
        className="cast-button small"
        disabled={readOnly || !left || !!blocked}
        title={blocked || (left ? t('Gastar um espaço do {n}º círculo', { n: level }) : t('Não restam espaços do {n}º círculo.', { n: level }))}
        onClick={() => cast(sp, combat, level)}
      >
        ✦ {t('Conjurar')} <span className="muted">{t('{n}º', { n: level })}</span>
      </button>
    );
  }

  // O que a magia faz no círculo `slot`: dano e cura já com o aumento, quantos raios ou
  // dardos e as notas do que muda (alvos, duração...). rollName leva o círculo quando é maior.
  function spellAt(sp: SheetSpell, combat: SpellCombat, slot: number) {
    const name = term(sp.name, 'spell') || t('Magia');
    const proj = spellProjectiles(sp, combat, d.level, slot);
    const notes = upcastNotes(sp, slot, sheet.edition === '2014' ? '2014' : '2024');
    const extra = (
      <>
        {proj && proj.count > 1 && (
          <span className="muted small">
            {' '}
            {proj.kind === 'dart'
              ? t('{n} dardos de {f}', { n: proj.count, f: combat.damage ?? '' })
              : t('{n} raios', { n: proj.count })}
          </span>
        )}
        {notes.length > 0 && (
          <span className="upcast-notes" title={t('Em círculos superiores')}>
            {notes.map((n) => t(n.text, n.params)).join(' · ')}
          </span>
        )}
      </>
    );
    return {
      name,
      rollName: sp.level > 0 && slot > sp.level ? `${name} (${t('{n}º', { n: slot })})` : name,
      damage: spellDamage(sp, combat, d.level, slot),
      heal: spellHealing(sp, combat, slot, castingMod),
      rays: proj && proj.kind !== 'dart' ? proj.count : 1,
      extra,
    };
  }

  function cast(sp: SheetSpell, combat: SpellCombat, level: number) {
    set({ spellcasting: { ...sheet.spellcasting, slots: spendSlot(sheet.spellcasting.slots, level) } });
    setCastAt({ ...castAt, [sp.id]: level });
    setLastCast({ ...lastCast, [sp.id]: level });
    const { rollName: name, damage, heal, rays } = spellAt(sp, combat, level);
    const dice = (v: string) => !!v && !/^\d+$/.test(v);
    if (combat.attack && castable) roller.d20(t('Ataque: {name}', { name }), d.spellAttack!, 'normal', 'attack', rays);
    else if (dice(damage)) roller.formula(t('Dano: {name}', { name }), damage, 'damage');
    else if (dice(heal))
      roller.formula(combat.tempHp ? t('PV temporários: {name}', { name }) : t('Cura: {name}', { name }), heal, 'hp');
  }

  // Espaços de magia por círculo, como bolinhas: cheia é espaço livre. Tocar gasta ou recupera.
  function slotBar() {
    const slots = sheet.spellcasting.slots;
    if (!slots.some((s) => s.max > 0)) return null;
    const used = slots.some((s) => s.used > 0);
    const pact = pactMagic(sheet.classes);
    const pactUsed = !!pact && (slots[pact.level - 1]?.used ?? 0) > 0;
    return (
      <div className="slot-bar" aria-label={t('Espaços de magia')}>
        {slots.map((s, i) =>
          s.max > 0 ? (
            <span key={i} className="slot-level">
              <span className="muted small">
                {t('{n}º', { n: i + 1 })}
                {pact?.level === i + 1 && <span className="tag gold">{t('Pacto')}</span>}
              </span>
              <span className="pips" title={t('Espaços restantes: {n}', { n: s.max - s.used })}>
                {Array.from({ length: s.max }, (_, k) => {
                  const free = k < s.max - s.used;
                  return (
                    <button
                      key={k}
                      type="button"
                      disabled={readOnly}
                      className={free ? 'on' : ''}
                      aria-label={free ? t('Gastar um espaço do {n}º círculo', { n: i + 1 }) : t('Recuperar um espaço do {n}º círculo', { n: i + 1 })}
                      onClick={() => updSlot(i, { used: free ? s.used + 1 : s.used - 1 })}
                    >
                      {free ? '●' : '○'}
                    </button>
                  );
                })}
              </span>
            </span>
          ) : null,
        )}
        {!readOnly && pactUsed && (
          <button
            type="button"
            className="link small"
            title={t('Os espaços de pacto do Bruxo voltam no Descanso Curto.')}
            onClick={() => set({ spellcasting: { ...sheet.spellcasting, slots: recoverPactSlots(slots, pact!) } })}
          >
            {t('Descanso Curto: recuperar pacto')}
          </button>
        )}
        {!readOnly && used && (
          <button
            type="button"
            className="link small"
            onClick={() => set({ spellcasting: { ...sheet.spellcasting, slots: slots.map((s) => ({ ...s, used: 0 })) } })}
          >
            {t('Descanso Longo: recuperar espaços')}
          </button>
        )}
      </div>
    );
  }

  function updSlot(i: number, p: Partial<{ max: number; used: number }>) {
    set({
      spellcasting: {
        ...sheet.spellcasting,
        slots: sheet.spellcasting.slots.map((s, j) => (j === i ? { ...s, ...p } : s)),
      },
    });
  }
}

// Efeitos da exaustão no idioma da tela (como exhaustionEffects, em shared).
function exhaustionText(sheet: Sheet): string {
  const n = sheet.exhaustion;
  if (sheet.edition === '2014')
    return EXHAUSTION_2014.slice(0, n)
      .map((e) => t(e))
      .join('; ');
  return t('{d20} no d20, −{feet}', { d20: -2 * n, feet: feet(5 * n) }) + (n === 6 ? ` · ${t('morte')}` : '');
}

function Pips({
  label,
  value,
  readOnly,
  onChange,
}: {
  label: string;
  value: number;
  readOnly: boolean;
  onChange(v: number): void;
}) {
  return (
    <span className="pips">
      {label}
      {[1, 2, 3].map((n) => (
        <button
          key={n}
          disabled={readOnly}
          className={n <= value ? 'on' : ''}
          onClick={() => onChange(n === value ? n - 1 : n)}
        >
          {n <= value ? '●' : '○'}
        </button>
      ))}
    </span>
  );
}

function Field({ label, hint, children }: { label: string; hint?: ReactNode; children: ReactNode }) {
  return (
    <label className="field">
      <span className="field-label">{label}</span>
      {children}
      {hint && <span className="field-hint">{hint}</span>}
    </label>
  );
}

const armorOk = (sheet: Sheet, a: ItemArmor) => sheet.armorTraining[a.kind === 'shield' ? 'shields' : a.kind];

function DamageButtons({
  name,
  damage,
  crit,
  versatile,
  parts,
}: {
  name: string;
  damage: string;
  crit: string;
  versatile?: string;
  parts?: BonusPart[];
}) {
  const label = t('Dano: {name}', { name });
  return (
    <span className="damage-rolls">
      <DiceButton
        label={label}
        formula={damage}
        kind="damage"
        breakdown={parts?.length ? { title: label, parts, total: damage } : undefined}
      />
      {versatile && (
        <DiceButton
          label={t('Dano com duas mãos: {name}', { name })}
          formula={versatile}
          className="alt"
          title={t('Versátil, com duas mãos: {formula}', { formula: versatile })}
        />
      )}
      {crit && (
        <DiceButton
          label={t('Dano crítico: {name}', { name })}
          formula={crit}
          className="alt"
          text={t('crít.')}
          crit
          title={t('Crítico: {formula}', { formula: crit })}
        />
      )}
    </span>
  );
}

// Dano e cura de uma magia, cada valor com o seu tipo ao lado: dados viram botões; valor
// fixo (Cura Completa: 70) só aparece.
function SpellEffect({ name, combat, damage, heal }: { name: string; combat: SpellCombat; damage: string; heal: string }) {
  if (!damage && !heal) return <span className="muted">—</span>;
  const fixed = (v: string) => /^\d+$/.test(v);
  const temp = !!combat.tempHp;
  return (
    <span className="spell-effect">
      {damage && (
        <span className="effect-part">
          {fixed(damage) ? (
            <span className="fixed-amount" title={t('Valor fixo')}>
              {damage}
            </span>
          ) : (
            <DamageButtons name={name} damage={damage} crit={combat.attack || combat.onHit ? critFormula(damage) : ''} />
          )}
          {combat.damageType && <span className="tag">{term(combat.damageType)}</span>}
        </span>
      )}
      {heal && (
        <span className="effect-part">
          {fixed(heal) ? (
            <span className={`fixed-amount ${temp ? 'temp' : 'heal'}`} title={t('Valor fixo')}>
              {heal}
            </span>
          ) : (
            <DiceButton
              label={temp ? t('PV temporários: {name}', { name }) : t('Cura: {name}', { name })}
              formula={heal}
              kind="hp"
              className={temp ? 'temp' : 'heal'}
            />
          )}
          <span className={`tag ${temp ? 'gold' : 'ok'}`}>{temp ? t('PV temporários') : t('Cura')}</span>
        </span>
      )}
    </span>
  );
}

// "Armadura pesada · CA 16 · FOR 13 · desvantagem em Furtividade" / "1d8 Cortante · Versátil (1d10)".
function GearLine({ armor, weapon, trained }: { armor?: ItemArmor; weapon?: InventoryItem['weapon']; trained: boolean }) {
  const parts: string[] = [];
  if (armor) {
    const bonus = armor.bonus ? ` +${armor.bonus}` : '';
    if (armor.kind === 'shield') parts.push(t('Escudo'), t('CA +{n}', { n: armor.ac + (armor.bonus ?? 0) }));
    else {
      parts.push(t('Armadura {kind}', { kind: t(ARMOR_KIND[armor.kind]) }));
      parts.push(
        `${t('CA {n}', { n: armor.ac })}${armor.kind === 'light' ? ` + ${t('DES')}` : armor.kind === 'medium' ? ` + ${t('DES (máx. 2)')}` : ''}${bonus}`,
      );
      if (armor.strength) parts.push(t('FOR {n}', { n: armor.strength }));
      if (armor.stealth) parts.push(t('desvantagem em Furtividade'));
    }
  }
  if (weapon) {
    parts.push(`${weapon.damage}${weapon.bonus ? `+${weapon.bonus}` : ''} ${term(weapon.damageType)}`.trim());
    if (weapon.versatile) parts.push(t('Versátil ({dice})', { dice: weapon.versatile }));
  }
  return (
    <span className="gear-line muted small">
      {parts.join(' · ')}
      {!trained && <span className="warn-text"> · {t('sem treinamento')}</span>}
    </span>
  );
}

// "+1 CA, +1 em salvaguardas, CON 19".
function bonusText(b: ItemBonuses): string {
  return describeBonuses(b)
    .map(({ key, n = 0, ability }) => {
      const v = formatModifier(n);
      const ab = ability ? t(ABILITY_ABBR[ability]) : '';
      switch (key) {
        case 'ac':
          return t('{n} CA', { n: v });
        case 'acUnarmored':
          return t('{n} CA sem armadura nem escudo', { n: v });
        case 'save':
          return t('{n} em salvaguardas', { n: v });
        case 'check':
          return t('{n} em testes de atributo', { n: v });
        case 'proficiency':
          return t('{n} no bônus de proficiência', { n: v });
        case 'spellAttack':
          return t('{n} no ataque de magia', { n: v });
        case 'spellDc':
          return t('{n} na CD de magia', { n: v });
        case 'weaponAttack':
          return t('{n} no ataque com armas', { n: v });
        case 'weaponDamage':
          return t('{n} no dano de armas', { n: v });
        case 'rangedAttack':
          return t('{n} no ataque com armas à distância', { n: v });
        case 'rangedDamage':
          return t('{n} no dano de armas à distância', { n: v });
        case 'abilityAdd':
          return t('{ability} {n} (máx. 20)', { ability: ab, n: v });
        case 'abilitySet':
          return t('{ability} {n}', { ability: ab, n });
        default:
          return '';
      }
    })
    .filter(Boolean)
    .join(', ');
}

// Anéis, mantos, amuletos e focos em uso, e os que faltam sintonizar.
function ItemBonusSummary({ d }: { d: DerivedStats }) {
  const { sources, unattuned } = d.armor.items;
  if (!sources.length && !unattuned.length) return null;
  return (
    <div className="armor-summary">
      {sources.length > 0 && (
        <p className="small">
          <strong>{t('Bônus de itens:')}</strong>{' '}
          {sources.map((s) => `${term(s.item.name, 'item')} (${bonusText(s.bonuses)})`).join(' · ')}
        </p>
      )}
      {unattuned.length > 0 && (
        <p className="warn-line soft">
          {t('Sem sintonização, não dão bônus: {items}.', {
            items: unattuned.map((it) => term(it.name, 'item')).join(', '),
          })}
        </p>
      )}
    </div>
  );
}

// Armadura e escudo vestidos e o que eles causam pelas regras de treinamento.
function ArmorSummary({ d, edition }: { d: DerivedStats; edition: Sheet['edition'] }) {
  const a = d.armor;
  const worn = [a.armor && term(a.armor.item.name, 'item'), a.shield && term(a.shield.item.name, 'item')].filter(Boolean).join(' + ');
  const base = {
    armor: '',
    unarmored: t('sem armadura'),
    barbarian: t('Defesa sem Armadura (Bárbaro)'),
    monk: t('Defesa sem Armadura (Monge)'),
    draconic: t('Resiliência Dracônica'),
  }[a.base];
  const kinds = a.untrained.filter((k) => k !== 'shield' || edition === '2014').map((k) => t(ARMOR_KIND[k]));
  return (
    <div className="armor-summary">
      <p className="small">
        <strong>{t('Equipamento:')}</strong> {[worn, base].filter(Boolean).join(' · ')} ·{' '}
        {t('CA {n} pelo equipamento', { n: a.armorClass })}
        {a.defenseStyle && ` (${t('+1 do estilo Defesa')})`}
        {a.itemAc !== 0 && ` (${t('{n} de itens', { n: formatModifier(a.itemAc) })})`}
      </p>
      {a.disadvantageStrDex && (
        <p className="warn-line">
          {t('Sem treinamento em armadura {kinds}: desvantagem em testes, salvaguardas e ataques de Força e Destreza, e não pode conjurar magias.', {
            kinds: kinds.join(', '),
          })}
        </p>
      )}
      {a.shieldIgnored && <p className="warn-line">{t('Sem treinamento em escudos: o escudo não soma na CA.')}</p>}
      {a.stealthDisadvantage && <p className="warn-line soft">{t('Desvantagem em testes de Furtividade por causa da armadura.')}</p>}
      {a.strengthRequired && a.speedPenalty > 0 && (
        <p className="warn-line soft">
          {t('A armadura pede Força {n}: deslocamento −{feet}.', { n: a.strengthRequired, feet: feet(a.speedPenalty) })}
        </p>
      )}
    </div>
  );
}

// Dados que aparecem no texto de uma característica ("2d4 + 2", "1d12") viram botões.
function FeatureDice({ name, text }: { name: string; text: string }) {
  const formulas = [
    ...new Set(splitRollable(text).flatMap((p) => ('dice' in p ? [p.dice.replace(/\s+/g, ' ').replace(/^d/i, '1d')] : []))),
  ];
  if (!formulas.length) return null;
  const label = term(name, 'feature') || t('Característica');
  return (
    <div className="chips feature-dice">
      {formulas.slice(0, 8).map((f) => (
        <DiceButton key={f} label={label} formula={f} kind="other" />
      ))}
    </div>
  );
}

type SetSheet = (patch: Partial<Sheet>) => void;

// Atributos alternativos do ataque (Pacto da Lâmina, Bordão Místico...): um toque usa, outro desfaz.
function AbilityOptions({ sheet, atk, readOnly, set }: { sheet: Sheet; atk: Attack; readOnly: boolean; set: SetSheet }) {
  const options = weaponAbilityOptions(sheet, atk);
  if (!options.length) return null;
  const apply = (ability: Attack['ability']) =>
    set({ attacks: sheet.attacks.map((a) => (a.id === atk.id ? { ...a, ability } : a)) });
  return (
    <span className="chips ability-options">
      {options.map((o) => {
        const on = atk.ability === o.ability;
        const feature = o.bind ? sheet.features.find((f) => featureUsage(sheet, f)?.bind?.source === o.source) : undefined;
        const toggle = () => {
          if (feature) set(bindFeatureWeapon(sheet, feature.id, on && feature.attackId === atk.id ? '' : atk.id));
          else apply(on ? defaultAttackAbility(sheet, atk) : o.ability);
        };
        return (
          <button
            key={o.source}
            className={`chip small${on ? ' on' : ''}`}
            disabled={readOnly}
            title={t('Usar {ability} no ataque e no dano ({source})', {
              ability: t(ABILITY_NAMES[o.ability]),
              source: term(o.source, o.kind),
            })}
            onClick={toggle}
          >
            {t(ABILITY_ABBR[o.ability])} · {term(o.source, o.kind)}
          </button>
        );
      })}
    </span>
  );
}

const ACTIVATION: Record<Activation, string> = {
  action: tk('Ação'),
  bonus: tk('Ação Bônus'),
  reaction: tk('Reação'),
  other: tk('Especial'),
};

// Características de classe, subclasse, espécie e talentos que se usam ou ativam: tipo de
// ação, usos (marcados ao usar, recuperados no descanso) e, nas de vínculo, a arma.
function UsableFeatures({ sheet, readOnly, set }: { sheet: Sheet; readOnly: boolean; set: SetSheet }) {
  const rows = sheet.features.flatMap((f) => {
    const usage = featureUsage(sheet, f);
    return usage ? [{ f, usage }] : [];
  });
  if (!rows.length) return null;
  const upd = (id: string, p: Partial<Sheet['features'][number]>) =>
    set({ features: sheet.features.map((x) => (x.id === id ? { ...x, ...p } : x)) });
  return (
    <section className="card span-all">
      <h3>{t('Características usáveis')}</h3>
      <div className="usable-features">
        {rows.map(({ f, usage }) => {
          const max = f.uses?.max ?? usage.uses ?? 0;
          const used = Math.min(max, f.uses?.used ?? 0);
          const weapons = usage.bind
            ? sheet.attacks.filter((a) => weaponAbilityOptions(sheet, a).some((o) => o.source === usage.bind!.source))
            : [];
          return (
            <div key={f.id} className="usable-feature">
              <div className="row">
                <strong>{term(f.name, 'feature')}</strong>
                <span className="tag">{t(ACTIVATION[usage.activation])}</span>
                {usage.recharge && (
                  <span className="muted small">
                    {usage.recharge === 'short' ? t('recarrega no Descanso Curto ou Longo') : t('recarrega no Descanso Longo')}
                  </span>
                )}
                {f.source && <span className="muted small">{term(f.source, 'feature')}</span>}
              </div>
              <div className="row">
                {max > 0 && (
                  <span className="pips" title={t('Usos restantes: {n}', { n: max - used })}>
                    {Array.from({ length: max }, (_, i) => (
                      <button
                        key={i}
                        disabled={readOnly}
                        className={i < max - used ? 'on' : ''}
                        onClick={() => upd(f.id, { uses: { max, used: i < max - used ? max - i : max - i - 1 } })}
                      >
                        {i < max - used ? '●' : '○'}
                      </button>
                    ))}
                  </span>
                )}
                {!readOnly && (
                  <>
                    {max > 0 && (
                      <button className="small" disabled={used >= max} onClick={() => upd(f.id, { uses: { max, used: used + 1 } })}>
                        {t('Usar')}
                      </button>
                    )}
                    {max > 0 && used > 0 && (
                      <button className="link small" onClick={() => upd(f.id, { uses: { max, used: 0 } })}>
                        {t('recuperar')}
                      </button>
                    )}
                    <label className="small muted">
                      {t('Usos')}{' '}
                      <input
                        type="number"
                        className="narrow"
                        min={0}
                        max={99}
                        value={max}
                        onChange={(e) =>
                          e.target.value !== '' &&
                          upd(f.id, { uses: { max: Math.max(0, Math.min(99, Math.trunc(+e.target.value))), used } })
                        }
                      />
                    </label>
                  </>
                )}
                {usage.bind && (
                  <label className="small">
                    {t('Arma vinculada ({ability})', { ability: t(ABILITY_ABBR[usage.bind.ability]) })}{' '}
                    <select
                      value={f.attackId && weapons.some((a) => a.id === f.attackId) ? f.attackId : ''}
                      disabled={readOnly}
                      onChange={(e) => set(bindFeatureWeapon(sheet, f.id, e.target.value))}
                    >
                      <option value="">{t('nenhuma')}</option>
                      {weapons.map((a) => (
                        <option key={a.id} value={a.id}>
                          {term(a.name, 'item') || t('arma')}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
              </div>
              {f.description && (
                <details className="rules-text spell-details">
                  <summary>{t('Descrição')}</summary>
                  <div className="body">
                    {f.description}
                    <GoogleTranslateLink text={f.description} />
                  </div>
                  <FeatureDice name={f.name} text={f.description} />
                </details>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
