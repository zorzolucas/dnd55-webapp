import {
  ABILITIES,
  ABILITY_ABBR,
  MONSTER_SECTIONS,
  SIZE_NAMES,
  SKILLS,
  deriveMonster,
  formatModifier,
  monsterImage,
  rollDice,
  splitRollable,
  statblockTextPt,
  type Monster,
} from '@dnd55/shared';
import { useState } from 'react';
import { Avatar, DiceButton, RollButton, RollSource, Tile } from './ui';
import { feet, getLocale, num, t, term, terms } from '../lib/i18n';
import { downloadToken } from '../lib/tokens';

function TokenDownload({ name, image }: { name: string; image: string }) {
  const [state, setState] = useState<'' | 'busy' | 'missing'>('');
  return (
    <button
      className="link small token-download no-print"
      disabled={state === 'busy'}
      title={t('Baixar a imagem do token deste monstro')}
      onClick={async () => {
        setState('busy');
        setState((await downloadToken({ name, image })) === 'missing' ? 'missing' : '');
      }}
    >
      {state === 'busy' ? t('Baixando…') : state === 'missing' ? t('Token não encontrado') : t('Baixar token')}
    </button>
  );
}

// Statblock no formato do Monster Manual 2024, com bônus e dados roláveis.
export function MonsterStatblock({ monster: m }: { monster: Monster }) {
  const d = deriveMonster(m);
  const name = term(m.name, 'monster');
  const size = m.size.map((x) => t(SIZE_NAMES[x])).join(` ${t('ou')} `);
  const subtitle = [`${size} ${terms(m.type)}`.trim(), terms(m.alignment)].filter(Boolean).join(', ');
  const hpRollable = m.hp.formula && rollDice(m.hp.formula);
  const image = monsterImage(m);

  const props: [string, React.ReactNode][] = [];
  if (d.skills.length) {
    props.push([
      t('Perícias'),
      d.skills.map((s, i) => (
        <span key={s.skill} className="nowrap">
          {i > 0 && ', '}
          {term(SKILLS[s.skill].name)} <RollButton kind="skill" label={`${name}: ${term(SKILLS[s.skill].name)}`} bonus={s.bonus} />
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
    <RollSource source={name}>
    <div className="statblock">
      <div className="card sheet-header monster-header">
        <Avatar name={name} image={image} large />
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
        {image && <TokenDownload name={name} image={image} />}
      </div>

      <div className="stat-strip monster-strip">
        <Tile label={m.acNote ? t('CA · {note}', { note: terms(m.acNote) }) : t('Classe de armadura')} value={m.ac} />
        <div className="stat-tile">
          <RollButton kind="initiative" className="v" label={t('{name}: iniciativa', { name })} bonus={d.initiative} />
          <span className="l">{t('Iniciativa ({initiativeScore})', { initiativeScore: d.initiativeScore })}</span>
        </div>
        <div className="stat-tile">
          <span className="v">{m.hp.average}</span>
          <span className="l">
            {t('PV')}{' '}
            {hpRollable ? (
              <DiceButton kind="hp" label={t('{name}: pontos de vida', { name })} formula={m.hp.formula} />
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
                <RollButton kind="check" label={`${name}: ${t(ABILITY_ABBR[a])}`} bonus={d.modifiers[a]} />
              </span>
              <span className="pair">
                <span className="field-label">{t('Salv')}</span>
                <RollButton
                  kind="save"
                  label={t('{name}: salvaguarda de {ability}', { name, ability: t(ABILITY_ABBR[a]) })}
                  bonus={d.saves[a].bonus}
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
export const legendaryIntro = (text: string) =>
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

// Em PT, as frases-padrão do 5etools ("Melee Attack Roll: +4, reach 5 ft.") saem traduzidas.
function RollableText({ text, label }: { text: string; label: string }) {
  const shown = getLocale() === 'pt' ? statblockTextPt(text) : text;
  return (
    <>
      {splitRollable(shown).map((part, i) =>
        'attack' in part ? (
          <RollButton key={i} kind="attack" label={t('{label} (ataque)', { label })} bonus={part.attack} />
        ) : 'dice' in part ? (
          <DiceButton key={i} label={label} formula={part.dice} />
        ) : (
          <span key={i}>{part.text}</span>
        ),
      )}
    </>
  );
}
