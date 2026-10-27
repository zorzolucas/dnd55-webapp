import {
  ABILITIES,
  ABILITY_ABBR,
  MONSTER_SECTIONS,
  SIZE_NAMES,
  SKILLS,
  deriveMonster,
  formatModifier,
  rollDice,
  splitRollable,
  type Monster,
} from '@dnd55/shared';
import { Avatar, DiceButton, RollButton, RollSource, Tile } from './ui';
import { feet, num, t, term, terms } from '../lib/i18n';

// Statblock no formato do Monster Manual 2024, com bônus e dados roláveis.
export function MonsterStatblock({ monster: m }: { monster: Monster }) {
  const d = deriveMonster(m);
  const name = term(m.name, 'monster');
  const size = m.size.map((x) => t(SIZE_NAMES[x])).join(` ${t('ou')} `);
  const subtitle = [`${size} ${terms(m.type)}`.trim(), terms(m.alignment)].filter(Boolean).join(', ');
  const hpRollable = m.hp.formula && rollDice(m.hp.formula);

  const props: [string, React.ReactNode][] = [];
  if (d.skills.length) {
    props.push([
      t('Perícias'),
      d.skills.map((s, i) => (
        <span key={s.skill} className="nowrap">
          {i > 0 && ', '}
          {term(SKILLS[s.skill].name)} <RollButton label={`${name}: ${term(SKILLS[s.skill].name)}`} bonus={s.bonus} type="skill" />
        </span>
      )),
    ]);
  }
  if (m.vulnerabilities) props.push([t('Vulnerabilidades'), terms(m.vulnerabilities)]);
  if (m.resistances) props.push([t('Resistências'), terms(m.resistances)]);
  if (m.immunities) props.push([t('Imunidades'), terms(m.immunities)]);
  if (m.gear) props.push([t('Equipamento'), terms(m.gear, 'item')]);
  props.push([
    t('Sentidos'),
    [terms(m.senses), t('Percepção passiva {n}', { n: d.passivePerception })].filter(Boolean).join(', '),
  ]);
  props.push([t('Idiomas'), terms(m.languages) || '—']);
  props.push([
    t('ND'),
    `${m.cr} (XP ${num(d.xp)}${m.crNote ? `, ${t('ou')} ${terms(m.crNote)}` : ''}; ${t('BP')} ${formatModifier(d.proficiencyBonus)})`,
  ]);

  return (
    <RollSource name={name}>
      <div className="statblock">
        <div className="card sheet-header monster-header">
          <Avatar name={name} large />
          <div className="grow">
            <h1 className="monster-name">{name}</h1>
            <p className="muted monster-sub">{subtitle}</p>
            {m.origin.kind === '5etools' && (
              <span className="tags">
                <span className="tag">
                  {t('5etools')}
                  {m.origin.source && ` · ${m.origin.source}`}
                  {m.origin.page !== undefined && t(', p. {page}', { page: m.origin.page })}
                </span>
              </span>
            )}
          </div>
        </div>

        <div className="stat-strip monster-strip">
          <Tile label={m.acNote ? t('CA · {note}', { note: terms(m.acNote) }) : t('Classe de armadura')} value={m.ac} />
          <div className="stat-tile">
            <RollButton className="v" label={t('{name}: iniciativa', { name })} bonus={d.initiative} type="initiative" />
            <span className="l">{t('Iniciativa ({initiativeScore})', { initiativeScore: d.initiativeScore })}</span>
          </div>
          <div className="stat-tile">
            <span className="v">{m.hp.average}</span>
            <span className="l">
              {t('PV')}{' '}
              {hpRollable ? (
                <DiceButton label={t('{name}: pontos de vida', { name })} formula={m.hp.formula} type="hp" />
              ) : (
                m.hp.formula
              )}
            </span>
          </div>
          <Tile label={t('Deslocamento')} value={feet(m.speed.walk)} />
          <Tile label={t('ND · {xp} XP', { xp: num(d.xp) })} value={m.cr} />
          <Tile label={t('Proficiência')} value={formatModifier(d.proficiencyBonus)} />
        </div>

        <div className="card monster-card">
          <div className="monster-abilities">
            {ABILITIES.map((a) => (
              <div key={a} className={`monster-ability ${d.saves[a].proficient ? 'prof' : ''}`}>
                <span className="abbr">{t(ABILITY_ABBR[a])}</span>
                <span className="score">{m.abilities[a]}</span>
                <span className="pair">
                  <span className="field-label">{t('Mod')}</span>
                  <RollButton label={`${name}: ${t(ABILITY_ABBR[a])}`} bonus={d.modifiers[a]} type="check" />
                </span>
                <span className="pair">
                  <span className="field-label">{t('Salv')}</span>
                  <RollButton
                    label={t('{name}: salvaguarda de {ability}', { name, ability: t(ABILITY_ABBR[a]) })}
                    bonus={d.saves[a].bonus}
                    type="save"
                  />
                </span>
              </div>
            ))}
          </div>

          <dl className="monster-props">
            <div>
              <dt>{t('Deslocamento')}</dt>
              <dd>{speedText(m)}</dd>
            </div>
            {props.map(([label, value]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>

          <div className="monster-sections">
            {MONSTER_SECTIONS.map(([key, title]) =>
              m[key].length ? (
                <section key={key} className="monster-section">
                  <h3>{t(title)}</h3>
                  {key === 'legendaryActions' && (
                    <p className="muted small">
                      {legendaryIntro(m.legendaryIntro) ||
                        t('Usos de ações lendárias: {legendaryUses}.', { legendaryUses: m.legendaryUses })}
                    </p>
                  )}
                  {m[key].map((e) => (
                    <p key={e.id} className="monster-entry">
                      {e.name && <strong>{term(e.name, 'feature')}. </strong>}
                      <RollableText text={e.text} label={`${name}: ${term(e.name, 'feature')}`} />
                    </p>
                  ))}
                </section>
              ) : null,
            )}
          </div>
          {m.notes && (
            <section className="monster-section">
              <h3>{t('Notas do mestre')}</h3>
              <p className="monster-entry">{m.notes}</p>
            </section>
          )}
        </div>
      </div>
    </RollSource>
  );
}

// Texto do 5etools com a frase que a importação acrescenta em português.
const legendaryIntro = (text: string) =>
  text.replace(/Usos de ações lendárias: (\d+) \((\d+) no covil\)\./, (_, n: string, lair: string) =>
    t('Usos de ações lendárias: {n} ({lair} no covil).', { n, lair }),
  );

// Deslocamento no idioma da tela (como speedLabel, em shared).
export function speedText(m: Monster): string {
  const s = m.speed;
  const parts = [feet(s.walk)];
  if (s.burrow) parts.push(`${t('escavação')} ${feet(s.burrow)}`);
  if (s.climb) parts.push(`${t('escalada')} ${feet(s.climb)}`);
  if (s.fly) parts.push(`${t('voo')} ${feet(s.fly)}${s.hover ? ` (${t('pairar')})` : ''}`);
  if (s.swim) parts.push(`${t('natação')} ${feet(s.swim)}`);
  if (s.note) parts.push(terms(s.note));
  return parts.join(', ');
}

function RollableText({ text, label }: { text: string; label: string }) {
  return (
    <>
      {splitRollable(text).map((part, i) =>
        'attack' in part ? (
          <RollButton key={i} label={t('{label} (ataque)', { label })} bonus={part.attack} type="attack" />
        ) : 'dice' in part ? (
          <DiceButton key={i} label={label} formula={part.dice} type="damage" />
        ) : (
          <span key={i}>{part.text}</span>
        ),
      )}
    </>
  );
}
