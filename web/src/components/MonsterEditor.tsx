import type { ReactNode } from 'react';
import {
  ABILITIES,
  ABILITY_ABBR,
  ABILITY_NAMES,
  CR_VALUES,
  MONSTER_SECTIONS,
  SIZES,
  SIZE_NAMES,
  SKILLS,
  SKILL_KEYS,
  averageDice,
  deriveMonster,
  formatModifier,
  type Monster,
  type MonsterEntry,
  type Size,
  type Skill,
} from '@dnd55/shared';
import { SectionHead } from './ui';

const uid = () => crypto.randomUUID();
const SPEEDS = [
  ['walk', 'Deslocamento'],
  ['fly', 'Voo'],
  ['swim', 'Natação'],
  ['climb', 'Escalada'],
  ['burrow', 'Escavação'],
] as const;

export function MonsterEditor({ monster: m, onChange }: { monster: Monster; onChange(next: Monster): void }) {
  const d = deriveMonster(m);
  const set = (patch: Partial<Monster>) => onChange({ ...m, ...patch });

  const num = (value: number, apply: (n: number) => void, attrs: { min?: number; max?: number } = {}) => (
    <input
      type="number"
      value={value}
      {...attrs}
      onChange={(e) => e.target.value !== '' && apply(Math.trunc(+e.target.value))}
    />
  );
  // Número opcional: vazio volta ao valor calculado.
  const optNum = (value: number | undefined, placeholder: number, apply: (n: number | undefined) => void) => (
    <input
      type="number"
      value={value ?? ''}
      placeholder={formatModifier(placeholder)}
      onChange={(e) => apply(e.target.value === '' ? undefined : Math.trunc(+e.target.value))}
    />
  );
  const text = (value: string, apply: (s: string) => void, placeholder = '') => (
    <input value={value} placeholder={placeholder} onChange={(e) => apply(e.target.value)} />
  );

  function setSave(a: (typeof ABILITIES)[number], v: number | undefined) {
    const saves = { ...m.saves };
    if (v === undefined) delete saves[a];
    else saves[a] = v;
    set({ saves });
  }
  function setSkill(s: Skill, v: number | undefined) {
    const skills = { ...m.skills };
    if (v === undefined) delete skills[s];
    else skills[s] = v;
    set({ skills });
  }
  const freeSkills = SKILL_KEYS.filter((s) => m.skills[s] === undefined);
  const avg = m.hp.formula ? averageDice(m.hp.formula) : null;

  return (
    <div className="monster-editor">
      <section className="card">
        <SectionHead icon="🐉" title="Identidade" />
        <div className="fields">
          <Field label="Nome" wide>
            {text(m.name, (name) => set({ name }))}
          </Field>
          <Field label="Tamanho">
            <select value={m.size[0]} onChange={(e) => set({ size: [e.target.value as Size] })}>
              {SIZES.map((s) => (
                <option key={s} value={s}>
                  {SIZE_NAMES[s]}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Tipo">{text(m.type, (type) => set({ type }), 'Humanoide (goblinoide)')}</Field>
          <Field label="Alinhamento">{text(m.alignment, (alignment) => set({ alignment }), 'Caótico e Mau')}</Field>
          <Field label="Nível de desafio" hint={`${d.xp.toLocaleString('pt-BR')} XP · BP ${formatModifier(d.proficiencyBonus)}`}>
            <select value={m.cr} onChange={(e) => set({ cr: e.target.value as Monster['cr'] })}>
              {CR_VALUES.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </Field>
          <Field label="Nota do ND">{text(m.crNote, (crNote) => set({ crNote }), 'XP 20.000 no covil')}</Field>
        </div>
      </section>

      <section className="card">
        <SectionHead icon="🛡️" title="Defesa e deslocamento" />
        <div className="fields">
          <Field label="CA">{num(m.ac, (ac) => set({ ac }), { min: 0, max: 50 })}</Field>
          <Field label="Origem da CA" wide>
            {text(m.acNote, (acNote) => set({ acNote }), 'armadura natural')}
          </Field>
          <Field label="PV (média)" hint={avg !== null && avg !== m.hp.average ? <button className="link" onClick={() => set({ hp: { ...m.hp, average: avg } })}>usar média: {avg}</button> : undefined}>
            {num(m.hp.average, (average) => set({ hp: { ...m.hp, average } }), { min: 0 })}
          </Field>
          <Field label="Dados de vida">{text(m.hp.formula, (formula) => set({ hp: { ...m.hp, formula } }), '2d8 + 2')}</Field>
          <Field label="Iniciativa" hint="vazio: mod. DES">
            {optNum(m.initiativeBonus, d.modifiers.dex, (initiativeBonus) => set({ initiativeBonus }))}
          </Field>
        </div>
        <div className="fields">
          {SPEEDS.map(([k, label]) => (
            <Field key={k} label={`${label} (pés)`}>
              {num(m.speed[k], (v) => set({ speed: { ...m.speed, [k]: v } }), { min: 0 })}
            </Field>
          ))}
          <Field label="Nota do deslocamento" wide>
            {text(m.speed.note, (note) => set({ speed: { ...m.speed, note } }), 'só na forma de lobo')}
          </Field>
        </div>
        <label className="inline">
          <input type="checkbox" checked={m.speed.hover} onChange={(e) => set({ speed: { ...m.speed, hover: e.target.checked } })} />
          Pode pairar
        </label>
      </section>

      <section className="card">
        <SectionHead
          icon="💪"
          title="Atributos e salvaguardas"
          hint="Salvaguarda vazia usa o modificador. “+BP” preenche com modificador + proficiência."
        />
        <div className="monster-ability-edit">
          {ABILITIES.map((a) => (
            <div key={a} className="ability-card">
              <span className="eyebrow">{ABILITY_NAMES[a]}</span>
              <div className="top">
                {num(m.abilities[a], (v) => set({ abilities: { ...m.abilities, [a]: v } }), { min: 1, max: 30 })}
                <span className="mod">{formatModifier(d.modifiers[a])}</span>
              </div>
              <span className="field-label">Salvaguarda {ABILITY_ABBR[a]}</span>
              <div className="row">
                {optNum(m.saves[a], d.modifiers[a], (v) => setSave(a, v))}
                <button className="link" onClick={() => setSave(a, d.modifiers[a] + d.proficiencyBonus)}>
                  +BP
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="card">
        <SectionHead icon="🎯" title="Perícias, sentidos e idiomas" />
        <ul className="list">
          {d.skills.map(({ skill, bonus }) => (
            <li key={skill}>
              <span>
                {SKILLS[skill].name} <span className="muted small">({ABILITY_ABBR[SKILLS[skill].ability]})</span>
              </span>
              <span className="row">
                {num(bonus, (v) => setSkill(skill, v))}
                <button className="link" onClick={() => setSkill(skill, undefined)}>
                  remover
                </button>
              </span>
            </li>
          ))}
        </ul>
        {freeSkills.length > 0 && (
          <select
            value=""
            onChange={(e) => {
              const s = e.target.value as Skill;
              setSkill(s, d.modifiers[SKILLS[s].ability] + d.proficiencyBonus);
            }}
          >
            <option value="">+ perícia (com proficiência)</option>
            {freeSkills.map((s) => (
              <option key={s} value={s}>
                {SKILLS[s].name}
              </option>
            ))}
          </select>
        )}
        <div className="fields stack" style={{ marginTop: 14 }}>
          <Field label="Vulnerabilidades">{text(m.vulnerabilities, (vulnerabilities) => set({ vulnerabilities }))}</Field>
          <Field label="Resistências">{text(m.resistances, (resistances) => set({ resistances }), 'Fogo, Frio')}</Field>
          <Field label="Imunidades (dano; condições)">{text(m.immunities, (immunities) => set({ immunities }), 'Veneno; Envenenado')}</Field>
          <Field label="Sentidos">{text(m.senses, (senses) => set({ senses }), 'Visão no Escuro 60 pés')}</Field>
          <Field label="Percepção passiva" hint="vazio: 10 + Percepção">
            <input
              type="number"
              value={m.passivePerception ?? ''}
              placeholder={String(d.passivePerception)}
              onChange={(e) => set({ passivePerception: e.target.value === '' ? undefined : Math.trunc(+e.target.value) })}
            />
          </Field>
          <Field label="Idiomas">{text(m.languages, (languages) => set({ languages }), 'Comum, Goblin')}</Field>
          <Field label="Equipamento">{text(m.gear, (gear) => set({ gear }))}</Field>
        </div>
      </section>

      {MONSTER_SECTIONS.map(([key, title]) => (
        <section key={key} className="card">
          <SectionHead
            icon={key === 'traits' ? '✨' : key === 'legendaryActions' ? '👑' : '⚔️'}
            title={title}
            hint={key === 'actions' ? 'Escreva “Jogada de Ataque: +4” e “1d6 + 2” para rolar na ficha.' : undefined}
          />
          {key === 'legendaryActions' && (
            <div className="fields">
              <Field label="Usos por rodada">{num(m.legendaryUses, (legendaryUses) => set({ legendaryUses }), { min: 0, max: 20 })}</Field>
              <Field label="Introdução" wide>
                {text(m.legendaryIntro, (legendaryIntro) => set({ legendaryIntro }))}
              </Field>
            </div>
          )}
          <EntryList entries={m[key]} onChange={(list) => set({ [key]: list })} />
        </section>
      ))}

      <section className="card">
        <SectionHead icon="📜" title="Notas do mestre" />
        <textarea rows={5} value={m.notes} onChange={(e) => set({ notes: e.target.value })} />
      </section>
    </div>
  );
}

function EntryList({ entries, onChange }: { entries: MonsterEntry[]; onChange(next: MonsterEntry[]): void }) {
  const upd = (i: number, patch: Partial<MonsterEntry>) => onChange(entries.map((e, j) => (j === i ? { ...e, ...patch } : e)));
  const move = (i: number, by: number) => {
    const next = [...entries];
    const [e] = next.splice(i, 1);
    next.splice(i + by, 0, e);
    onChange(next);
  };
  return (
    <>
      {entries.map((e, i) => (
        <div key={e.id} className="entry-edit">
          <div className="row">
            <input className="grow" value={e.name} placeholder="Nome" onChange={(ev) => upd(i, { name: ev.target.value })} />
            <button className="ghost" title="Subir" disabled={i === 0} onClick={() => move(i, -1)}>
              ↑
            </button>
            <button className="ghost" title="Descer" disabled={i === entries.length - 1} onClick={() => move(i, 1)}>
              ↓
            </button>
            <button className="danger ghost" onClick={() => onChange(entries.filter((_, j) => j !== i))}>
              Remover
            </button>
          </div>
          <textarea rows={3} value={e.text} onChange={(ev) => upd(i, { text: ev.target.value })} />
        </div>
      ))}
      <button className="link" onClick={() => onChange([...entries, { id: uid(), name: '', text: '' }])}>
        + adicionar
      </button>
    </>
  );
}

function Field({ label, hint, wide, children }: { label: string; hint?: ReactNode; wide?: boolean; children: ReactNode }) {
  return (
    <label className={`field ${wide ? 'wide' : ''}`}>
      <span className="field-label">{label}</span>
      {children}
      {hint && <span className="field-hint">{hint}</span>}
    </label>
  );
}
