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
  monsterImage,
  type Monster,
  type MonsterEntry,
  type Size,
  type Skill,
} from '@dnd55/shared';
import { SectionHead } from './ui';
import { num as fmt, t, term, tk } from '../lib/i18n';

const uid = () => crypto.randomUUID();
const SPEEDS = [
  ['walk', tk('Deslocamento')],
  ['fly', tk('Voo')],
  ['swim', tk('Natação')],
  ['climb', tk('Escalada')],
  ['burrow', tk('Escavação')],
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
        <SectionHead icon="🐉" title={t('Identidade')} />
        <div className="fields">
          <Field label={t('Nome')} wide>
            {text(m.name, (name) => set({ name }))}
          </Field>
          <Field label={t('Tamanho')}>
            <select value={m.size[0]} onChange={(e) => set({ size: [e.target.value as Size] })}>
              {SIZES.map((s) => (
                <option key={s} value={s}>
                  {t(SIZE_NAMES[s])}
                </option>
              ))}
            </select>
          </Field>
          <Field label={t('Tipo')}>{text(m.type, (type) => set({ type }), t('Humanoide (goblinoide)'))}</Field>
          <Field label={t('Alinhamento')}>
            {text(m.alignment, (alignment) => set({ alignment }), t('Caótico e Mau'))}
          </Field>
          <Field
            label={t('Nível de desafio')}
            hint={t('{xp} XP · BP {proficiencyBonus}', {
              xp: fmt(d.xp),
              proficiencyBonus: formatModifier(d.proficiencyBonus),
            })}
          >
            <select value={m.cr} onChange={(e) => set({ cr: e.target.value as Monster['cr'] })}>
              {CR_VALUES.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </Field>
          <Field label={t('Nota do ND')}>{text(m.crNote, (crNote) => set({ crNote }), t('XP 20.000 no covil'))}</Field>
          <Field label={t('Imagem (endereço)')} hint={t('Token do 5etools ou qualquer imagem da web; em branco, sem imagem.')} wide>
            {text(monsterImage(m), (image) => set({ image: image.trim() }), 'https://…')}
          </Field>
        </div>
      </section>

      <section className="card">
        <SectionHead icon="🛡️" title={t('Defesa e deslocamento')} />
        <div className="fields">
          <Field label={t('CA')}>{num(m.ac, (ac) => set({ ac }), { min: 0, max: 50 })}</Field>
          <Field label={t('Origem da CA')} wide>
            {text(m.acNote, (acNote) => set({ acNote }), t('armadura natural'))}
          </Field>
          <Field
            label={t('PV (média)')}
            hint={
              avg !== null && avg !== m.hp.average ? (
                <button className="link" onClick={() => set({ hp: { ...m.hp, average: avg } })}>
                  {t('usar média: {avg}', { avg })}
                </button>
              ) : undefined
            }
          >
            {num(m.hp.average, (average) => set({ hp: { ...m.hp, average } }), { min: 0 })}
          </Field>
          <Field label={t('Dados de vida')}>
            {text(m.hp.formula, (formula) => set({ hp: { ...m.hp, formula } }), '2d8 + 2')}
          </Field>
          <Field label={t('Iniciativa')} hint={t('vazio: mod. DES')}>
            {optNum(m.initiativeBonus, d.modifiers.dex, (initiativeBonus) => set({ initiativeBonus }))}
          </Field>
        </div>
        <div className="fields">
          {SPEEDS.map(([k, label]) => (
            <Field key={k} label={t('{label} (pés)', { label: t(label) })}>
              {num(m.speed[k], (v) => set({ speed: { ...m.speed, [k]: v } }), { min: 0 })}
            </Field>
          ))}
          <Field label={t('Nota do deslocamento')} wide>
            {text(m.speed.note, (note) => set({ speed: { ...m.speed, note } }), t('só na forma de lobo'))}
          </Field>
        </div>
        <label className="inline">
          <input
            type="checkbox"
            checked={m.speed.hover}
            onChange={(e) => set({ speed: { ...m.speed, hover: e.target.checked } })}
          />
          {t('Pode pairar')}
        </label>
      </section>

      <section className="card">
        <SectionHead
          icon="💪"
          title={t('Atributos e salvaguardas')}
          hint={t('Salvaguarda vazia usa o modificador. “+BP” preenche com modificador + proficiência.')}
        />
        <div className="monster-ability-edit">
          {ABILITIES.map((a) => (
            <div key={a} className="ability-card">
              <span className="eyebrow">{t(ABILITY_NAMES[a])}</span>
              <div className="top">
                {num(m.abilities[a], (v) => set({ abilities: { ...m.abilities, [a]: v } }), { min: 1, max: 30 })}
                <span className="mod">{formatModifier(d.modifiers[a])}</span>
              </div>
              <span className="field-label">{t('Salvaguarda {ability}', { ability: t(ABILITY_ABBR[a]) })}</span>
              <div className="row">
                {optNum(m.saves[a], d.modifiers[a], (v) => setSave(a, v))}
                <button className="link" onClick={() => setSave(a, d.modifiers[a] + d.proficiencyBonus)}>
                  {t('+BP')}
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="card">
        <SectionHead icon="🎯" title={t('Perícias, sentidos e idiomas')} />
        <ul className="list">
          {d.skills.map(({ skill, bonus }) => (
            <li key={skill}>
              <span>
                {term(SKILLS[skill].name)}{' '}
                <span className="muted small">({t(ABILITY_ABBR[SKILLS[skill].ability])})</span>
              </span>
              <span className="row">
                {num(bonus, (v) => setSkill(skill, v))}
                <button className="link" onClick={() => setSkill(skill, undefined)}>
                  {t('remover')}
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
            <option value="">{t('+ perícia (com proficiência)')}</option>
            {freeSkills.map((s) => (
              <option key={s} value={s}>
                {term(SKILLS[s].name)}
              </option>
            ))}
          </select>
        )}
        <div className="fields stack" style={{ marginTop: 14 }}>
          <Field label={t('Vulnerabilidades')}>
            {text(m.vulnerabilities, (vulnerabilities) => set({ vulnerabilities }))}
          </Field>
          <Field label={t('Resistências')}>
            {text(m.resistances, (resistances) => set({ resistances }), t('Fogo, Frio'))}
          </Field>
          <Field label={t('Imunidades (dano; condições)')}>
            {text(m.immunities, (immunities) => set({ immunities }), t('Veneno; Envenenado'))}
          </Field>
          <Field label={t('Sentidos')}>
            {text(m.senses, (senses) => set({ senses }), t('Visão no Escuro 60 pés'))}
          </Field>
          <Field label={t('Percepção passiva')} hint={t('vazio: 10 + Percepção')}>
            <input
              type="number"
              value={m.passivePerception ?? ''}
              placeholder={String(d.passivePerception)}
              onChange={(e) => set({ passivePerception: e.target.value === '' ? undefined : Math.trunc(+e.target.value) })}
            />
          </Field>
          <Field label={t('Idiomas')}>{text(m.languages, (languages) => set({ languages }), t('Comum, Goblin'))}</Field>
          <Field label={t('Equipamento')}>{text(m.gear, (gear) => set({ gear }))}</Field>
        </div>
      </section>

      {MONSTER_SECTIONS.map(([key, title]) => (
        <section key={key} className="card">
          <SectionHead
            icon={key === 'traits' ? '✨' : key === 'legendaryActions' ? '👑' : '⚔️'}
            title={t(title)}
            hint={key === 'actions' ? t('Escreva “Jogada de Ataque: +4” e “1d6 + 2” para rolar na ficha.') : undefined}
          />
          {key === 'legendaryActions' && (
            <div className="fields">
              <Field label={t('Usos por rodada')}>
                {num(m.legendaryUses, (legendaryUses) => set({ legendaryUses }), { min: 0, max: 20 })}
              </Field>
              <Field label={t('Introdução')} wide>
                {text(m.legendaryIntro, (legendaryIntro) => set({ legendaryIntro }))}
              </Field>
            </div>
          )}
          <EntryList entries={m[key]} onChange={(list) => set({ [key]: list })} />
        </section>
      ))}

      <section className="card">
        <SectionHead icon="📜" title={t('Notas do mestre')} />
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
            <input
              className="grow"
              value={e.name}
              placeholder={t('Nome')}
              onChange={(ev) => upd(i, { name: ev.target.value })}
            />
            <button className="ghost" title={t('Subir')} disabled={i === 0} onClick={() => move(i, -1)}>
              ↑
            </button>
            <button
              className="ghost"
              title={t('Descer')}
              disabled={i === entries.length - 1}
              onClick={() => move(i, 1)}
            >
              ↓
            </button>
            <button className="danger ghost" onClick={() => onChange(entries.filter((_, j) => j !== i))}>
              {t('Remover')}
            </button>
          </div>
          <textarea rows={3} value={e.text} onChange={(ev) => upd(i, { text: ev.target.value })} />
        </div>
      ))}
      <button className="link" onClick={() => onChange([...entries, { id: uid(), name: '', text: '' }])}>
        {t('+ adicionar')}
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
