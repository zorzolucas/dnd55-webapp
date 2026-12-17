import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  WIKI_KINDS,
  wikiSlug,
  type WikiIndexDto,
  type WikiKind,
  type WikiPageDto,
  type WikiPageInput,
} from '@dnd55/shared';
import { WIKI_KIND_LABEL, WikiText } from '../components/WikiText';
import { api, ApiError } from '../lib/api';
import { t } from '../lib/i18n';

const emptyPage = (title = ''): WikiPageInput => ({ title, kind: 'npc', body: '', gmSecret: '', gmOnly: false });

// Formulário de página (criar e editar).
function PageForm({
  value,
  onChange,
  campaignId,
  known,
}: {
  value: WikiPageInput;
  onChange: (v: WikiPageInput) => void;
  campaignId: string;
  known: Set<string>;
}) {
  const set = (patch: Partial<WikiPageInput>) => onChange({ ...value, ...patch });
  return (
    <>
      <div className="fields">
        <label className="field">
          <span className="field-label">{t('Nome')}</span>
          <input required value={value.title} maxLength={120} onChange={(e) => set({ title: e.target.value })} />
        </label>
        <label className="field">
          <span className="field-label">{t('Tipo')}</span>
          <select value={value.kind} onChange={(e) => set({ kind: e.target.value as WikiKind })}>
            {WIKI_KINDS.map((k) => (
              <option key={k} value={k}>
                {t(WIKI_KIND_LABEL[k])}
              </option>
            ))}
          </select>
        </label>
      </div>
      <label>
        <span className="field-label">{t('Texto (os jogadores leem)')}</span>
        <textarea rows={10} value={value.body} maxLength={50000} onChange={(e) => set({ body: e.target.value })} />
      </label>
      <p className="muted small">
        {t('Formatação: **negrito**, *itálico*, "- " para lista e [[Nome]] para link da wiki.')}
      </p>
      <label>
        <span className="field-label">{t('Segredo do mestre (só você vê)')}</span>
        <textarea
          rows={4}
          value={value.gmSecret}
          maxLength={20000}
          onChange={(e) => set({ gmSecret: e.target.value })}
        />
      </label>
      <label className="check-row">
        <input type="checkbox" checked={value.gmOnly} onChange={(e) => set({ gmOnly: e.target.checked })} />
        {t('Esconder a página inteira dos jogadores')}
      </label>
      {value.body.trim() && (
        <>
          <h3>{t('Prévia')}</h3>
          <WikiText text={value.body} campaignId={campaignId} known={known} canCreate />
        </>
      )}
    </>
  );
}

// Índice da wiki: busca, filtro por tipo e criação de página (?nova=Nome vem dos links que faltam).
export function WikiIndexPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [wiki, setWiki] = useState<WikiIndexDto | null>(null);
  const [query, setQuery] = useState('');
  const [kind, setKind] = useState<WikiKind | ''>('');
  const [draft, setDraft] = useState<WikiPageInput | null>(null);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');
  const nova = params.get('nova');

  useEffect(
    () =>
      void api<WikiIndexDto>('GET', `/campaigns/${id}/wiki`)
        .then(setWiki)
        .catch((e) => setError(e.message)),
    [id],
  );
  useEffect(() => {
    if (nova !== null) setDraft(emptyPage(nova));
  }, [nova]);

  if (error) return <p className="error center">{error}</p>;
  if (!wiki) return <p className="center muted">{t('Carregando…')}</p>;
  const isGm = wiki.role === 'gm';
  const known = new Set(wiki.pages.map((p) => p.slug));
  const norm = (s: string) => wikiSlug(s).replace(/-/g, ' ');
  const q = norm(query);
  const pages = wiki.pages.filter((p) => (!kind || p.kind === kind) && (!q || norm(p.title).includes(q)));

  async function create(e: React.FormEvent) {
    e.preventDefault();
    try {
      const p = await api<WikiPageDto>('POST', `/campaigns/${id}/wiki`, draft);
      navigate(`/campanhas/${id}/wiki/${p.slug}`);
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) navigate(`/campanhas/${id}/wiki/${err.body.slug}`);
      else setMsg((err as Error).message);
    }
  }

  return (
    <>
      <div className="page-head">
        <div>
          <span className="eyebrow accent">
            <Link to={`/campanhas/${id}`}>{wiki.campaignName}</Link>
          </span>
          <h1>{t('Wiki da campanha')}</h1>
          <p className="muted">
            {isGm
              ? t('Personagens, lugares, facções e segredos da campanha. Os jogadores leem; só você edita.')
              : t('Personagens, lugares e facções que o grupo conheceu.')}{' '}
            <Link to={`/campanhas/${id}/diario`}>{t('Abrir o diário')}</Link>
          </p>
        </div>
        {isGm && !draft && (
          <button className="primary" onClick={() => setDraft(emptyPage())}>
            {t('+ Nova página')}
          </button>
        )}
      </div>
      {draft && (
        <form className="card" onSubmit={create}>
          <h2>{t('Nova página')}</h2>
          <PageForm value={draft} onChange={setDraft} campaignId={id!} known={known} />
          <div className="row">
            <button className="primary">{t('Criar página')}</button>
            <button
              type="button"
              className="link"
              onClick={() => {
                setDraft(null);
                if (nova !== null) setParams({});
              }}
            >
              {t('Cancelar')}
            </button>
            {msg && <span className="error small">{msg}</span>}
          </div>
        </form>
      )}
      <section className="card">
        <div className="row wrap">
          <input
            className="grow"
            placeholder={t('Buscar pelo nome')}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <select value={kind} onChange={(e) => setKind(e.target.value as WikiKind | '')}>
            <option value="">{t('Todos os tipos')}</option>
            {WIKI_KINDS.map((k) => (
              <option key={k} value={k}>
                {t(WIKI_KIND_LABEL[k])}
              </option>
            ))}
          </select>
        </div>
        {pages.length ? (
          <ul className="list">
            {pages.map((p) => (
              <li key={p.slug}>
                <Link to={`/campanhas/${id}/wiki/${p.slug}`}>
                  <strong>{p.title}</strong>
                  <span className="muted small">
                    {t(WIKI_KIND_LABEL[p.kind])}
                    {p.gmOnly && ` · ${t('só o mestre')}`}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <div className="empty-state">
            {wiki.pages.length
              ? t('Nenhuma página com esse filtro.')
              : isGm
                ? t('A wiki está vazia. Crie a primeira página, ou use [[Nome]] num recap e clique no link.')
                : t('O mestre ainda não escreveu nenhuma página.')}
          </div>
        )}
      </section>
    </>
  );
}

// Uma página da wiki: leitura para todos, edição para o mestre.
export function WikiPageView() {
  const { id, slug } = useParams();
  const navigate = useNavigate();
  const [page, setPage] = useState<WikiPageDto | null>(null);
  const [known, setKnown] = useState<Set<string>>(new Set());
  const [edit, setEdit] = useState<WikiPageInput | null>(null);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    setPage(null);
    setEdit(null);
    setError('');
    api<WikiPageDto>('GET', `/campaigns/${id}/wiki/${slug}`)
      .then(setPage)
      .catch((e) => setError(e.message));
    api<WikiIndexDto>('GET', `/campaigns/${id}/wiki`).then((w) => setKnown(new Set(w.pages.map((p) => p.slug))));
  }, [id, slug]);

  if (error)
    return (
      <div className="center">
        <p className="error">{error}</p>
        <Link to={`/campanhas/${id}/wiki`}>{t('Voltar à wiki')}</Link>
      </div>
    );
  if (!page) return <p className="center muted">{t('Carregando…')}</p>;
  const isGm = page.role === 'gm';

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setMsg('');
    try {
      const p = await api<WikiPageDto>('PUT', `/campaigns/${id}/wiki/${page!.slug}`, {
        ...edit,
        version: page!.version,
      });
      setPage(p);
      setEdit(null);
      if (p.slug !== slug) navigate(`/campanhas/${id}/wiki/${p.slug}`, { replace: true });
    } catch (err) {
      if (err instanceof ApiError && err.status === 409 && err.body.current) {
        setPage(err.body.current);
        setMsg(t('A página foi alterada em outro lugar. Recarreguei a versão mais nova; refaça a sua mudança.'));
        setEdit(null);
      } else setMsg((err as Error).message);
    }
  }

  async function remove() {
    if (!window.confirm(t('Excluir esta página da wiki? Não dá para desfazer.'))) return;
    await api('DELETE', `/campaigns/${id}/wiki/${page!.slug}`);
    navigate(`/campanhas/${id}/wiki`);
  }

  return (
    <>
      <div className="page-head">
        <div>
          <span className="eyebrow accent">
            <Link to={`/campanhas/${id}`}>{page.campaignName}</Link> ·{' '}
            <Link to={`/campanhas/${id}/wiki`}>{t('Wiki')}</Link>
          </span>
          <h1>{page.title}</h1>
          <span className="tag">{t(WIKI_KIND_LABEL[page.kind])}</span>{' '}
          {page.gmOnly && <span className="tag gold">{t('só o mestre')}</span>}
        </div>
        {isGm && !edit && (
          <div className="row">
            <button className="primary" onClick={() => setEdit({ ...page, gmSecret: page.gmSecret ?? '' })}>
              {t('Editar')}
            </button>
            <button className="link danger" onClick={remove}>
              {t('Excluir')}
            </button>
          </div>
        )}
      </div>
      {msg && <p className="error">{msg}</p>}
      {edit ? (
        <form className="card" onSubmit={save}>
          <PageForm value={edit} onChange={setEdit} campaignId={id!} known={known} />
          {wikiSlug(edit.title) !== page.slug && (
            <p className="muted small">
              {t('Ao mudar o nome, os links [[{old}]] em outras páginas ficam sem destino.', { old: page.title })}
            </p>
          )}
          <div className="row">
            <button className="primary">{t('Salvar')}</button>
            <button type="button" className="link" onClick={() => setEdit(null)}>
              {t('Cancelar')}
            </button>
          </div>
        </form>
      ) : (
        <div className="home">
          <section className="card">
            {page.body.trim() ? (
              <WikiText text={page.body} campaignId={id!} known={known} canCreate={isGm} />
            ) : (
              <p className="muted">{t('Página sem texto ainda.')}</p>
            )}
            {isGm && page.gmSecret && (
              <div className="gm-secret">
                <span className="eyebrow">{t('Segredo do mestre')}</span>
                <WikiText text={page.gmSecret} campaignId={id!} known={known} canCreate />
              </div>
            )}
          </section>
          <aside className="card">
            <h2>{t('Citada em')}</h2>
            {page.backlinks.length ? (
              <ul className="list">
                {page.backlinks.map((b, i) => (
                  <li key={i}>
                    {b.kind === 'page' ? (
                      <Link to={`/campanhas/${id}/wiki/${b.slug}`}>{b.title}</Link>
                    ) : (
                      <Link to={`/campanhas/${id}/diario/${b.sessionId}`}>
                        {t('Sessão {title}', { title: b.title })}
                      </Link>
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="muted small">{t('Nenhuma página ou recap aponta para cá ainda.')}</p>
            )}
          </aside>
        </div>
      )}
    </>
  );
}
