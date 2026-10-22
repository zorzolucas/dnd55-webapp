import { useState, type ReactNode } from 'react';
import {
  ABILITIES,
  ABILITY_ABBR,
  ABILITY_NAMES,
  CLASSES,
  CLASS_IDS,
  CONDITIONS,
  CONDITION_KEYS,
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
} from '@dnd55/shared';
import { Avatar, RollButton, Tile } from './ui';

interface Props {
  sheet: Sheet;
  readOnly?: boolean;
  onChange?: (next: Sheet) => void;
}

const TABS = ['Principal', 'Ataques e magias', 'Inventário', 'Traços', 'História'] as const;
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
            {[sheet.species, sheet.background, classLabel(sheet)].filter(Boolean).join(' · ')} · nível {d.level}
          </p>
        </div>
        <label className={`inspiration ${sheet.heroicInspiration ? 'on' : ''}`}>
          <input
            type="checkbox"
            checked={sheet.heroicInspiration}
            disabled={readOnly}
            onChange={(e) => set({ heroicInspiration: e.target.checked })}
          />
          {sheet.edition === '2014' ? 'Inspiração' : 'Inspiração heroica'}
        </label>
      </header>

      <div className="stat-strip">
        <Tile icon="⛨" label="Classe de armadura" value={sheet.armorClass} />
        <Tile
          icon="♥"
          label="Pontos de vida"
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
          <RollButton label="Iniciativa" bonus={d.initiative} className="v" />
          <span className="l">Iniciativa</span>
        </div>
        <Tile icon="➜" label="Deslocamento" value={`${d.speed} pés`} />
        <Tile icon="★" label="Proficiência" value={formatModifier(d.proficiencyBonus)} />
        <Tile icon="👁" label="Percepção passiva" value={d.passivePerception} />
      </div>
      <p className="muted small roll-hint">Clique em qualquer bônus para rolar um d20.</p>

      <nav className="tabs">
        {TABS.map((t) => (
          <button key={t} className={t === tab ? 'active' : ''} onClick={() => setTab(t)}>
            {t}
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
                      <span className="ability-name">{ABILITY_NAMES[a]}</span>
                      <div className="ability-values">
                        <span className="ability-mod">
                          <RollButton
                            label={`Teste de ${ABILITY_NAMES[a]}`}
                            bonus={d.modifiers[a] + d.d20Penalty}
                            className="mod"
                          />
                          <span className="field-label">Modificador</span>
                        </span>
                        <span className="ability-score">
                          {num(sheet.abilities[a], (n) => set({ abilities: { ...sheet.abilities, [a]: n } }), {
                            min: 1,
                            max: 30,
                          })}
                          <span className="field-label">Valor</span>
                        </span>
                      </div>
                    </header>
                    <ul className="ability-rows">
                      <li className={`save-row ${d.saves[a].proficient ? 'prof' : ''}`}>
                        <span className="prof-mark" title={d.saves[a].proficient ? 'Proficiente' : 'Sem proficiência'}>
                          {d.saves[a].proficient ? '●' : '○'}
                        </span>
                        <RollButton
                          label={`Salvaguarda de ${ABILITY_NAMES[a]}`}
                          bonus={d.saves[a].bonus}
                          className="bonus"
                        />
                        <strong>Salvaguarda</strong>
                      </li>
                      {SKILL_KEYS.filter((s) => SKILLS[s].ability === a).map((s) => {
                        const lvl = d.skills[s].level;
                        return (
                          <li key={s} className={lvl !== 'none' ? 'prof' : ''}>
                            <button
                              className="prof-toggle"
                              disabled={readOnly}
                              title="Clique: nenhuma → proficiente → especialização"
                              onClick={() =>
                                set({ skills: { ...sheet.skills, [s]: PROF_CYCLE[(PROF_CYCLE.indexOf(lvl) + 1) % 3] } })
                              }
                            >
                              {PROF_MARK[lvl]}
                            </button>
                            <RollButton label={SKILLS[s].name} bonus={d.skills[s].bonus} className="bonus" />
                            {SKILLS[s].name}
                          </li>
                        );
                      })}
                    </ul>
                  </section>
                ))}
              </div>
            ))}
            <p className="muted small passives">
              Percepção passiva {d.passivePerception} · Intuição passiva {d.passiveInsight} · Investigação passiva{' '}
              {d.passiveInvestigation}
            </p>
          </div>

          <div className="sheet-side">
            <section className="card combat">
              <h3>Combate</h3>
              <div className="fields">
                <Field
                  label="Classe de armadura"
                  hint={
                    !readOnly && (
                      <button className="link" onClick={() => set({ armorClass: unarmoredAc(sheet) })}>
                        sem armadura: {unarmoredAc(sheet)}
                      </button>
                    )
                  }
                >
                  {num(sheet.armorClass, (n) => set({ armorClass: n }))}
                </Field>
                <Field label="Deslocamento">{num(sheet.speed, (n) => set({ speed: n }), { min: 0 })}</Field>
                <Field label="Bônus de iniciativa">
                  {num(sheet.initiativeBonus, (n) => set({ initiativeBonus: n }))}
                </Field>
              </div>

              <h3>Pontos de vida</h3>
              <div className="hp-display">
                <strong>{sheet.hp.current}</strong>
                <span className="muted">/ {sheet.hp.max}</span>
                {sheet.hp.temp > 0 && <span className="temp-hp">+{sheet.hp.temp} temporários</span>}
              </div>
              <div className="hp-bar">
                <div style={{ width: `${Math.max(0, Math.min(100, (sheet.hp.current / sheet.hp.max) * 100))}%` }} />
              </div>
              <div className="fields">
                <Field label="Atuais">{num(sheet.hp.current, (n) => set({ hp: { ...sheet.hp, current: n } }))}</Field>
                <Field
                  label="Máximo"
                  hint={
                    !readOnly && (
                      <button className="link" onClick={() => set({ hp: { ...sheet.hp, max: suggestedMaxHp(sheet) } })}>
                        sugerido: {suggestedMaxHp(sheet)}
                      </button>
                    )
                  }
                >
                  {num(sheet.hp.max, (n) => set({ hp: { ...sheet.hp, max: Math.max(1, n) } }), { min: 1 })}
                </Field>
                <Field label="Temporários">
                  {num(sheet.hp.temp, (n) => set({ hp: { ...sheet.hp, temp: Math.max(0, n) } }), { min: 0 })}
                </Field>
              </div>
              {!readOnly && (
                <div className="hp-actions">
                  <input
                    type="number"
                    min={0}
                    placeholder="Valor"
                    value={hpDelta}
                    onChange={(e) => setHpDelta(e.target.value)}
                  />
                  <button className="danger" onClick={() => applyHp('damage')}>
                    Dano
                  </button>
                  <button className="ok" onClick={() => applyHp('heal')}>
                    Cura
                  </button>
                </div>
              )}

              <div className="fields">
                <Field label="Dados de vida">
                  <span className="field-value">
                    {Object.entries(hitDice(sheet))
                      .map(([die, n]) => `${n}${die}`)
                      .join(' + ')}
                  </span>
                </Field>
                <Field label="Usados">
                  {num(sheet.hitDiceUsed, (n) => set({ hitDiceUsed: Math.max(0, Math.min(d.level, n)) }), {
                    min: 0,
                    max: d.level,
                  })}
                </Field>
                <Field
                  label="Exaustão"
                  hint={
                    sheet.exhaustion > 0 && d.exhaustionEffects
                  }
                >
                  {num(sheet.exhaustion, (n) => set({ exhaustion: Math.max(0, Math.min(6, n)) }), { min: 0, max: 6 })}
                </Field>
              </div>

              {sheet.hp.current <= 0 && (
                <div className="row">
                  <Pips
                    label="Sucessos"
                    value={sheet.deathSaves.successes}
                    readOnly={readOnly}
                    onChange={(v) => set({ deathSaves: { ...sheet.deathSaves, successes: v } })}
                  />
                  <Pips
                    label="Falhas"
                    value={sheet.deathSaves.failures}
                    readOnly={readOnly}
                    onChange={(v) => set({ deathSaves: { ...sheet.deathSaves, failures: v } })}
                  />
                </div>
              )}

              <h3>Condições</h3>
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
                      {CONDITIONS[c]}
                    </button>
                  );
                })}
              </div>
            </section>

            <section className="card">
              <h3>Classes</h3>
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
                        {CLASSES[c].name}
                      </option>
                    ))}
                  </select>
                  {text(
                    k.subclass,
                    (s) => set({ classes: sheet.classes.map((c, j) => (j === i ? { ...c, subclass: s } : c)) }),
                    'Subclasse',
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
                      remover
                    </button>
                  )}
                </div>
              ))}
              {!readOnly && d.level < 20 && (
                <button
                  className="link"
                  onClick={() => set({ classes: [...sheet.classes, { classId: 'fighter', subclass: '', level: 1 }] })}
                >
                  + multiclasse
                </button>
              )}

              <h3>Proficiências e idiomas</h3>
              <div className="fields stack">
                <Field label="Idiomas">{text(sheet.languages, (s) => set({ languages: s }))}</Field>
                <Field label="Armas">{text(sheet.weaponProficiencies, (s) => set({ weaponProficiencies: s }))}</Field>
                <Field label="Ferramentas">{text(sheet.toolProficiencies, (s) => set({ toolProficiencies: s }))}</Field>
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
                ).map(([k, label]) =>
                  readOnly && !sheet.armorTraining[k] ? null : (
                    <button
                      key={k}
                      className={`pill ${sheet.armorTraining[k] ? 'on' : ''}`}
                      disabled={readOnly}
                      onClick={() => set({ armorTraining: { ...sheet.armorTraining, [k]: !sheet.armorTraining[k] } })}
                    >
                      {label}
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
            <h3>Armas e truques de dano</h3>
            <table className="table">
              <thead>
                <tr>
                  <th>Nome</th>
                  <th>Atributo</th>
                  <th>Prof.</th>
                  <th>Bônus</th>
                  <th>Ataque</th>
                  <th>Dano</th>
                  <th>Tipo</th>
                  {sheet.edition !== '2014' && <th>Maestria</th>}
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
                      <td>{text(atk.name, (s) => upd({ name: s }))}</td>
                      <td>
                        <select
                          value={atk.ability}
                          disabled={readOnly}
                          onChange={(e) => upd({ ability: e.target.value as typeof atk.ability })}
                        >
                          {ABILITIES.map((a) => (
                            <option key={a} value={a}>
                              {ABILITY_ABBR[a]}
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
                        <RollButton label={`Ataque: ${atk.name || 'arma'}`} bonus={derived.toHit} className="strong" />
                      </td>
                      <td>
                        {text(atk.damage, (s) => upd({ damage: s }), '1d8')}
                        <span className="muted small">{derived.damage}</span>
                      </td>
                      <td>{text(atk.damageType, (s) => upd({ damageType: s }))}</td>
                      {sheet.edition !== '2014' && <td>{text(atk.mastery, (s) => upd({ mastery: s }))}</td>}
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
                + ataque
              </button>
            )}
          </section>

          <section className="card span-all">
            <h3>Conjuração</h3>
            <div className="row wrap">
              <label className="inline">
                Atributo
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
                  <option value="">da classe</option>
                  {ABILITIES.map((a) => (
                    <option key={a} value={a}>
                      {ABILITY_NAMES[a]}
                    </option>
                  ))}
                </select>
              </label>
              {d.spellSaveDc !== undefined ? (
                <>
                  <Tile label="CD de magia" value={d.spellSaveDc} />
                  <div className="stat-tile">
                    <RollButton label="Ataque de magia" bonus={d.spellAttack!} className="v" />
                    <span className="l">Ataque de magia</span>
                  </div>
                </>
              ) : (
                <span className="muted">Classe sem conjuração. Escolha um atributo se precisar.</span>
              )}
            </div>
            <div className="slots">
              {sheet.spellcasting.slots.map((slot, i) => (
                <div key={i} className="slot">
                  <span className="muted small">{i + 1}º</span>
                  {num(slot.used, (n) => updSlot(i, { used: Math.max(0, Math.min(slot.max, n)) }), { min: 0 })}
                  <span>/</span>
                  {num(slot.max, (n) => updSlot(i, { max: Math.max(0, n) }), { min: 0 })}
                </div>
              ))}
            </div>
            <table className="table">
              <thead>
                <tr>
                  <th>Círculo</th>
                  <th>Magia</th>
                  <th>Preparada</th>
                  <th>Notas</th>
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
                          {text(sp.name, (s) => upd({ name: s }))}
                          {sp.description && (
                            <details className="rules-text spell-details">
                              <summary>
                                {[sp.school, sp.castingTime, sp.range, sp.duration, sp.source].filter(Boolean).join(' · ')}
                              </summary>
                              <div className="body">
                                {sp.components && <p className="muted small">Componentes: {sp.components}</p>}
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
                        <td>{text(sp.notes, (s) => upd({ notes: s }))}</td>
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
                + magia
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
                  {{ cp: 'PC', sp: 'PP', ep: 'PE', gp: 'PO', pp: 'PL' }[c]}
                  {num(sheet.currency[c], (n) => set({ currency: { ...sheet.currency, [c]: Math.max(0, n) } }), {
                    min: 0,
                  })}
                </label>
              ))}
            </div>
            <table className="table">
              <thead>
                <tr>
                  <th>Item</th>
                  <th>Qtd.</th>
                  <th>Peso</th>
                  <th>Equipado</th>
                  <th>Sintonizado</th>
                  <th>Notas</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {sheet.inventory.map((it, i) => {
                  const upd = (p: Partial<typeof it>) =>
                    set({ inventory: sheet.inventory.map((x, j) => (j === i ? { ...x, ...p } : x)) });
                  return (
                    <tr key={it.id}>
                      <td>{text(it.name, (s) => upd({ name: s }))}</td>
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
                      <td>{text(it.notes, (s) => upd({ notes: s }))}</td>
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
                + item
              </button>
            )}
            <p className="muted small">
              Peso total: {sheet.inventory.reduce((s, it) => s + it.weight * it.quantity, 0)} lb · Capacidade de carga:{' '}
              {d.carryingCapacity} lb · Sintonizados: {sheet.inventory.filter((it) => it.attuned).length}/3
            </p>
            <label>Bugiganga{text(sheet.trinket, (s) => set({ trinket: s }))}</label>
          </section>
        </div>
      )}

      {tab === 'Traços' && (
        <div className="sheet-grid">
          <section className="card span-all">
            {(sheet.edition !== '2014' || sheet.originFeat) && (
              <p>
                Talento de origem: <strong>{sheet.originFeat || '—'}</strong>
              </p>
            )}
            {sheet.features.map((f, i) => {
              const upd = (p: Partial<typeof f>) =>
                set({ features: sheet.features.map((x, j) => (j === i ? { ...x, ...p } : x)) });
              return (
                <div key={f.id} className="feature">
                  <div className="row">
                    {text(f.name, (s) => upd({ name: s }), 'Nome')}
                    {text(f.source, (s) => upd({ source: s }), 'Origem (classe, espécie, talento…)')}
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
                + traço ou característica
              </button>
            )}
          </section>
        </div>
      )}

      {tab === 'História' && (
        <div className="sheet-grid">
          <section className="card span-all">
            <div className="grid2">
              <label>Jogador{text(sheet.playerName, (s) => set({ playerName: s }))}</label>
              <label>Alinhamento{text(sheet.alignment, (s) => set({ alignment: s }))}</label>
              <label>{sheet.edition === '2014' ? 'Raça' : 'Espécie'}{text(sheet.species, (s) => set({ species: s }))}</label>
              <label>Antecedente{text(sheet.background, (s) => set({ background: s }))}</label>
              <label>XP{num(sheet.xp, (n) => set({ xp: Math.max(0, n) }), { min: 0 })}</label>
            </div>
            <label>Aparência{area(sheet.appearance, (s) => set({ appearance: s }), 3)}</label>
            <label>História{area(sheet.backstory, (s) => set({ backstory: s }), 8)}</label>
            <label>Anotações{area(sheet.notes, (s) => set({ notes: s }), 8)}</label>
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
