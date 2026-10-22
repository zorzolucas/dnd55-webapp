import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  CR_VALUES,
  DEFAULT_EDITION_FILTER,
  EDITIONS,
  EDITION_FILTERS,
  ENVIRONMENT_NAMES,
  MONSTER_EDITIONS,
  MONSTER_TYPE_NAMES,
  SIZES,
  SIZE_NAMES,
  catalogSizeLabel,
  catalogTypeLabel,
  crToNumber,
  editionVisible,
  groupCatalogMonsters,
  import5etools,
  monsterKey,
  type CampaignDto,
  type CatalogMonster,
  type EditionFilter,
  type Monster,
  type MonsterCatalogIndex,
  type MonsterGrouping,
  type MonsterSummary,
  type Size,
} from '@dnd55/shared';
import { MonsterStatblock } from '../components/MonsterStatblock';
import { api } from '../lib/api';
import { useEdition } from '../lib/edition';
import { addCatalogMonsters, fetchCatalogEntries, loadMonsterCatalog } from '../lib/monsterCatalog';

// Catálogo completo do 5etools: todos os monstros disponíveis sem importar nada.
// Só vão para o banco os que o mestre adiciona ao bestiário (ou usa no combate).

const GROUPINGS: [MonsterGrouping, string][] = [
  ['type', 'Tipo'],
  ['cr', 'Faixa de ND'],
  ['source', 'Livro'],
  ['none', 'Sem seções'],
];
const SECTION_PAGE = 40;
// No celular os filtros começam fechados.
const WIDE = typeof window === 'undefined' || window.innerWidth > 760;
const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '');

interface Filters {
  query: string;
  edition: EditionFilter;
  crMin: string;
  crMax: string;
  types: string[];
  sizes: Size[];
  source: string;
  environment: string;
  legendary: boolean;
  spellcaster: boolean;
  hideSummons: boolean;
}

const INITIAL: Filters = {
  query: '',
  edition: '55compat',
  crMin: '0',
  crMax: '30',
  types: [],
  sizes: [],
  source: '',
  environment: '',
  legendary: false,
  spellcaster: false,
  hideSummons: true,
};

const FILTERS_KEY = 'dnd55.monsterCatalog';
function loadFilters(): { filters: Filters; grouping: MonsterGrouping } {
  try {
    const saved = JSON.parse(localStorage.getItem(FILTERS_KEY) ?? '');
    return { filters: { ...INITIAL, ...saved.filters, query: '' }, grouping: saved.grouping ?? 'type' };
  } catch {
    return { filters: INITIAL, grouping: 'type' };
  }
}

export function MonsterCatalogPage() {
  const navigate = useNavigate();
  const { edition } = useEdition();
  const [index, setIndex] = useState<MonsterCatalogIndex | null>(null);
  const [error, setError] = useState('');
  const [{ filters: saved, grouping }, setState] = useState(loadFilters);
  // O filtro de edição salvo pode ser da outra edição: aí vale o padrão desta.
  const editionFilters = EDITION_FILTERS[edition];
  const f = editionFilters.some(([k]) => k === saved.edition) ? saved : { ...saved, edition: DEFAULT_EDITION_FILTER[edition] };
  const adjustable = edition === '55';
  const setF = (patch: Partial<Filters>) => setState((s) => ({ ...s, filters: { ...s.filters, ...patch } }));
  const [open, setOpen] = useState<Record<string, number>>({}); // seção → quantos itens mostrar
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [preview, setPreview] = useState<CatalogMonster | null>(null);
  const [previewData, setPreviewData] = useState<Monster | null>(null);
  const [bestiary, setBestiary] = useState<MonsterSummary[]>([]);
  const [campaigns, setCampaigns] = useState<CampaignDto[]>([]);
  const [campaignId, setCampaignId] = useState('');
  const [adjust, setAdjust] = useState(true);
  const [busy, setBusy] = useState('');
  const [done, setDone] = useState('');
  const previewRef = useRef<HTMLElement>(null);

  useEffect(() => {
    loadMonsterCatalog().then(setIndex).catch((e) => setError(e.message));
    api<MonsterSummary[]>('GET', '/monsters').then(setBestiary);
    api<CampaignDto[]>('GET', '/campaigns').then((cs) => setCampaigns(cs.filter((c) => c.role === 'gm' && c.edition === edition)));
  }, [edition]);

  useEffect(() => {
    try {
      localStorage.setItem(FILTERS_KEY, JSON.stringify({ filters: saved, grouping }));
    } catch {
      // sem armazenamento local: os filtros só não ficam salvos
    }
  }, [saved, grouping]);

  // Ficha da prévia: busca o JSON e converte como seria adicionado.
  useEffect(() => {
    if (!preview || !index) return;
    let alive = true;
    setPreviewData(null);
    fetchCatalogEntries([monsterKey(preview)])
      .then((raw) => {
        const r = import5etools(raw, { edition, adjustPre55: adjust, published: index.published });
        if (alive) setPreviewData(r.monsters[0] ?? null);
      })
      .catch((e) => alive && setError(e.message));
    return () => {
      alive = false;
    };
  }, [preview, adjust, index, edition]);

  const inBestiary = useMemo(() => new Set(bestiary.filter((m) => m.origin === 'import' && m.edition === edition).map((m) => `${m.name}|${m.source}`)), [bestiary, edition]);

  const shown = useMemo(() => {
    if (!index) return [];
    const q = norm(f.query.trim());
    const lo = crToNumber(f.crMin);
    const hi = crToNumber(f.crMax);
    return index.monsters.filter(
      (m) =>
        editionVisible(m, f.edition) &&
        (!q || norm(m.name).includes(q) || norm(m.tags).includes(q)) &&
        (m.crNum < 0 ? lo === 0 : m.crNum >= lo && m.crNum <= hi) &&
        (!f.types.length || f.types.includes(m.type)) &&
        (!f.sizes.length || m.sizes.some((s) => f.sizes.includes(s))) &&
        (!f.source || m.source === f.source) &&
        (!f.environment || m.environments.includes(f.environment)) &&
        (!f.legendary || m.legendary) &&
        (!f.spellcaster || m.spellcaster) &&
        (!f.hideSummons || !m.summon),
    );
  }, [index, f]);

  const groups = useMemo(() => groupCatalogMonsters(shown, grouping, index?.books), [shown, grouping, index]);
  const sources = useMemo(
    () => [...new Set((index?.monsters ?? []).filter((m) => editionVisible(m, f.edition)).map((m) => m.source))].sort(),
    [index, f.edition],
  );

  // Em telas estreitas a prévia fica abaixo da lista: rola até ela.
  function show(m: CatalogMonster) {
    setPreview(m);
    if (window.matchMedia('(max-width: 1200px)').matches) {
      setTimeout(() => previewRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 0);
    }
  }

  function toggle(keys: string[], on: boolean) {
    const next = new Set(selected);
    for (const k of keys) {
      if (on) next.add(k);
      else next.delete(k);
    }
    setSelected(next);
  }

  async function add(items: CatalogMonster[]) {
    setError('');
    setDone('');
    setBusy(`Adicionando ${items.length} ${items.length === 1 ? 'monstro' : 'monstros'}…`);
    try {
      const ids = await addCatalogMonsters(items, { edition, campaignId: campaignId || null, adjustPre55: adjust });
      setBestiary(await api<MonsterSummary[]>('GET', '/monsters'));
      if (ids.length === 1) return navigate(`/monstros/${ids[0]}`);
      setSelected(new Set());
      setDone(`${ids.length} monstros adicionados ao bestiário.`);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy('');
    }
  }

  if (error && !index) return <p className="error center">{error}</p>;
  if (!index) return <p className="center muted">Carregando o catálogo do 5etools…</p>;
  if (!index.available) {
    return (
      <div className="empty-state center">
        O catálogo do 5etools não está configurado neste servidor. Você ainda pode{' '}
        <Link to="/monstros/importar">importar colando o JSON</Link>.
      </div>
    );
  }

  const byKey = new Map(index.monsters.map((m) => [monsterKey(m), m]));
  const selectedItems = [...selected].map((k) => byKey.get(k)!).filter(Boolean);

  return (
    <>
      <div className="page-head">
        <div>
          <span className="eyebrow accent">Bestiário</span>
          <h1>Catálogo de monstros</h1>
          <p className="muted small">Adicionados ao bestiário {EDITIONS[edition].name}.</p>
          <p className="muted">
            Todos os {index.monsters.length.toLocaleString('pt-BR')} monstros do 5etools. Abra qualquer um para ver a ficha;
            adicione ao bestiário para editar ou usar no combate.
          </p>
        </div>
        <Link className="button" to="/monstros">
          Voltar ao bestiário
        </Link>
      </div>

      <div className="pills content-mode">
        {editionFilters.map(([key, label, hint]) => (
          <button key={key} title={hint} className={`pill ${f.edition === key ? 'on' : ''}`} onClick={() => setF({ edition: key, source: '' })}>
            {label}
          </button>
        ))}
      </div>

      <div className="mcat-layout">
        <aside className="card mcat-filters">
          <details open={WIDE}>
            <summary>
              <span className="field-label">Filtros</span>
              <button
                className="link"
                onClick={(e) => {
                  e.preventDefault();
                  setState((s) => ({ ...s, filters: { ...INITIAL, edition: s.filters.edition } }));
                }}
              >
                limpar
              </button>
            </summary>
            <label className="field">
              <span className="field-label">Busca</span>
              <input placeholder="Nome ou subtipo (ex.: goblinoid)" value={f.query} onChange={(e) => setF({ query: e.target.value })} />
            </label>
            <div className="row">
              <label className="field grow">
                <span className="field-label">ND mínimo</span>
                <select value={f.crMin} onChange={(e) => setF({ crMin: e.target.value })}>
                  {CR_VALUES.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </label>
              <label className="field grow">
                <span className="field-label">ND máximo</span>
                <select value={f.crMax} onChange={(e) => setF({ crMax: e.target.value })}>
                  {CR_VALUES.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </label>
            </div>
            <span className="field-label">Tipo</span>
            <div className="chips">
              {Object.entries(MONSTER_TYPE_NAMES).map(([key, [name]]) => (
                <button
                  key={key}
                  className={`chip ${f.types.includes(key) ? 'on' : ''}`}
                  onClick={() => setF({ types: f.types.includes(key) ? f.types.filter((t) => t !== key) : [...f.types, key] })}
                >
                  {name}
                </button>
              ))}
            </div>
            <span className="field-label">Tamanho</span>
            <div className="chips">
              {SIZES.map((s) => (
                <button
                  key={s}
                  className={`chip ${f.sizes.includes(s) ? 'on' : ''}`}
                  onClick={() => setF({ sizes: f.sizes.includes(s) ? f.sizes.filter((x) => x !== s) : [...f.sizes, s] })}
                >
                  {SIZE_NAMES[s]}
                </button>
              ))}
            </div>
            <label className="field">
              <span className="field-label">Ambiente</span>
              <select value={f.environment} onChange={(e) => setF({ environment: e.target.value })}>
                <option value="">Qualquer</option>
                {Object.entries(ENVIRONMENT_NAMES)
                  .filter(([k]) => k !== 'any')
                  .map(([k, name]) => (
                    <option key={k} value={k}>
                      {name}
                    </option>
                  ))}
              </select>
            </label>
            <label className="field">
              <span className="field-label">Livro</span>
              <select value={f.source} onChange={(e) => setF({ source: e.target.value })}>
                <option value="">Todos</option>
                {sources.map((s) => (
                  <option key={s} value={s}>
                    {index.books[s] ? `${index.books[s]} (${s})` : s}
                  </option>
                ))}
              </select>
            </label>
            <label className="inline">
              <input type="checkbox" checked={f.legendary} onChange={(e) => setF({ legendary: e.target.checked })} />
              Só lendários
            </label>
            <label className="inline">
              <input type="checkbox" checked={f.spellcaster} onChange={(e) => setF({ spellcaster: e.target.checked })} />
              Só conjuradores
            </label>
            <label className="inline">
              <input type="checkbox" checked={f.hideSummons} onChange={(e) => setF({ hideSummons: e.target.checked })} />
              Ocultar invocações de magias
            </label>
          </details>
        </aside>

        <section className="mcat-results">
          <div className="row wrap between mcat-toolbar">
            <span className="muted small">
              {shown.length.toLocaleString('pt-BR')} monstros · seções por{' '}
              <select value={grouping} onChange={(e) => setState((s) => ({ ...s, grouping: e.target.value as MonsterGrouping }))}>
                {GROUPINGS.map(([g, label]) => (
                  <option key={g} value={g}>
                    {label}
                  </option>
                ))}
              </select>
            </span>
          </div>

          {!shown.length && <div className="empty-state">Nenhum monstro com esses filtros.</div>}
          {groups.map((g, i) => {
            const limit = open[g.key] ?? SECTION_PAGE;
            const keys = g.items.map(monsterKey);
            const allOn = keys.every((k) => selected.has(k));
            return (
              <details key={g.key} className="card mcat-section" open={i === 0 || groups.length <= 6 || g.items.length <= 12}>
                <summary>
                  <h3>{g.title}</h3>
                  <span className="muted small">{g.items.length}</span>
                  <button
                    className="link"
                    onClick={(e) => {
                      e.preventDefault();
                      toggle(keys, !allOn);
                    }}
                  >
                    {allOn ? 'desmarcar seção' : 'marcar seção'}
                  </button>
                </summary>
                <ul className="mcat-list">
                  {g.items.slice(0, limit).map((m) => {
                    const key = monsterKey(m);
                    return (
                      <li key={key} className={preview && monsterKey(preview) === key ? 'on' : ''}>
                        <input type="checkbox" checked={selected.has(key)} onChange={(e) => toggle([key], e.target.checked)} />
                        <button className="ghost grow" onClick={() => show(m)}>
                          <strong>{m.name}</strong>
                          <span className="muted small">
                            {catalogSizeLabel(m)} {catalogTypeLabel(m)} · ND {m.cr}
                          </span>
                        </button>
                        <span className="tags">
                          <span className={`tag ${m.edition === '55' ? 'gold' : ''}`} title={index.books[m.source] ?? m.source}>
                            {m.source}
                          </span>
                          {edition === '2014' && m.edition === '55' && <span className="tag">5.5</span>}
                          {edition === '2014' && m.supersededLegacy && <span className="tag">Substituído</span>}
                          {adjustable && m.edition !== '55' && (
                            <span className="tag" title={m.reprintedAs ? `Versão 5.5: ${m.reprintedAs.replace('|', ', ')}` : 'Ajustado ao adicionar'}>
                              {MONSTER_EDITIONS[m.edition]}
                            </span>
                          )}
                          {m.legendary && <span className="tag">lendário</span>}
                          {inBestiary.has(key) && <span className="tag ok">no bestiário</span>}
                        </span>
                      </li>
                    );
                  })}
                </ul>
                {g.items.length > limit && (
                  <button className="link" onClick={() => setOpen({ ...open, [g.key]: limit + SECTION_PAGE * 3 })}>
                    mostrar mais {Math.min(SECTION_PAGE * 3, g.items.length - limit)} de {g.items.length - limit}
                  </button>
                )}
              </details>
            );
          })}
        </section>

        <aside className="mcat-preview" ref={previewRef}>
          {preview ? (
            <>
              <div className="row wrap between">
                <span className="eyebrow">Prévia</span>
                <button className="primary" disabled={!!busy} onClick={() => add([preview])}>
                  Adicionar ao bestiário
                </button>
              </div>
              {preview.reprintedAs && (
                <p className="callout small">
                  Este monstro tem versão 5.5:{' '}
                  <button
                    className="link"
                    onClick={() => {
                      const r = byKey.get(preview.reprintedAs!);
                      if (r) show(r);
                    }}
                  >
                    {preview.reprintedAs.replace('|', ' (')})
                  </button>
                </p>
              )}
              {previewData ? <MonsterStatblock monster={previewData} /> : <p className="muted">Carregando ficha…</p>}
            </>
          ) : (
            <div className="empty-state">Escolha um monstro para ver a ficha.</div>
          )}
        </aside>
      </div>

      <div className="mcat-actionbar">
        <span className="muted small">
          {selected.size ? `${selected.size} selecionados` : 'Marque monstros para adicionar em lote'}
          {busy && ` · ${busy}`}
          {done && <span className="ok-text"> · {done}</span>}
          {error && <span className="error"> · {error}</span>}
        </span>
        {adjustable && (
          <label className="inline" title="Monstros pré-5.5 de ND 5 a 16 ganham bônus em ataques, CDs e dano">
            <input type="checkbox" checked={adjust} onChange={(e) => setAdjust(e.target.checked)} />
            Ajustar pré-5.5
          </label>
        )}
        <select value={campaignId} onChange={(e) => setCampaignId(e.target.value)}>
          <option value="">Sem campanha</option>
          {campaigns.map((c) => (
            <option key={c.id} value={c.id}>
              Campanha: {c.name}
            </option>
          ))}
        </select>
        {selected.size > 0 && <button onClick={() => setSelected(new Set())}>Limpar</button>}
        <button className="primary" disabled={!selected.size || !!busy} onClick={() => add(selectedItems)}>
          Adicionar {selected.size || ''} ao bestiário
        </button>
      </div>
    </>
  );
}
