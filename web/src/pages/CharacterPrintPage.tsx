import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ABILITIES,
  ABILITY_NAMES,
  SKILLS,
  SKILL_KEYS,
  classLabel,
  deriveStats,
  featureUsage,
  formatModifier,
  hasSpellCombat,
  hitDice,
  pactMagic,
  spellCombat,
  spellDamage,
  spellHealing,
  type CharacterDto,
  type CharacterSheet as Sheet,
  type DerivedStats,
  type ProficiencyLevel,
} from '@dnd55/shared';
import { api } from '../lib/api';
import { useFollowEdition } from '../lib/edition';
import { circle, classLabelText, feet, getLocale, itemNotes, spellMeta, t, term, terms, tk } from '../lib/i18n';

// Ficha para imprimir (ou salvar em PDF pelo navegador) no formato clássico de ficha de
// papel: atributos com salvaguardas e perícias na lateral, CA, PV e iniciativa no topo,
// armas e características na primeira página; magias e equipamento na segunda; traços
// e história por extenso na terceira. Layout próprio, sem arte nem marcas oficiais.

interface Options {
  paper: 'a4' | 'letter';
  pencil: boolean; // PV, espaços, usos e testes contra a morte em branco, para marcar a lápis
  spells: boolean;
  details: boolean; // terceira página: traços por extenso, história e anotações
}
const DEFAULTS: Options = { paper: 'a4', pencil: true, spells: true, details: true };
const OPTIONS_KEY = 'dnd55.sheetPrintOptions';
function loadOptions(): Options {
  try {
    return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(OPTIONS_KEY) ?? '') };
  } catch {
    return DEFAULTS;
  }
}

const MARK: Record<ProficiencyLevel, string> = { none: '○', proficient: '●', expertise: '◆' };
const ATTACK_ROWS = 7;
const SIZE: Record<Sheet['size'], string> = {
  Tiny: tk('Minúsculo'),
  Small: tk('Pequeno'),
  Medium: tk('Médio'),
  Large: tk('Grande'),
};

export function CharacterPrintPage() {
  const { id, token } = useParams();
  const [dto, setDto] = useState<CharacterDto | null>(null);
  const [error, setError] = useState('');
  const [o, setOptions] = useState(loadOptions);
  const setO = (patch: Partial<Options>) => setOptions((prev) => ({ ...prev, ...patch }));
  const back = token ? `/s/${token}` : `/personagens/${id}`;

  useEffect(() => {
    api<CharacterDto>('GET', token ? `/shared/${token}` : `/characters/${id}`)
      .then(setDto)
      .catch((e) => setError((e as Error).message));
  }, [id, token]);
  useFollowEdition(dto?.data.edition);

  useEffect(() => {
    try {
      localStorage.setItem(OPTIONS_KEY, JSON.stringify(o));
    } catch {
      // sem armazenamento local: as opções só não ficam salvas
    }
  }, [o]);

  // O título vira o nome sugerido do PDF.
  useEffect(() => {
    if (!dto) return;
    const previous = document.title;
    document.title = `${dto.data.name} - ${t('Ficha de personagem')}`;
    return () => void (document.title = previous);
  }, [dto]);

  if (error) return <p className="error center">{error}</p>;
  if (!dto) return <p className="center muted">{t('Carregando…')}</p>;
  const sheet = dto.data;
  const hasSpells = sheet.spellcasting.spells.some((sp) => sp.name.trim()) || sheet.spellcasting.slots.some((s) => s.max > 0);

  return (
    <>
      {/* Tamanho do papel da janela de impressão (sobrepõe o A4 padrão do app). */}
      <style>{`@page { size: ${o.paper === 'letter' ? 'letter' : 'A4'}; margin: 8mm; }`}</style>
      <div className="page-head no-print">
        <div>
          <span className="eyebrow accent">{t('Ficha')}</span>
          <h1>{t('Imprimir ficha')}</h1>
          <p className="muted">
            {t('Ficha no formato de papel, para levar à mesa. Use "Salvar como PDF" na janela de impressão para gerar o arquivo.')}
          </p>
        </div>
        <div className="row">
          <Link className="button" to={back}>
            {t('Voltar à ficha')}
          </Link>
          <button className="primary" onClick={() => window.print()}>
            {t('Imprimir / salvar PDF')}
          </button>
        </div>
      </div>
      <section className="card row wrap no-print print-options">
        <label className="field">
          <span className="field-label">{t('Papel')}</span>
          <select value={o.paper} onChange={(e) => setO({ paper: e.target.value as Options['paper'] })}>
            <option value="a4">A4</option>
            <option value="letter">{t('Carta')}</option>
          </select>
        </label>
        <label className="inline" title={t('PV atuais, espaços de magia gastos, usos e testes contra a morte ficam vazios')}>
          <input type="checkbox" checked={o.pencil} onChange={(e) => setO({ pencil: e.target.checked })} />
          {t('Recursos em branco, para marcar a lápis')}
        </label>
        {hasSpells && (
          <label className="inline">
            <input type="checkbox" checked={o.spells} onChange={(e) => setO({ spells: e.target.checked })} />
            {t('Página de magias')}
          </label>
        )}
        <label className="inline">
          <input type="checkbox" checked={o.details} onChange={(e) => setO({ details: e.target.checked })} />
          {t('Traços por extenso e história')}
        </label>
      </section>

      <div className="cs-scroll">
        <div className={`cs-print paper-${o.paper}`}>
          {/* Remonta (e mede de novo) ao trocar papel, idioma ou opções. */}
          <FrontPage key={`${o.paper}-${o.pencil}-${o.details}-${getLocale()}`} sheet={sheet} pencil={o.pencil} details={o.details} />
          <SecondPage sheet={sheet} pencil={o.pencil} spells={hasSpells && o.spells} />
          {o.details && <DetailsPage sheet={sheet} skipAppearance={!(hasSpells && o.spells)} />}
        </div>
      </div>
    </>
  );
}

// Campo com rótulo pequeno embaixo, como nas fichas de papel.
function Box({ label, children, className = '' }: { label: string; children?: ReactNode; className?: string }) {
  return (
    <div className={`cs-field ${className}`}>
      <span className="cs-value">{children}</span>
      <span className="cs-label">{label}</span>
    </div>
  );
}

function Section({ title, children, className = '' }: { title: string; children: ReactNode; className?: string }) {
  return (
    <section className={`cs-box ${className}`}>
      <h3 className="cs-title">{title}</h3>
      {children}
    </section>
  );
}

// Bolinhas para marcar a lápis (vazias) ou já marcadas.
function Pips({ n, filled = 0 }: { n: number; filled?: number }) {
  return (
    <span className="cs-pips">
      {Array.from({ length: n }, (_, i) => (
        <span key={i} className={i < filled ? 'on' : ''} />
      ))}
    </span>
  );
}

function PageFoot({ sheet, page }: { sheet: Sheet; page: number }) {
  return (
    <footer className="cs-foot">
      <span>{sheet.name}</span>
      <span>{t('Página {n}', { n: page })}</span>
    </footer>
  );
}

const isSpecies = (source: string) => /^(Espécie|Raça|Species|Race)\b/i.test(source);
const isFeat = (source: string) => /talento|feat|antecedente|background/i.test(source);

// A primeira página tem altura fixa. Se o conteúdo não cabe, `trim` cresce até caber:
// some primeiro com as linhas vazias de ataque, depois com as características do fim da
// lista (classe, talentos, espécie; o texto completo segue na página 3) e por fim com ataques.
function FrontPage({ sheet, pencil, details }: { sheet: Sheet; pencil: boolean; details: boolean }) {
  const ref = useRef<HTMLElement>(null);
  const [trim, setTrim] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (el && el.scrollHeight > el.clientHeight + 1 && trim < 200) setTrim(trim + 1);
  });
  const d = deriveStats(sheet);
  const old = sheet.edition === '2014';
  const dice = Object.entries(hitDice(sheet))
    .map(([die, n]) => `${n}${die}`)
    .join(' + ');
  const skillsOf = (a: (typeof ABILITIES)[number]) =>
    SKILL_KEYS.filter((s) => SKILLS[s].ability === a).sort((x, y) => term(SKILLS[x].name).localeCompare(term(SKILLS[y].name)));
  const named = sheet.features.filter((f) => f.name.trim());
  const species = named.filter((f) => isSpecies(f.source));
  const feats = named.filter((f) => !isSpecies(f.source) && isFeat(f.source));
  const classFeatures = named.filter((f) => !isSpecies(f.source) && !isFeat(f.source));
  const attacks = attackRows(sheet, d);
  const blankBudget = Math.max(0, ATTACK_ROWS - attacks.length);
  const featureCut = Math.min(named.length, Math.max(0, trim - blankBudget));
  const attackCut = Math.max(0, trim - blankBudget - named.length);
  const hidden = new Set([...classFeatures].reverse().concat([...feats].reverse(), [...species].reverse()).slice(0, featureCut).map((f) => f.id));
  const shown = (fs: Sheet['features']) => fs.filter((f) => !hidden.has(f.id));

  return (
    <section className="cs-page cs-fixed" ref={ref}>
      <header className="cs-head">
        <div className="cs-name">
          <span className="cs-value">{sheet.name}</span>
          <span className="cs-label">{t('Nome do personagem')}</span>
        </div>
        <div className="cs-info">
          <Box label={t('Classe e nível')} className="wide">
            {classLabelText(classLabel(sheet))}
          </Box>
          <Box label={t('Antecedente')}>{term(sheet.background)}</Box>
          <Box label={t('Jogador')}>{sheet.playerName}</Box>
          <Box label={old ? t('Raça') : t('Espécie')}>{term(sheet.species)}</Box>
          <Box label={t('Alinhamento')}>{terms(sheet.alignment)}</Box>
          <Box label={t('XP')}>{sheet.xp || ''}</Box>
          <Box label={t('Nível')}>{d.level}</Box>
        </div>
      </header>

      <div className="cs-body">
        <aside className="cs-side">
          <div className="cs-side-top">
            <div className="cs-badge">
              <strong>{formatModifier(d.proficiencyBonus)}</strong>
              <span className="cs-label">{t('Bônus de proficiência')}</span>
            </div>
            <div className="cs-badge">
              <span className={`cs-check ${!pencil && sheet.heroicInspiration ? 'on' : ''}`} />
              <span className="cs-label">{old ? t('Inspiração') : t('Inspiração heroica')}</span>
            </div>
          </div>
          {ABILITIES.map((a) => (
            <div key={a} className="cs-ability">
              <div className="cs-ability-head">
                <span className="cs-ability-name">{t(ABILITY_NAMES[a])}</span>
                <span className="cs-mod">{formatModifier(d.modifiers[a])}</span>
                <span className="cs-score">{d.abilities[a]}</span>
              </div>
              <ul className="cs-skills">
                <li className="cs-save">
                  <span className="cs-mark">{d.saves[a].proficient ? MARK.proficient : MARK.none}</span>
                  <span className="cs-bonus">{formatModifier(d.saves[a].bonus)}</span>
                  <span>{t('Salvaguarda')}</span>
                </li>
                {skillsOf(a).map((s) => (
                  <li key={s}>
                    <span className="cs-mark">{MARK[d.skills[s].level]}</span>
                    <span className="cs-bonus">{formatModifier(d.skills[s].bonus)}</span>
                    <span>{term(SKILLS[s].name)}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
          <div className="cs-passives">
            <Box label={t('Percepção passiva')}>{d.passivePerception}</Box>
            <Box label={t('Intuição passiva')}>{d.passiveInsight}</Box>
            <Box label={t('Investigação passiva')}>{d.passiveInvestigation}</Box>
          </div>
          <p className="cs-legend">
            {MARK.proficient} {t('proficiente')} · {MARK.expertise} {t('especialização')}
          </p>
        </aside>

        <div className="cs-main">
          <div className="cs-combat">
            <div className="cs-shield">
              <strong>{d.armorClass}</strong>
              <span className="cs-label">{t('CA')}</span>
            </div>
            <Box label={t('Iniciativa')} className="cs-stat">
              {formatModifier(d.initiative)}
            </Box>
            <Box label={t('Deslocamento')} className="cs-stat">
              {feet(d.speed)}
            </Box>
            <Box label={t('Tamanho')} className="cs-stat">
              {t(SIZE[sheet.size])}
            </Box>
            <Box label={t('Percepção passiva')} className="cs-stat">
              {d.passivePerception}
            </Box>
          </div>

          <div className="cs-vitals">
            <section className="cs-box cs-hp">
              <h3 className="cs-title">{t('Pontos de vida')}</h3>
              <div className="cs-hp-grid">
                <Box label={t('Atuais')} className="cs-big">
                  {pencil ? '' : sheet.hp.current}
                </Box>
                <Box label={t('Máximo')}>{sheet.hp.max}</Box>
                <Box label={t('Temporários')}>{pencil || !sheet.hp.temp ? '' : sheet.hp.temp}</Box>
              </div>
            </section>
            <section className="cs-box cs-hd">
              <h3 className="cs-title">{t('Dados de vida')}</h3>
              <Box label={t('Total')}>{dice}</Box>
              <Box label={t('Usados')}>{pencil || !sheet.hitDiceUsed ? '' : sheet.hitDiceUsed}</Box>
            </section>
            <section className="cs-box cs-death">
              <h3 className="cs-title">{t('Testes contra a morte')}</h3>
              <div className="cs-death-row">
                <span className="cs-label">{t('Sucessos')}</span>
                <Pips n={3} filled={pencil ? 0 : sheet.deathSaves.successes} />
              </div>
              <div className="cs-death-row">
                <span className="cs-label">{t('Falhas')}</span>
                <Pips n={3} filled={pencil ? 0 : sheet.deathSaves.failures} />
              </div>
              <div className="cs-death-row">
                <span className="cs-label">{t('Exaustão')}</span>
                <Pips n={6} filled={pencil ? 0 : sheet.exhaustion} />
              </div>
            </section>
          </div>

          <AttackTable
            rows={attacks.slice(0, attacks.length - attackCut)}
            blanks={Math.max(0, blankBudget - trim)}
            more={attackCut}
          />

          <div className="cs-features">
            <FeatureList
              title={t('Características de classe')}
              sheet={sheet}
              features={shown(classFeatures)}
              pencil={pencil}
              more={hidden.size ? (details ? t('+ {n} na página 3', { n: hidden.size }) : t('+ {n} que não couberam', { n: hidden.size })) : ''}
            />
            <div className="cs-features-col">
              <FeatureList title={old ? t('Traços de raça') : t('Traços de espécie')} sheet={sheet} features={shown(species)} pencil={pencil} />
              <FeatureList
                title={t('Talentos')}
                sheet={sheet}
                features={shown(feats)}
                pencil={pencil}
                extra={!feats.length && sheet.originFeat ? term(sheet.originFeat) : undefined}
              />
            </div>
          </div>

          <Section title={t('Treinamento e proficiências')} className="cs-profs">
            <div className="cs-armor">
              <span className="cs-label">{t('Treinamento em armaduras')}</span>
              {(
                [
                  ['light', tk('Leve')],
                  ['medium', tk('Média')],
                  ['heavy', tk('Pesada')],
                  ['shields', tk('Escudos')],
                ] as const
              ).map(([k, label]) => (
                <span key={k} className="cs-armor-item">
                  <span className={`cs-check ${sheet.armorTraining[k] ? 'on' : ''}`} />
                  {t(label)}
                </span>
              ))}
            </div>
            <p>
              <strong>{t('Armas')}:</strong> {terms(sheet.weaponProficiencies, 'item') || '—'}
            </p>
            {!old && sheet.weaponMasteries.length > 0 && (
              <p>
                <strong>{t('Maestria')}:</strong> {sheet.weaponMasteries.map((w) => term(w, 'item')).join(', ')}
              </p>
            )}
            <p>
              <strong>{t('Ferramentas')}:</strong> {terms(sheet.toolProficiencies, 'item') || '—'}
            </p>
            <p>
              <strong>{t('Idiomas')}:</strong> {terms(sheet.languages) || '—'}
            </p>
          </Section>
        </div>
      </div>
      <PageFoot sheet={sheet} page={1} />
    </section>
  );
}

interface AttackRow {
  name: string;
  hit: string;
  damage: string;
  notes: string;
}

// Armas e truques de dano ou cura.
function attackRows(sheet: Sheet, d: DerivedStats): AttackRow[] {
  const rows: AttackRow[] = [];
  sheet.attacks.forEach((atk, i) => {
    const derived = d.attacks[i];
    if (!atk.name && !derived.damage) return;
    const notes = [
      derived.versatile && t('Versátil {formula}', { formula: derived.versatile }),
      sheet.edition !== '2014' && atk.mastery && term(atk.mastery),
      atk.notes && itemNotes(atk.notes),
      !derived.equipped && t('guardada'),
    ];
    rows.push({
      name: term(atk.name, 'item'),
      hit: formatModifier(derived.toHit),
      damage: [derived.damage, term(atk.damageType)].filter(Boolean).join(' '),
      notes: notes.filter(Boolean).join(' · '),
    });
  });
  for (const sp of sheet.spellcasting.spells) {
    if (sp.level !== 0 || !sp.name.trim()) continue;
    const c = spellCombat(sp);
    if (!hasSpellCombat(c) || d.spellSaveDc === undefined) continue;
    const effect = spellDamage(sp, c, d.level) || spellHealing(sp, c, 0, d.spellcastingModifier);
    rows.push({
      name: term(sp.name, 'spell'),
      hit: c.attack ? formatModifier(d.spellAttack!) : c.save ? t('CD {dc}', { dc: d.spellSaveDc }) : '',
      damage: [effect, term(c.damageType ?? '')].filter(Boolean).join(' '),
      notes: [t('Truque'), c.save && t('salv. {ability}', { ability: t(ABILITY_NAMES[c.save]) }), spellMeta(sp.range)]
        .filter(Boolean)
        .join(' · '),
    });
  }
  return rows;
}

// Tabela de ataques, com linhas vazias para completar a lápis.
function AttackTable({ rows, blanks, more }: { rows: AttackRow[]; blanks: number; more: number }) {
  return (
    <Section title={t('Armas e truques de dano')} className="cs-attacks">
      <table className="cs-table">
        <thead>
          <tr>
            <th>{t('Nome')}</th>
            <th>{t('Bônus / CD')}</th>
            <th>{t('Dano e tipo')}</th>
            <th>{t('Notas')}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>
              <td className="cs-strong">{r.name}</td>
              <td className="cs-num">{r.hit}</td>
              <td>{r.damage}</td>
              <td className="cs-small">{r.notes}</td>
            </tr>
          ))}
          {Array.from({ length: blanks }, (_, i) => (
            <tr key={`b${i}`} className="cs-blank">
              <td />
              <td />
              <td />
              <td />
            </tr>
          ))}
        </tbody>
      </table>
      {more > 0 && <p className="cs-small">{t('+ {n} que não couberam', { n: more })}</p>}
    </Section>
  );
}

function FeatureList({
  title,
  sheet,
  features,
  pencil,
  extra,
  more,
}: {
  title: string;
  sheet: Sheet;
  features: Sheet['features'];
  pencil: boolean;
  extra?: string;
  more?: string;
}) {
  return (
    <Section title={title} className="cs-feature-box">
      <ul className="cs-feature-list">
        {features.map((f) => {
          const usage = featureUsage(sheet, f);
          const max = usage ? (f.uses?.max ?? usage.uses ?? 0) : 0;
          const used = Math.min(max, f.uses?.used ?? 0);
          return (
            <li key={f.id}>
              <span className="cs-strong">{term(f.name, 'feature')}</span>
              {f.source && <span className="cs-src"> {term(f.source, 'feature')}</span>}
              {max > 0 && (
                <span className="cs-uses">
                  <Pips n={max} filled={pencil ? 0 : used} />
                  {usage?.recharge && <span className="cs-src">{usage.recharge === 'short' ? t('desc. curto') : t('desc. longo')}</span>}
                </span>
              )}
            </li>
          );
        })}
        {extra && (
          <li>
            <span className="cs-strong">{extra}</span>
          </li>
        )}
        {!features.length && !extra && !more && <li className="cs-src">—</li>}
        {more && <li className="cs-src">{more}</li>}
      </ul>
    </Section>
  );
}

function SecondPage({ sheet, pencil, spells }: { sheet: Sheet; pencil: boolean; spells: boolean }) {
  const d = deriveStats(sheet);
  const items = sheet.inventory.filter((it) => it.name.trim());
  const attuned = items.filter((it) => it.attuned);
  const weight = sheet.inventory.reduce((s, it) => s + it.weight * it.quantity, 0);

  const equipment = (
    <>
      <Section title={t('Equipamento')} className="cs-equipment">
        <ul className="cs-items">
          {items.map((it) => (
            <li key={it.id}>
              <span className={`cs-check ${it.equipped ? 'on' : ''}`} title={t('Equipado')} />
              <span className="grow">
                {term(it.name, 'item')}
                {it.quantity !== 1 && <span className="cs-src"> ×{it.quantity}</span>}
              </span>
              {it.weight > 0 && <span className="cs-src">{Math.round(it.weight * it.quantity * 100) / 100} lb</span>}
            </li>
          ))}
          {Array.from({ length: Math.max(3, 18 - items.length) }, (_, i) => (
            <li key={`b${i}`} className="cs-blank-line" />
          ))}
        </ul>
        <p className="cs-small">
          {t('Peso total: {weight} lb · Capacidade de carga: {capacity} lb', { weight, capacity: d.carryingCapacity })}
          {' · '}
          <span className="cs-check on" /> {t('equipado')}
        </p>
      </Section>
      <Section title={t('Sintonização')} className="cs-attune">
        {Array.from({ length: 3 }, (_, i) => (
          <div key={i} className="cs-attune-row">
            <span className="cs-check" />
            <span className="grow">{attuned[i] ? term(attuned[i].name, 'item') : ''}</span>
          </div>
        ))}
      </Section>
      <Section title={t('Moedas')} className="cs-coins">
        <div className="cs-coin-row">
          {(['cp', 'sp', 'ep', 'gp', 'pp'] as const).map((c) => (
            <Box key={c} label={t({ cp: 'PC', sp: 'PP', ep: 'PE', gp: 'PO', pp: 'PL' }[c])}>
              {pencil && !sheet.currency[c] ? '' : sheet.currency[c]}
            </Box>
          ))}
        </div>
      </Section>
    </>
  );

  return (
    <section className={`cs-page cs-page-2 ${spells ? '' : 'no-spells'}`}>
      <header className="cs-head slim">
        <div className="cs-name">
          <span className="cs-value">{sheet.name}</span>
          <span className="cs-label">{classLabelText(classLabel(sheet))}</span>
        </div>
      </header>
      <div className="cs-body-2">
        {spells ? <SpellPages sheet={sheet} d={d} pencil={pencil} /> : null}
        <div className="cs-col">
          {equipment}
          {!spells && (
            <Section title={t('Aparência')} className="cs-text">
              <p>{sheet.appearance}</p>
            </Section>
          )}
        </div>
      </div>
      <PageFoot sheet={sheet} page={2} />
    </section>
  );
}

function SpellPages({ sheet, d, pencil }: { sheet: Sheet; d: DerivedStats; pencil: boolean }) {
  const ability = d.spellSaveDc !== undefined ? spellAbilityName(sheet, d) : '';
  const pact = pactMagic(sheet.classes);
  const spells = sheet.spellcasting.spells
    .filter((sp) => sp.name.trim())
    .sort((a, b) => a.level - b.level || term(a.name, 'spell').localeCompare(term(b.name, 'spell')));
  const flags = (sp: (typeof spells)[number]) =>
    [
      /concentra/i.test(sp.duration ?? '') && 'C',
      /ritual/i.test(sp.castingTime ?? '') && 'R',
      /\bM\b/.test(sp.components ?? '') && 'M',
    ]
      .filter(Boolean)
      .join(' ');

  return (
    <div className="cs-col cs-spells">
      <div className="cs-casting">
        <Box label={t('Atributo de conjuração')}>{ability}</Box>
        <Box label={t('Modificador')}>{d.spellcastingModifier !== undefined ? formatModifier(d.spellcastingModifier) : ''}</Box>
        <Box label={t('CD de magia')}>{d.spellSaveDc ?? ''}</Box>
        <Box label={t('Ataque mágico')}>{d.spellAttack !== undefined ? formatModifier(d.spellAttack) : ''}</Box>
      </div>
      <Section title={t('Espaços de magia')} className="cs-slots">
        <div className="cs-slot-grid">
          {sheet.spellcasting.slots.map((s, i) => (
            <div key={i} className={`cs-slot ${s.max ? '' : 'empty'}`}>
              <span className="cs-label">
                {t('{n}º', { n: i + 1 })}
                {pact?.level === i + 1 && ` ${t('Pacto')}`}
              </span>
              {s.max > 0 ? <Pips n={s.max} filled={pencil ? 0 : s.used} /> : <span className="cs-src">—</span>}
            </div>
          ))}
        </div>
        {!pencil && <p className="cs-small">{t('Bolinha marcada: espaço gasto.')}</p>}
      </Section>
      <Section title={t('Truques e magias')} className="cs-spell-list">
        <table className="cs-table">
          <thead>
            <tr>
              <th title={t('Preparada')}>{t('Prep.')}</th>
              <th>{t('Círculo')}</th>
              <th>{t('Nome')}</th>
              <th>{t('Tempo')}</th>
              <th>{t('Alcance')}</th>
              <th title={t('C: concentração · R: ritual · M: material')}>{t('C/R/M')}</th>
              <th>{t('Notas')}</th>
            </tr>
          </thead>
          <tbody>
            {spells.map((sp) => (
              <tr key={sp.id}>
                <td className="cs-center">
                  <span className={`cs-check ${sp.level === 0 || sp.prepared ? 'on' : ''}`} />
                </td>
                <td className="cs-small">{sp.level === 0 ? t('Truque') : circle(sp.level)}</td>
                <td className="cs-strong">{term(sp.name, 'spell')}</td>
                <td className="cs-small">{spellMeta(sp.castingTime)}</td>
                <td className="cs-small">{spellMeta(sp.range)}</td>
                <td className="cs-small cs-center">{flags(sp)}</td>
                <td className="cs-small">{spellMeta(sp.notes)}</td>
              </tr>
            ))}
            {Array.from({ length: Math.max(4, 22 - spells.length) }, (_, i) => (
              <tr key={`b${i}`} className="cs-blank">
                <td className="cs-center">
                  <span className="cs-check" />
                </td>
                <td />
                <td />
                <td />
                <td />
                <td />
                <td />
              </tr>
            ))}
          </tbody>
        </table>
        <p className="cs-small">{t('C: concentração · R: ritual · M: material')}</p>
      </Section>
    </div>
  );
}

// Atributo de conjuração pelo modificador derivado: o da ficha, se sobrescrito, ou o que
// bate com o modificador (CD = 8 + proficiência + modificador).
function spellAbilityName(sheet: Sheet, d: DerivedStats): string {
  const a = sheet.spellcasting.ability ?? ABILITIES.find((x) => d.modifiers[x] === d.spellcastingModifier);
  return a ? t(ABILITY_NAMES[a]) : '';
}

function DetailsPage({ sheet, skipAppearance }: { sheet: Sheet; skipAppearance: boolean }) {
  const features = sheet.features.filter((f) => f.name.trim() || f.description.trim());
  return (
    <section className="cs-page cs-page-3">
      <header className="cs-head slim">
        <div className="cs-name">
          <span className="cs-value">{sheet.name}</span>
          <span className="cs-label">{t('Traços, história e anotações')}</span>
        </div>
      </header>
      <div className="cs-flow">
        <h3 className="cs-title">{t('Traços e características')}</h3>
        {features.length ? (
          features.map((f) => (
            <div key={f.id} className="cs-feature">
              <p>
                <strong>{term(f.name, 'feature')}.</strong>
                {f.source && <em className="cs-src"> {term(f.source, 'feature')}.</em>} {f.description}
              </p>
            </div>
          ))
        ) : (
          <p className="cs-src">—</p>
        )}
        {(
          [
            [tk('Aparência'), skipAppearance ? '' : sheet.appearance],
            [tk('Antecedente'), sheet.backgroundDescription],
            [tk('História'), sheet.backstory],
            [tk('Anotações'), sheet.notes],
          ] as const
        ).map(([title, text]) =>
          text.trim() ? (
            <div key={title} className="cs-text">
              <h3 className="cs-title">{t(title)}</h3>
              {text
                .split(/\n{2,}/)
                .map((p, i) => <p key={i}>{p}</p>)}
            </div>
          ) : null,
        )}
        {sheet.trinket && (
          <p>
            <strong>{t('Bugiganga')}:</strong> {sheet.trinket}
          </p>
        )}
      </div>
      <PageFoot sheet={sheet} page={3} />
    </section>
  );
}
