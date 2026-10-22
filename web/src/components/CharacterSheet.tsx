import { useState, type ReactNode } from 'react';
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
  deriveStats,
  formatModifier,
  hitDice,
  suggestedMaxHp,
  unarmoredAc,
  type CharacterSheet as Sheet,
  type ProficiencyLevel,
  type TermKind,
} from '@dnd55/shared';
import { Avatar, RollButton, Tile } from './ui';
import { classLabelText, feet, itemNotes, spellMeta, t, term, terms, tk } from '../lib/i18n';

interface Props {
  sheet: Sheet;
  readOnly?: boolean;
  onChange?: (next: Sheet) => void;
}

// Os nomes das abas são as chaves de tradução.
const TABS = [tk('Principal'), tk('Ataques e magias'), tk('Inventário'), tk('Traços'), tk('História')] as const;
const PROF_CYCLE: ProficiencyLevel[] = ['none', 'proficient', 'expertise'];
const PROF_MARK = { none: '○', proficient: '●', expertise: '◆' };
// Como na ficha oficial: Força, Destreza e Constituição à esquerda; Inteligência, Sabedoria e Carisma à direita.
const ABILITY_COLUMNS = [
  ['str', 'dex', 'con'],
  ['int', 'wis', 'cha'],
] as const;
const uid = () => crypto.randomUUID();

export function CharacterSheet({ sheet, readOnly = false, onChange }: Props) {
  const [tab, setTab] = useState<(typeof TABS)[number]>('Principal');
  const [hpDelta, setHpDelta] = useState('');
  const d = deriveStats(sheet);
  const set = (patch: Partial<Sheet>) => !readOnly && onChange?.({ ...sheet, ...patch });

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
        <Tile icon="⛨" label={t('Classe de armadura')} value={sheet.armorClass} />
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
          <RollButton label={t('Iniciativa')} bonus={d.initiative} className="v" />
          <span className="l">{t('Iniciativa')}</span>
        </div>
        <Tile icon="➜" label={t('Deslocamento')} value={feet(d.speed)} />
        <Tile icon="★" label={t('Proficiência')} value={formatModifier(d.proficiencyBonus)} />
        <Tile icon="👁" label={t('Percepção passiva')} value={d.passivePerception} />
      </div>
      <p className="muted small roll-hint">{t('Clique em qualquer bônus para rolar um d20.')}</p>

      <nav className="tabs">
        {TABS.map((name) => (
          <button key={name} className={name === tab ? 'active' : ''} onClick={() => setTab(name)}>
            {t(name)}
          </button>
        ))}
      </nav>

      {tab === 'Principal' && (
        <div className="sheet-main">
          <div className="attr-columns">
            {ABILITY_COLUMNS.map((col) => (
              <div key={col[0]} className="attr-col">
                {col.map((a) => (
                  <section key={a} className="ability-block">
                    <header className="ability-head">
                      <span className="ability-name">{t(ABILITY_NAMES[a])}</span>
                      <div className="ability-values">
                        <span className="ability-mod">
                          <RollButton
                            label={t('Teste de {ability}', { ability: t(ABILITY_NAMES[a]) })}
                            bonus={d.modifiers[a] + d.d20Penalty}
                            className="mod"
                          />
                          <span className="field-label">{t('Modificador')}</span>
                        </span>
                        <span className="ability-score">
                          {num(sheet.abilities[a], (n) => set({ abilities: { ...sheet.abilities, [a]: n } }), {
                            min: 1,
                            max: 30,
                          })}
                          <span className="field-label">{t('Valor')}</span>
                        </span>
                      </div>
                    </header>
                    <ul className="ability-rows">
                      <li className={`save-row ${d.saves[a].proficient ? 'prof' : ''}`}>
                        <span
                          className="prof-mark"
                          title={d.saves[a].proficient ? t('Proficiente') : t('Sem proficiência')}
                        >
                          {d.saves[a].proficient ? '●' : '○'}
                        </span>
                        <RollButton
                          label={t('Salvaguarda de {ability}', { ability: t(ABILITY_NAMES[a]) })}
                          bonus={d.saves[a].bonus}
                          className="bonus"
                        />
                        <strong>{t('Salvaguarda')}</strong>
                      </li>
                      {SKILL_KEYS.filter((s) => SKILLS[s].ability === a).map((s) => {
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
                            <RollButton label={term(SKILLS[s].name)} bonus={d.skills[s].bonus} className="bonus" />
                            {term(SKILLS[s].name)}
                          </li>
                        );
                      })}
                    </ul>
                  </section>
                ))}
              </div>
            ))}
            <p className="muted small passives">
              {t('Percepção passiva {perception} · Intuição passiva {insight} · Investigação passiva {investigation}', {
                perception: d.passivePerception,
                insight: d.passiveInsight,
                investigation: d.passiveInvestigation,
              })}
            </p>
          </div>

          <div className="sheet-side">
            <section className="card combat">
              <h3>{t('Combate')}</h3>
              <div className="fields">
                <Field
                  label={t('Classe de armadura')}
                  hint={
                    !readOnly && (
                      <button className="link" onClick={() => set({ armorClass: unarmoredAc(sheet) })}>
                        {t('sem armadura: {n}', { n: unarmoredAc(sheet) })}
                      </button>
                    )
                  }
                >
                  {num(sheet.armorClass, (n) => set({ armorClass: n }))}
                </Field>
                <Field label={t('Deslocamento')}>{num(sheet.speed, (n) => set({ speed: n }), { min: 0 })}</Field>
                <Field label={t('Bônus de iniciativa')}>
                  {num(sheet.initiativeBonus, (n) => set({ initiativeBonus: n }))}
                </Field>
              </div>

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
      )}

      {tab === 'Ataques e magias' && (
        <div className="sheet-grid">
          <section className="card span-all">
            <h3>{t('Armas e truques de dano')}</h3>
            <table className="table">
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
                  return (
                    <tr key={atk.id}>
                      <td>{named(atk.name, (s) => upd({ name: s }), 'item')}</td>
                      <td>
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
                      </td>
                      <td>
                        <input
                          type="checkbox"
                          checked={atk.proficient}
                          disabled={readOnly}
                          onChange={(e) => upd({ proficient: e.target.checked })}
                        />
                      </td>
                      <td className="narrow">{num(atk.bonus, (n) => upd({ bonus: n }))}</td>
                      <td>
                        <RollButton
                          label={t('Ataque: {name}', { name: term(atk.name, 'item') || t('arma') })}
                          bonus={derived.toHit}
                          className="strong"
                        />
                      </td>
                      <td>
                        {text(atk.damage, (s) => upd({ damage: s }), '1d8')}
                        <span className="muted small">{derived.damage}</span>
                      </td>
                      <td>{named(atk.damageType, (s) => upd({ damageType: s }))}</td>
                      {sheet.edition !== '2014' && <td>{named(atk.mastery, (s) => upd({ mastery: s }))}</td>}
                      <td>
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
                  <Tile label={t('CD de magia')} value={d.spellSaveDc} />
                  <div className="stat-tile">
                    <RollButton label={t('Ataque de magia')} bonus={d.spellAttack!} className="v" />
                    <span className="l">{t('Ataque de magia')}</span>
                  </div>
                </>
              ) : (
                <span className="muted">{t('Classe sem conjuração. Escolha um atributo se precisar.')}</span>
              )}
            </div>
            <div className="slots">
              {sheet.spellcasting.slots.map((slot, i) => (
                <div key={i} className="slot">
                  <span className="muted small">{t('{n}º', { n: i + 1 })}</span>
                  {num(slot.used, (n) => updSlot(i, { used: Math.max(0, Math.min(slot.max, n)) }), { min: 0 })}
                  <span>/</span>
                  {num(slot.max, (n) => updSlot(i, { max: Math.max(0, n) }), { min: 0 })}
                </div>
              ))}
            </div>
            <table className="table">
              <thead>
                <tr>
                  <th>{t('Círculo')}</th>
                  <th>{t('Magia')}</th>
                  <th>{t('Preparada')}</th>
                  <th>{t('Notas')}</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {[...sheet.spellcasting.spells]
                  .sort((a, b) => a.level - b.level || a.name.localeCompare(b.name))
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
                        <td className="narrow">
                          {num(sp.level, (n) => upd({ level: Math.max(0, Math.min(9, n)) }), { min: 0, max: 9 })}
                        </td>
                        <td>
                          {named(sp.name, (s) => upd({ name: s }), 'spell')}
                          {sp.description && (
                            <details className="rules-text spell-details">
                              <summary>
                                {[
                                  term(sp.school),
                                  spellMeta(sp.castingTime),
                                  spellMeta(sp.range),
                                  spellMeta(sp.duration),
                                  sp.source,
                                ]
                                  .filter(Boolean)
                                  .join(' · ')}
                              </summary>
                              <div className="body">
                                {sp.components && (
                                  <p className="muted small">
                                    {t('Componentes: {components}', { components: sp.components })}
                                  </p>
                                )}
                                {sp.description}
                              </div>
                            </details>
                          )}
                        </td>
                        <td>
                          <input
                            type="checkbox"
                            checked={sp.prepared}
                            disabled={readOnly}
                            onChange={(e) => upd({ prepared: e.target.checked })}
                          />
                        </td>
                        <td>{named(sp.notes, (s) => upd({ notes: s }))}</td>
                        <td>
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
                onClick={() =>
                  set({
                    spellcasting: {
                      ...sheet.spellcasting,
                      spells: [
                        ...sheet.spellcasting.spells,
                        { id: uid(), name: '', level: 0, prepared: false, notes: '' },
                      ],
                    },
                  })
                }
              >
                {t('+ magia')}
              </button>
            )}
          </section>
        </div>
      )}

      {tab === 'Inventário' && (
        <div className="sheet-grid">
          <section className="card span-all">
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
            <table className="table">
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
                  return (
                    <tr key={it.id}>
                      <td>{named(it.name, (s) => upd({ name: s }), 'item')}</td>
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
                      <td>
                        <input
                          type="checkbox"
                          checked={it.equipped}
                          disabled={readOnly}
                          onChange={(e) => upd({ equipped: e.target.checked })}
                        />
                      </td>
                      <td>
                        <input
                          type="checkbox"
                          checked={it.attuned}
                          disabled={readOnly}
                          onChange={(e) => upd({ attuned: e.target.checked })}
                        />
                      </td>
                      <td>{text(itemNotes(it.notes), (s) => upd({ notes: s }))}</td>
                      <td>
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
