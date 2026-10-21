import {
  ABILITIES,
  ABILITY_ABBR,
  MONSTER_SECTIONS,
  SKILLS,
  deriveMonster,
  formatModifier,
  rollDice,
  sizeLabel,
  speedLabel,
  splitRollable,
  type Monster,
} from '@dnd55/shared';
import { Avatar, DiceButton, RollButton, Tile } from './ui';

// Statblock no formato do Monster Manual 2024, com bônus e dados roláveis.
export function MonsterStatblock({ monster: m }: { monster: Monster }) {
  const d = deriveMonster(m);
  const subtitle = [`${sizeLabel(m)} ${m.type}`.trim(), m.alignment].filter(Boolean).join(', ');
  const hpRollable = m.hp.formula && rollDice(m.hp.formula);

  const props: [string, React.ReactNode][] = [];
  if (d.skills.length) {
    props.push([
      'Perícias',
      d.skills.map((s, i) => (
        <span key={s.skill} className="nowrap">
          {i > 0 && ', '}
          {SKILLS[s.skill].name} <RollButton label={`${m.name}: ${SKILLS[s.skill].name}`} bonus={s.bonus} />
        </span>
      )),
    ]);
  }
  if (m.vulnerabilities) props.push(['Vulnerabilidades', m.vulnerabilities]);
  if (m.resistances) props.push(['Resistências', m.resistances]);
  if (m.immunities) props.push(['Imunidades', m.immunities]);
  if (m.gear) props.push(['Equipamento', m.gear]);
  props.push(['Sentidos', [m.senses, `Percepção passiva ${d.passivePerception}`].filter(Boolean).join(', ')]);
  props.push(['Idiomas', m.languages || '—']);
  props.push([
    'ND',
    `${m.cr} (XP ${d.xp.toLocaleString('pt-BR')}${m.crNote ? `, ou ${m.crNote}` : ''}; BP ${formatModifier(d.proficiencyBonus)})`,
  ]);

  return (
    <div className="statblock">
      <div className="card sheet-header monster-header">
        <Avatar name={m.name} large />
        <div className="grow">
          <h1 className="monster-name">{m.name}</h1>
          <p className="muted monster-sub">{subtitle}</p>
          {m.origin.kind === '5etools' && (
            <span className="tags">
              <span className="tag">
                5etools{m.origin.source && ` · ${m.origin.source}`}
                {m.origin.page !== undefined && `, p. ${m.origin.page}`}
              </span>
            </span>
          )}
        </div>
      </div>

      <div className="stat-strip monster-strip">
        <Tile label={m.acNote ? `CA · ${m.acNote}` : 'Classe de armadura'} value={m.ac} />
        <div className="stat-tile">
          <RollButton className="v" label={`${m.name}: iniciativa`} bonus={d.initiative} />
          <span className="l">Iniciativa ({d.initiativeScore})</span>
        </div>
        <div className="stat-tile">
          <span className="v">{m.hp.average}</span>
          <span className="l">
            PV{' '}
            {hpRollable ? <DiceButton label={`${m.name}: pontos de vida`} formula={m.hp.formula} /> : m.hp.formula}
          </span>
        </div>
        <Tile label="Deslocamento" value={`${m.speed.walk} pés`} />
        <Tile label={`ND · ${d.xp.toLocaleString('pt-BR')} XP`} value={m.cr} />
        <Tile label="Proficiência" value={formatModifier(d.proficiencyBonus)} />
      </div>

      <div className="card monster-card">
        <div className="monster-abilities">
          {ABILITIES.map((a) => (
            <div key={a} className={`monster-ability ${d.saves[a].proficient ? 'prof' : ''}`}>
              <span className="abbr">{ABILITY_ABBR[a]}</span>
              <span className="score">{m.abilities[a]}</span>
              <span className="pair">
                <span className="field-label">Mod</span>
                <RollButton label={`${m.name}: ${ABILITY_ABBR[a]}`} bonus={d.modifiers[a]} />
              </span>
              <span className="pair">
                <span className="field-label">Salv</span>
                <RollButton label={`${m.name}: salvaguarda de ${ABILITY_ABBR[a]}`} bonus={d.saves[a].bonus} />
              </span>
            </div>
          ))}
        </div>

        <dl className="monster-props">
          <div>
            <dt>Deslocamento</dt>
            <dd>{speedLabel(m)}</dd>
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
                <h3>{title}</h3>
                {key === 'legendaryActions' && (
                  <p className="muted small">
                    {m.legendaryIntro || `Usos de ações lendárias: ${m.legendaryUses}.`}
                  </p>
                )}
                {m[key].map((e) => (
                  <p key={e.id} className="monster-entry">
                    {e.name && <strong>{e.name}. </strong>}
                    <RollableText text={e.text} label={`${m.name}: ${e.name}`} />
                  </p>
                ))}
              </section>
            ) : null,
          )}
        </div>
        {m.notes && (
          <section className="monster-section">
            <h3>Notas do mestre</h3>
            <p className="monster-entry">{m.notes}</p>
          </section>
        )}
      </div>
    </div>
  );
}

function RollableText({ text, label }: { text: string; label: string }) {
  return (
    <>
      {splitRollable(text).map((part, i) =>
        'attack' in part ? (
          <RollButton key={i} label={`${label} (ataque)`} bonus={part.attack} />
        ) : 'dice' in part ? (
          <DiceButton key={i} label={label} formula={part.dice} />
        ) : (
          <span key={i}>{part.text}</span>
        ),
      )}
    </>
  );
}
