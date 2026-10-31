import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  CR_VALUES,
  MONSTER_TYPE_NAMES,
  SIZES,
  SIZE_NAMES,
  crToNumber,
  newMonster,
  EDITIONS,
  type CampaignDto,
  type MonsterDto,
  type MonsterSummary,
  type Size,
} from '@dnd55/shared';
import { Avatar } from '../components/ui';
import { api } from '../lib/api';
import { useEdition } from '../lib/edition';
import { getLocale, t, term, terms, tk } from '../lib/i18n';
import { downloadTokensZip } from '../lib/tokens';

// Com `selected`, os cartões viram caixas de seleção (lista para imprimir).
export function MonsterList({
  items,
  campaigns = [],
  selected,
  onToggle,
}: {
  items: MonsterSummary[];
  campaigns?: CampaignDto[];
  selected?: string[];
  onToggle?: (id: string) => void;
}) {
  if (!items.length) return <div className="empty-state">{t('Nenhum monstro ainda.')}</div>;
  const campaignName = (id: string | null) => campaigns.find((c) => c.id === id)?.name;
  return (
    <ul className="char-grid">
      {items.map((m) => {
        const content = (
          <>
            <Avatar name={term(m.name, 'monster')} image={m.image} />
            <span className="grow">
              <strong>{term(m.name, 'monster')}</strong>
              <span className="muted small">
                {t('{size} {type} · ND {cr}', { size: terms(m.size), type: terms(m.type), cr: m.cr })}
              </span>
              <span className="tags">
                {campaignName(m.campaignId) && <span className="tag gold">{campaignName(m.campaignId)}</span>}
                {m.origin === 'import' && (
                  <span className="tag">
                    {t('5etools')}
                    {m.source && ` · ${m.source}`}
                  </span>
                )}
                {m.access === 'edit' && <span className="tag">{m.ownerName}</span>}
              </span>
            </span>
          </>
        );
        return (
          <li key={m.id}>
            {selected ? (
              <label className={`char-card selectable ${selected.includes(m.id) ? 'on' : ''}`}>
                <input type="checkbox" checked={selected.includes(m.id)} onChange={() => onToggle?.(m.id)} />
                {content}
              </label>
            ) : (
              <Link to={`/monstros/${m.id}`} className="char-card">
                {content}
              </Link>
            )}
          </li>
        );
      })}
    </ul>
  );
}

const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

const SORTS = {
  name: (a: MonsterSummary, b: MonsterSummary) =>
    term(a.name, 'monster').localeCompare(term(b.name, 'monster'), 'pt-BR'),
  cr: (a: MonsterSummary, b: MonsterSummary) => crToNumber(a.cr) - crToNumber(b.cr) || SORTS.name(a, b),
};

type Origin = '' | 'custom' | '55' | 'pre55';
const ORIGINS: [Origin, string][] = [
  ['', tk('Todos')],
  ['custom', tk('Criados no app')],
  ['55', tk('5.5 (importados)')],
  ['pre55', tk('Pré-5.5 (importados)')],
];

interface Filters {
  query: string;
  campaign: string;
  sort: keyof typeof SORTS;
  origin: Origin;
  crMin: string;
  crMax: string;
  types: string[];
  sizes: Size[];
  source: string;
  legendary: boolean;
  spellcaster: boolean;
}

const INITIAL: Filters = {
  query: '',
  campaign: '',
  sort: 'name',
  origin: '',
  crMin: '0',
  crMax: '30',
  types: [],
  sizes: [],
  source: '',
  legendary: false,
  spellcaster: false,
};

// Filtros ficam salvos no navegador (menos a busca).
const FILTERS_KEY = 'dnd55.bestiaryFilters';
function loadFilters(): Filters {
  try {
    return { ...INITIAL, ...JSON.parse(localStorage.getItem(FILTERS_KEY) ?? ''), query: '' };
  } catch {
    return INITIAL;
  }
}

// Monstros escolhidos para a sessão (fichas de impressão), por edição. Ficam salvos no navegador.
const PRINT_KEY = 'dnd55.printSelection';
function loadSelection(): Record<string, string[]> {
  try {
    return JSON.parse(localStorage.getItem(PRINT_KEY) ?? '') ?? {};
  } catch {
    return {};
  }
}

const toggled = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

export function MonstersPage() {
  const navigate = useNavigate();
  const { edition } = useEdition();
  const [all, setMonsters] = useState<MonsterSummary[] | null>(null);
  const [allCampaigns, setCampaigns] = useState<CampaignDto[]>([]);
  // O bestiário mostra só os monstros e campanhas da edição em uso.
  const monsters = useMemo(() => all && all.filter((m) => m.edition === edition), [all, edition]);
  const campaigns = useMemo(() => allCampaigns.filter((c) => c.edition === edition), [allCampaigns, edition]);
  const [f, setFilters] = useState(loadFilters);
  const setF = (patch: Partial<Filters>) => setFilters((prev) => ({ ...prev, ...patch }));
  // Campanha salva no filtro pode ser da outra edição: aí vale "todas".
  const campaign = f.campaign === 'none' || campaigns.some((c) => c.id === f.campaign) ? f.campaign : '';
  const [showFilters, setShowFilters] = useState(false);
  const [selecting, setSelecting] = useState(false);
  const [selection, setSelection] = useState(loadSelection);
  // Só os que ainda existem no bestiário desta edição.
  const picked = (selection[edition] ?? []).filter((id) => !monsters || monsters.some((m) => m.id === id));
  const setPicked = (ids: string[]) => setSelection((prev) => ({ ...prev, [edition]: ids }));

  useEffect(() => {
    api<MonsterSummary[]>('GET', '/monsters').then(setMonsters);
    api<CampaignDto[]>('GET', '/campaigns').then(setCampaigns);
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(FILTERS_KEY, JSON.stringify(f));
    } catch {
      // sem armazenamento local: os filtros só não ficam salvos
    }
  }, [f]);

  useEffect(() => {
    try {
      localStorage.setItem(PRINT_KEY, JSON.stringify(selection));
    } catch {
      // sem armazenamento local: a seleção só não fica salva
    }
  }, [selection]);

  const shown = useMemo(() => {
    const q = norm(f.query.trim());
    const lo = crToNumber(f.crMin);
    const hi = crToNumber(f.crMax);
    return (monsters ?? [])
      .filter(
        (m) =>
          (!q ||
            norm(`${m.name} ${term(m.name, 'monster')}`).includes(q) ||
            norm(`${m.type} ${terms(m.type)}`).includes(q)) &&
          (!campaign || (campaign === 'none' ? !m.campaignId : m.campaignId === campaign)) &&
          (!f.origin || m.sourceEdition === f.origin) &&
          crToNumber(m.cr) >= lo &&
          crToNumber(m.cr) <= hi &&
          (!f.types.length || f.types.includes(m.typeKey)) &&
          (!f.sizes.length || m.sizes.some((s) => f.sizes.includes(s))) &&
          (!f.source || m.source === f.source) &&
          (!f.legendary || m.legendary) &&
          (!f.spellcaster || m.spellcaster),
      )
      .sort(SORTS[f.sort]);
  }, [monsters, f, campaign, getLocale()]);

  // Só oferece tipos, tamanhos e livros que existem no bestiário.
  const present = useMemo(() => {
    const list = monsters ?? [];
    return {
      types: Object.keys(MONSTER_TYPE_NAMES).filter((k) => list.some((m) => m.typeKey === k)),
      sizes: SIZES.filter((s) => list.some((m) => m.sizes.includes(s))),
      sources: [...new Set(list.map((m) => m.source).filter(Boolean))].sort(),
    };
  }, [monsters]);

  // Quantos filtros do painel estão ativos (busca, campanha e ordem ficam à vista).
  const active =
    (f.origin ? 1 : 0) +
    (f.crMin !== '0' || f.crMax !== '30' ? 1 : 0) +
    (f.types.length ? 1 : 0) +
    (f.sizes.length ? 1 : 0) +
    (f.source ? 1 : 0) +
    (f.legendary ? 1 : 0) +
    (f.spellcaster ? 1 : 0);

  async function create() {
    const m = await api<MonsterDto>('POST', '/monsters', {
      data: newMonster(t('Novo monstro'), edition),
      campaignId: campaign && campaign !== 'none' ? campaign : null,
    });
    navigate(`/monstros/${m.id}?editar`);
  }

  const gmCampaigns = campaigns.filter((c) => c.role === 'gm');

  // Tokens: os da lista da sessão quando ela está aberta e tem monstros; senão os mostrados.
  const [tokens, setTokens] = useState<{ done: number; total: number } | { saved: number; failed: string[] } | null>(null);
  const tokenSource = selecting && picked.length ? (monsters ?? []).filter((m) => picked.includes(m.id)) : shown;
  const withToken = tokenSource.filter((m) => m.image);
  async function downloadTokens() {
    if (withToken.length > 150 && !confirm(t('Baixar {n} tokens? Pode levar alguns minutos.', { n: withToken.length }))) return;
    const result = await downloadTokensZip(
      withToken.map((m) => ({ name: term(m.name, 'monster'), image: m.image })),
      t('tokens-bestiario'),
      (done, total) => setTokens({ done, total }),
    );
    setTokens(result);
  }
  const busy = tokens !== null && 'done' in tokens;

  return (
    <>
      <div className="page-head">
        <div>
          <span className="eyebrow accent">{t('Mestre')}</span>
          <h1>{t('Bestiário {short}', { short: t(EDITIONS[edition].short) })}</h1>
          <p className="muted">{t('Seus monstros e os das campanhas em que você é mestre. Jogadores não veem.')}</p>
        </div>
        <div className="row">
          <button className={selecting ? 'primary' : ''} onClick={() => setSelecting(!selecting)}>
            {t('Fichas para impressão')}
            {picked.length ? ` (${picked.length})` : ''}
          </button>
          <button
            onClick={downloadTokens}
            disabled={busy || !withToken.length}
            title={
              selecting && picked.length
                ? t('Baixa num .zip os tokens dos monstros da lista da sessão')
                : t('Baixa num .zip os tokens dos monstros mostrados (respeita a busca e os filtros)')
            }
          >
            {busy ? t('Baixando {progress}…', { progress: `${tokens.done}/${tokens.total}` }) : t('Baixar tokens ({n})', { n: withToken.length })}
          </button>
          <Link className="button" to="/encontros/gerar">
            {t('Gerar encontro')}
          </Link>
          <Link className="button" to="/monstros/importar">
            {t('Importar JSON')}
          </Link>
          <Link className="button" to="/monstros/catalogo">
            {t('Catálogo 5etools')}
          </Link>
          <button className="primary" onClick={create}>
            {t('+ Novo monstro')}
          </button>
        </div>
      </div>
      {tokens && 'saved' in tokens && (
        <p className={`warn-line ${tokens.failed.length ? '' : 'soft'}`}>
          {t('{n} tokens baixados.', { n: tokens.saved })}
          {tokens.failed.length > 0 &&
            ` ${t('Sem imagem disponível: {names}.', { names: tokens.failed.join(', ') })}`}{' '}
          <button className="link" onClick={() => setTokens(null)}>
            {t('Fechar')}
          </button>
        </p>
      )}
      {selecting && (
        <section className="card print-pick">
          <div className="row wrap">
            <p className="grow">
              <strong>{t('Lista da sessão')}</strong>
              <span className="muted small">
                {' · '}
                {t('Marque os monstros e gere um PDF com a ficha de referência rápida de todos eles.')}
              </span>
            </p>
            <button onClick={() => setPicked([...new Set([...picked, ...shown.map((m) => m.id)])])}>
              {t('Marcar os mostrados')}
            </button>
            <button onClick={() => setPicked([])} disabled={!picked.length}>
              {t('Limpar seleção')}
            </button>
            {picked.length ? (
              <Link className="button primary" to={`/monstros/imprimir?ids=${picked.join(',')}`}>
                {t('Gerar PDF ({n})', { n: picked.length })}
              </Link>
            ) : (
              <button className="primary" disabled>
                {t('Gerar PDF ({n})', { n: 0 })}
              </button>
            )}
          </div>
          {picked.length > 0 && monsters && (
            <div className="chips">
              {picked.map((id) => {
                const m = monsters.find((x) => x.id === id)!;
                return (
                  <button key={id} className="chip on" title={t('Tirar da lista')} onClick={() => setPicked(toggled(picked, id))}>
                    {term(m.name, 'monster')} ×
                  </button>
                );
              })}
            </div>
          )}
        </section>
      )}
      <section className="card">
        <div className="row wrap filters">
          <input
            className="grow"
            placeholder={t('Buscar por nome ou tipo')}
            value={f.query}
            onChange={(e) => setF({ query: e.target.value })}
          />
          <select value={campaign} onChange={(e) => setF({ campaign: e.target.value })}>
            <option value="">{t('Todas as campanhas')}</option>
            <option value="none">{t('Sem campanha')}</option>
            {gmCampaigns.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <select value={f.sort} onChange={(e) => setF({ sort: e.target.value as keyof typeof SORTS })}>
            <option value="name">{t('Nome')}</option>
            <option value="cr">{t('Nível de desafio')}</option>
          </select>
          <button className={showFilters || active ? 'primary' : ''} onClick={() => setShowFilters(!showFilters)}>
            {t('Filtros')}
            {active ? ` (${active})` : ''}
          </button>
        </div>

        {showFilters && (
          <div className="bestiary-filters">
            <div>
              <span className="field-label">{t('Origem')}</span>
              <div className="chips">
                {ORIGINS.map(([o, label]) => (
                  <button key={o} className={`chip ${f.origin === o ? 'on' : ''}`} onClick={() => setF({ origin: o })}>
                    {t(label)}
                  </button>
                ))}
              </div>
            </div>
            <div className="row">
              <label className="field">
                <span className="field-label">{t('ND mínimo')}</span>
                <select value={f.crMin} onChange={(e) => setF({ crMin: e.target.value })}>
                  {CR_VALUES.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </label>
              <label className="field">
                <span className="field-label">{t('ND máximo')}</span>
                <select value={f.crMax} onChange={(e) => setF({ crMax: e.target.value })}>
                  {CR_VALUES.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </label>
              {present.sources.length > 0 && (
                <label className="field">
                  <span className="field-label">{t('Livro')}</span>
                  <select value={f.source} onChange={(e) => setF({ source: e.target.value })}>
                    <option value="">{t('Todos')}</option>
                    {present.sources.map((s) => (
                      <option key={s}>{s}</option>
                    ))}
                  </select>
                </label>
              )}
            </div>
            {present.types.length > 0 && (
              <div>
                <span className="field-label">{t('Tipo')}</span>
                <div className="chips">
                  {present.types.map((k) => (
                    <button
                      key={k}
                      className={`chip ${f.types.includes(k) ? 'on' : ''}`}
                      onClick={() => setF({ types: toggled(f.types, k) })}
                    >
                      {t(MONSTER_TYPE_NAMES[k][0])}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {present.sizes.length > 0 && (
              <div>
                <span className="field-label">{t('Tamanho')}</span>
                <div className="chips">
                  {present.sizes.map((s) => (
                    <button
                      key={s}
                      className={`chip ${f.sizes.includes(s) ? 'on' : ''}`}
                      onClick={() => setF({ sizes: toggled(f.sizes, s) })}
                    >
                      {t(SIZE_NAMES[s])}
                    </button>
                  ))}
                </div>
              </div>
            )}
            <div className="row wrap">
              <label className="inline">
                <input type="checkbox" checked={f.legendary} onChange={(e) => setF({ legendary: e.target.checked })} />
                {t('Só lendários')}
              </label>
              <label className="inline">
                <input
                  type="checkbox"
                  checked={f.spellcaster}
                  onChange={(e) => setF({ spellcaster: e.target.checked })}
                />
                {t('Só conjuradores')}
              </label>
              <button
                className="link"
                onClick={() => setFilters({ ...INITIAL, query: f.query, campaign: f.campaign, sort: f.sort })}
              >
                {t('limpar filtros')}
              </button>
            </div>
          </div>
        )}

        {monsters === null ? (
          <p className="muted">{t('Carregando…')}</p>
        ) : monsters.length && !shown.length ? (
          <div className="empty-state">{t('Nenhum monstro com esses filtros.')}</div>
        ) : (
          <MonsterList
            items={shown}
            campaigns={campaigns}
            selected={selecting ? picked : undefined}
            onToggle={(id) => setPicked(toggled(picked, id))}
          />
        )}
        {monsters && monsters.length > 0 && (
          <p className="muted small">
            {t('{shown} de {total} monstros', { shown: shown.length, total: monsters.length })}
          </p>
        )}
      </section>
    </>
  );
}
