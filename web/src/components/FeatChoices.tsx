import {
  ABILITY_ABBR,
  ABILITY_NAMES,
  catalogKey,
  grantOption,
  resolveAbilityGrant,
  spellChoiceOptions,
  type AbilityGrant,
  type CatalogSpell,
  type FeatChoiceState,
  type SpellGrantChoice,
  type SpellGrantOption,
} from '@dnd55/shared';
import { CatalogList } from './CatalogList';
import { circle, spellMeta, t, term } from '../lib/i18n';

// Escolhas próprias de um talento ou espécie: opção (Magic Initiate: Cleric, Druid
// ou Wizard; linhagem), atributo de conjuração, magias de cada escolha e aumentos
// de atributo. O resultado é calculado por resolveSpellGrant/resolveAbilityGrant.

interface Props {
  spells?: SpellGrantOption[];
  abilities?: AbilityGrant[];
  state: FeatChoiceState;
  onChange: (s: FeatChoiceState) => void;
  spellCatalog: CatalogSpell[] | null;
  visibleSpell: (s: CatalogSpell) => boolean;
  books: Record<string, string>;
  level: number; // nível de personagem
  lockedOption?: boolean; // opção definida pelo antecedente (ex.: Magic Initiate (Wizard))
  optionLabel?: string;
}

const optionName = (n: string) => term(n.replace(/ Spells$/, '')) || t('Opção');
const or = () => ` ${t('ou')} `;

function choiceLabel(c: SpellGrantChoice): string {
  const lv = c.levels.length ? c.levels.map((l) => circle(l).toLowerCase()).join(or()) : t('magia');
  const classes = c.classes.map((x) => term(x[0].toUpperCase() + x.slice(1))).join(or());
  const label = c.classes.length
    ? t('{count} × {level} da lista de {classes}', { count: c.count, level: lv, classes })
    : `${c.count} × ${lv}`;
  return c.ritual ? `${label} ${t('(só rituais)')}` : label;
}

function altLabel(a: AbilityGrant): string {
  const fixed = Object.entries(a.fixed).map(([k, v]) => `+${v} ${t(ABILITY_ABBR[k as keyof typeof ABILITY_ABBR])}`);
  const ch = a.choose
    ? a.choose.count === 1
      ? t('+{amount} em um atributo', { amount: a.choose.amount })
      : t('+{amount} em {count} atributos', { amount: a.choose.amount, count: a.choose.count })
    : '';
  return [...fixed, ch].filter(Boolean).join(` ${t('e')} `);
}

export function FeatChoices({
  spells,
  abilities,
  state,
  onChange,
  spellCatalog,
  visibleSpell,
  books,
  level,
  lockedOption,
  optionLabel,
}: Props) {
  const opt = grantOption(spells, state);
  const ab = resolveAbilityGrant(abilities, state);
  const alt = abilities?.[Math.min(state.alt ?? 0, (abilities?.length ?? 1) - 1)];
  const lists = spellCatalog?.filter(visibleSpell) ?? [];
  if (!spells?.length && !abilities?.length) return null;

  return (
    <div className="feat-choices">
      {!!abilities?.length && (
        <>
          <span className="field-label">{t('Aumento de atributo (máx. {max})', { max: ab.max })}</span>
          {abilities.length > 1 && (
            <div className="pills">
              {abilities.map((a, i) => (
                <button
                  key={i}
                  className={`pill ${(state.alt ?? 0) === i ? 'on' : ''}`}
                  onClick={() => onChange({ ...state, alt: i, abilities: [] })}
                >
                  {altLabel(a)}
                </button>
              ))}
            </div>
          )}
          {abilities.length === 1 && alt && <p className="muted small">{altLabel(alt)}</p>}
          {alt?.choose && (
            <div className="pills">
              {alt.choose.from.map((a) => {
                const on = ab.chosen.includes(a);
                return (
                  <button
                    key={a}
                    className={`pill ${on ? 'on' : ''}`}
                    disabled={!on && ab.chosen.length >= alt.choose!.count}
                    onClick={() =>
                      onChange({ ...state, abilities: on ? ab.chosen.filter((x) => x !== a) : [...ab.chosen, a] })
                    }
                  >
                    {t(ABILITY_NAMES[a])}
                  </button>
                );
              })}
            </div>
          )}
        </>
      )}

      {!!spells?.length && (
        <>
          {spells.length > 1 && (
            <>
              <span className="field-label">{optionLabel ?? t('Opção')}</span>
              <div className="pills">
                {spells.map((o, i) => (
                  <button
                    key={o.name || i}
                    className={`pill ${opt === o ? 'on' : ''}`}
                    disabled={lockedOption && opt !== o}
                    onClick={() => onChange({ ...state, option: i, spells: {} })}
                  >
                    {optionName(o.name)}
                  </button>
                ))}
              </div>
            </>
          )}
          {opt && opt.abilityChoice.length > 0 && (
            <>
              <span className="field-label">{t('Atributo de conjuração')}</span>
              <div className="pills">
                {opt.abilityChoice.map((a) => (
                  <button
                    key={a}
                    className={`pill ${state.ability === a ? 'on' : ''}`}
                    onClick={() => onChange({ ...state, ability: a })}
                  >
                    {t(ABILITY_NAMES[a])}
                  </button>
                ))}
              </div>
            </>
          )}
          {opt && opt.fixed.length > 0 && (
            <p className="muted small">
              {t('Magias:')}{' '}
              {opt.fixed
                .map(
                  (f) =>
                    `${term(
                      f.name.replace(/\b\w/g, (c) => c.toUpperCase()),
                      'spell',
                    )} (${t('nível {level}', { level: f.atLevel })}${f.note ? `, ${spellMeta(f.note)}` : ''})`,
                )
                .join('; ')}
              .
            </p>
          )}
          {opt &&
            opt.choices.map((c, i) => {
              if (c.atLevel > level) return null;
              const items = spellChoiceOptions(c, lists);
              const sel = (state.spells?.[i] ?? []).filter((k) => items.some((s) => catalogKey(s) === k)).slice(0, c.count);
              return (
                <div key={i}>
                  <span className="field-label">
                    {choiceLabel(c)} ({sel.length}/{c.count}){c.note ? ` · ${spellMeta(c.note)}` : ''}
                  </span>
                  {!spellCatalog ? (
                    <p className="muted small">{t('Carregando magias…')}</p>
                  ) : (
                    <CatalogList
                      items={items}
                      books={books}
                      selected={sel}
                      describe={(s) => `${circle(s.level)} · ${term(s.school)}`}
                      details={(s) => spellDetails(s)}
                      disabled={() => sel.length >= c.count}
                      onToggle={(s) => {
                        const k = catalogKey(s);
                        const next = sel.includes(k) ? sel.filter((x) => x !== k) : [...sel, k].slice(0, c.count);
                        onChange({ ...state, spells: { ...state.spells, [i]: next } });
                      }}
                    />
                  )}
                </div>
              );
            })}
          {!opt && <p className="muted small">{t('Escolha uma opção acima.')}</p>}
        </>
      )}
    </div>
  );
}

// Texto do botão "ⓘ" de uma magia do catálogo.
export const spellDetails = (s: CatalogSpell) =>
  [
    [term(s.school), spellMeta(s.castingTime), spellMeta(s.range), s.components, spellMeta(s.duration)].join(' · '),
    s.text,
  ].join('\n\n');
