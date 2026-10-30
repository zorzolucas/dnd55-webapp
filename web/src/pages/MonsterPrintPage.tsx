import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ABILITIES,
  ABILITY_ABBR,
  EDITIONS,
  MONSTER_SECTIONS,
  SIZE_NAMES,
  SKILLS,
  deriveMonster,
  formatModifier,
  monsterImage,
  statblockTextPt,
  type Monster,
  type MonsterDto,
} from '@dnd55/shared';
import { legendaryIntro, speedText } from '../components/MonsterStatblock';
import { api } from '../lib/api';
import { getLocale, num, t, term, terms } from '../lib/i18n';

// Fichas de referência rápida para imprimir (ou salvar em PDF pelo navegador):
// statblocks compactos, em papel claro, sem botões de rolagem.

interface Options {
  columns: 1 | 2;
  tracker: boolean;
  notes: boolean;
  images: boolean;
}
const DEFAULTS: Options = { columns: 2, tracker: true, notes: false, images: true };
const OPTIONS_KEY = 'dnd55.printOptions';
function loadOptions(): Options {
  try {
    return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(OPTIONS_KEY) ?? '') };
  } catch {
    return DEFAULTS;
  }
}

export function MonsterPrintPage() {
  const [params] = useSearchParams();
  const ids = (params.get('ids') ?? '').split(',').filter(Boolean);
  const [monsters, setMonsters] = useState<MonsterDto[] | null>(null);
  const [error, setError] = useState('');
  const [o, setOptions] = useState(loadOptions);
  const setO = (patch: Partial<Options>) => setOptions((prev) => ({ ...prev, ...patch }));

  useEffect(() => {
    // Monstro excluído ou sem acesso fica de fora; só dá erro se nenhum vier.
    Promise.allSettled(ids.map((id) => api<MonsterDto>('GET', `/monsters/${id}`))).then((results) => {
      const ok = results.flatMap((r) => (r.status === 'fulfilled' ? [r.value] : []));
      const failed = results.find((r) => r.status === 'rejected');
      if (!ok.length && failed) setError((failed.reason as Error).message);
      else setMonsters(ok);
    });
  }, [ids.join()]);

  useEffect(() => {
    try {
      localStorage.setItem(OPTIONS_KEY, JSON.stringify(o));
    } catch {
      // sem armazenamento local: as opções só não ficam salvas
    }
  }, [o]);

  // O título vira o nome sugerido do PDF.
  useEffect(() => {
    if (!monsters?.length) return;
    const previous = document.title;
    const names = monsters.map((m) => term(m.data.name, 'monster'));
    document.title = `${t('Referência rápida')} - ${names.length > 3 ? t('{n} monstros', { n: names.length }) : names.join(', ')}`;
    return () => void (document.title = previous);
  }, [monsters]);

  if (!ids.length)
    return (
      <div className="empty-state">
        {t('Nenhum monstro selecionado.')} <Link to="/monstros">{t('Voltar ao bestiário')}</Link>
      </div>
    );
  if (error) return <p className="error center">{error}</p>;
  if (!monsters) return <p className="center muted">{t('Carregando…')}</p>;

  return (
    <>
      <div className="page-head no-print">
        <div>
          <span className="eyebrow accent">{t('Mestre')}</span>
          <h1>{t('Referência rápida')}</h1>
          <p className="muted">
            {t('Fichas compactas para levar à mesa. Use "Salvar como PDF" na janela de impressão para gerar o arquivo.')}
          </p>
        </div>
        <div className="row">
          <Link className="button" to="/monstros">
            {t('Voltar ao bestiário')}
          </Link>
          <button className="primary" onClick={() => window.print()}>
            {t('Imprimir / salvar PDF')}
          </button>
        </div>
      </div>
      <section className="card row wrap no-print print-options">
        <label className="field">
          <span className="field-label">{t('Colunas por página')}</span>
          <select value={o.columns} onChange={(e) => setO({ columns: Number(e.target.value) as 1 | 2 })}>
            <option value={2}>2</option>
            <option value={1}>1</option>
          </select>
        </label>
        <label className="inline">
          <input type="checkbox" checked={o.tracker} onChange={(e) => setO({ tracker: e.target.checked })} />
          {t('Espaço para anotar PV e condições')}
        </label>
        <label className="inline">
          <input type="checkbox" checked={o.notes} onChange={(e) => setO({ notes: e.target.checked })} />
          {t('Incluir notas do mestre')}
        </label>
        <label className="inline">
          <input type="checkbox" checked={o.images} onChange={(e) => setO({ images: e.target.checked })} />
          {t('Imagens dos monstros')}
        </label>
        <span className="muted small grow">{t('{n} monstros', { n: monsters.length })}</span>
      </section>

      <div className={`print-sheet cols-${o.columns}`}>
        {monsters.map((m) => (
          <QuickCard key={m.id} monster={m.data} tracker={o.tracker} notes={o.notes} images={o.images} />
        ))}
      </div>
    </>
  );
}

function QuickCard({
  monster: m,
  tracker,
  notes,
  images,
}: {
  monster: Monster;
  tracker: boolean;
  notes: boolean;
  images: boolean;
}) {
  const [imageFailed, setImageFailed] = useState(false);
  const image = images && !imageFailed ? monsterImage(m) : '';
  const d = deriveMonster(m);
  const edition = m.edition ?? '55';
  const size = m.size.map((x) => t(SIZE_NAMES[x])).join(` ${t('ou')} `);
  const subtitle = [`${size} ${terms(m.type)}`.trim(), terms(m.alignment)].filter(Boolean).join(', ');
  const text = (s: string) => (getLocale() === 'pt' ? statblockTextPt(s) : s);
  const source = [
    t(EDITIONS[edition].name),
    m.origin.kind === '5etools' && m.origin.source
      ? m.origin.source + (m.origin.page !== undefined ? t(', p. {page}', { page: m.origin.page }) : '')
      : '',
  ]
    .filter(Boolean)
    .join(' · ');

  const props: [string, string][] = [];
  if (d.skills.length)
    props.push([
      t('Perícias'),
      d.skills.map((s) => `${term(SKILLS[s.skill].name)} ${formatModifier(s.bonus)}`).join(', '),
    ]);
  if (m.vulnerabilities) props.push([t('Vulnerabilidades'), terms(m.vulnerabilities)]);
  if (m.resistances) props.push([t('Resistências'), terms(m.resistances)]);
  if (m.immunities) props.push([t('Imunidades'), terms(m.immunities)]);
  if (m.gear) props.push([t('Equipamento'), terms(m.gear, 'item')]);
  props.push([
    t('Sentidos'),
    [terms(m.senses), t('Percepção passiva {n}', { n: d.passivePerception })].filter(Boolean).join(', '),
  ]);
  props.push([t('Idiomas'), terms(m.languages) || '—']);

  return (
    <article className="quick-card">
      <header className="qc-head">
        {image && <img className="qc-token" src={image} alt="" onError={() => setImageFailed(true)} />}
        <div className="grow">
          <h2>{term(m.name, 'monster')}</h2>
          <p className="qc-sub">{subtitle}</p>
        </div>
        <div className="qc-cr">
          <strong>
            {t('ND')} {m.cr}
          </strong>
          <span>
            {num(d.xp)} XP · {t('BP')} {formatModifier(d.proficiencyBonus)}
          </span>
        </div>
      </header>

      <div className="qc-stats">
        <div>
          <span className="qc-l">{t('CA')}</span>
          <strong>{m.ac}</strong>
          {m.acNote && <span className="qc-n">{terms(m.acNote)}</span>}
        </div>
        <div>
          <span className="qc-l">{t('PV')}</span>
          <strong>{m.hp.average}</strong>
          {m.hp.formula && <span className="qc-n">{m.hp.formula}</span>}
        </div>
        <div>
          <span className="qc-l">{t('Iniciativa')}</span>
          <strong>{formatModifier(d.initiative)}</strong>
          {/* O statblock 2024 mostra a iniciativa fixa entre parênteses. */}
          {edition === '55' && <span className="qc-n">({d.initiativeScore})</span>}
        </div>
        <div className="qc-speed">
          <span className="qc-l">{t('Deslocamento')}</span>
          <span>{speedText(m)}</span>
        </div>
      </div>

      <table className="qc-abilities">
        <thead>
          <tr>
            <th />
            {ABILITIES.map((a) => (
              <th key={a}>{t(ABILITY_ABBR[a])}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          <tr>
            <th>{t('Valor')}</th>
            {ABILITIES.map((a) => (
              <td key={a}>{m.abilities[a]}</td>
            ))}
          </tr>
          <tr>
            <th>{t('Mod')}</th>
            {ABILITIES.map((a) => (
              <td key={a}>{formatModifier(d.modifiers[a])}</td>
            ))}
          </tr>
          <tr>
            <th>{t('Salv')}</th>
            {ABILITIES.map((a) => (
              <td key={a} className={d.saves[a].proficient ? 'prof' : ''}>
                {formatModifier(d.saves[a].bonus)}
              </td>
            ))}
          </tr>
        </tbody>
      </table>

      <dl className="qc-props">
        {props.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt> <dd>{value}</dd>
          </div>
        ))}
      </dl>

      {MONSTER_SECTIONS.map(([key, title]) =>
        m[key].length ? (
          <section key={key} className="qc-section">
            <h3>{t(title)}</h3>
            {key === 'legendaryActions' && (
              <p className="qc-intro">
                {legendaryIntro(m.legendaryIntro) ||
                  t('Usos de ações lendárias: {legendaryUses}.', { legendaryUses: m.legendaryUses })}
              </p>
            )}
            {m[key].map((e) => (
              <p key={e.id}>
                {e.name && <strong>{term(e.name, 'feature')}. </strong>}
                {text(e.text)}
              </p>
            ))}
          </section>
        ) : null,
      )}

      {notes && m.notes && (
        <section className="qc-section">
          <h3>{t('Notas do mestre')}</h3>
          <p>{m.notes}</p>
        </section>
      )}

      {tracker && (
        <div className="qc-tracker">
          <span>{t('PV')}</span>
          <span className="qc-line" />
          <span>{t('Condições')}</span>
          <span className="qc-line" />
        </div>
      )}

      <footer className="qc-foot">{source}</footer>
    </article>
  );
}
