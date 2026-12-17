import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  wikiSlug,
  type AiRecapDto,
  type AiStatusDto,
  type SessionDto,
  type SessionSummary,
  type WikiIndexDto,
  type WikiPageDto,
} from '@dnd55/shared';
import { WIKI_KIND_LABEL, WikiText } from '../components/WikiText';
import { api, ApiError } from '../lib/api';
import { getLocale, t } from '../lib/i18n';
import { formatDate, sessionTitle } from './JournalPage';

const usd = (n: number) =>
  n.toLocaleString(getLocale() === 'en' ? 'en-US' : 'pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

type Form = Pick<SessionDto, 'title' | 'playedOn' | 'recap' | 'published' | 'version'> & { gmNotes: string };
const toForm = (s: SessionDto): Form => ({
  title: s.title,
  playedOn: s.playedOn,
  gmNotes: s.gmNotes ?? '',
  recap: s.recap,
  published: s.published,
  version: s.version,
});

// Uma sessão do diário. O mestre edita (notas, resumo automático, recap, IA); o jogador lê.
export function SessionPage() {
  const { id, sid } = useParams();
  const navigate = useNavigate();
  const [session, setSession] = useState<SessionDto | null>(null);
  const [form, setForm] = useState<Form | null>(null);
  const [known, setKnown] = useState<Set<string>>(new Set());
  const [ai, setAi] = useState<AiStatusDto | null>(null);
  const [draft, setDraft] = useState<AiRecapDto | null>(null);
  const [created, setCreated] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState('');
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  const loadWiki = () =>
    api<WikiIndexDto>('GET', `/campaigns/${id}/wiki`).then((w) => setKnown(new Set(w.pages.map((p) => p.slug))));
  useEffect(() => {
    api<SessionDto>('GET', `/campaigns/${id}/sessions/${sid}`)
      .then((s) => {
        setSession(s);
        setForm(toForm(s));
        if (s.role === 'gm') api<AiStatusDto>('GET', `/campaigns/${id}/ai`).then(setAi);
      })
      .catch((e) => setError(e.message));
    loadWiki();
  }, [id, sid]);

  if (error) return <p className="error center">{error}</p>;
  if (!session || !form) return <p className="center muted">{t('Carregando…')}</p>;
  const isGm = session.role === 'gm';
  const dirty = JSON.stringify(form) !== JSON.stringify(toForm(session));

  const head = (
    <div className="page-head">
      <div>
        <span className="eyebrow accent">
          <Link to={`/campanhas/${id}`}>{session.campaignName}</Link> ·{' '}
          <Link to={`/campanhas/${id}/diario`}>{t('Diário')}</Link>
        </span>
        <h1>{sessionTitle(session)}</h1>
        <span className="muted">{formatDate(session.playedOn)}</span>
      </div>
    </div>
  );

  if (!isGm)
    return (
      <>
        {head}
        <section className="card journal-entry">
          <WikiText text={session.recap} campaignId={id!} known={known} />
        </section>
      </>
    );

  const set = (patch: Partial<Form>) => setForm({ ...form, ...patch });

  async function save(published = form!.published) {
    setBusy('save');
    setMsg('');
    try {
      const s = await api<SessionDto>('PUT', `/campaigns/${id}/sessions/${sid}`, { ...form, published });
      setSession(s);
      setForm(toForm(s));
      setMsg(
        published && !session!.published
          ? s.discord === 'sent'
            ? t('Recap publicado para os jogadores e enviado ao Discord.')
            : s.discord === 'failed'
              ? t('Recap publicado, mas o Discord recusou a mensagem. Confira o webhook no diário.')
              : t('Recap publicado para os jogadores.')
          : t('Salvo.'),
      );
    } catch (e) {
      if (e instanceof ApiError && e.status === 409) {
        setSession(e.body.current);
        setForm(toForm(e.body.current));
        setMsg(t('Esta sessão foi alterada em outro lugar. Recarreguei a versão mais nova; refaça a sua mudança.'));
      } else setMsg((e as Error).message);
    } finally {
      setBusy('');
    }
  }

  async function resendDiscord() {
    setBusy('discord');
    setMsg('');
    try {
      await api('POST', `/campaigns/${id}/sessions/${sid}/discord`);
      setMsg(t('Recap enviado ao Discord.'));
    } catch (e) {
      setMsg((e as Error).message);
    } finally {
      setBusy('');
    }
  }

  async function refreshSummary() {
    setBusy('summary');
    const summary = await api<SessionSummary>('POST', `/campaigns/${id}/sessions/${sid}/summary`).finally(() =>
      setBusy(''),
    );
    setSession({ ...session!, summary });
  }

  async function writeWithAi() {
    setBusy('ai');
    setMsg('');
    try {
      const d = await api<AiRecapDto>('POST', `/campaigns/${id}/sessions/${sid}/ai-recap`, {
        gmNotes: form!.gmNotes,
        locale: getLocale(),
      });
      setDraft(d);
      setCreated(new Set());
      setAi(ai && { ...ai, usedUsd: ai.usedUsd + d.costUsd });
    } catch (e) {
      setMsg((e as Error).message);
    } finally {
      setBusy('');
    }
  }

  async function createPage(s: AiRecapDto['suggestions'][number]) {
    try {
      await api<WikiPageDto>('POST', `/campaigns/${id}/wiki`, { title: s.title, kind: s.kind, body: s.body });
    } catch (e) {
      if (!(e instanceof ApiError && e.status === 409)) return setMsg((e as Error).message);
    }
    setCreated(new Set([...created, s.title]));
    loadWiki();
  }

  async function remove() {
    if (!window.confirm(t('Excluir esta sessão do diário? Não dá para desfazer.'))) return;
    await api('DELETE', `/campaigns/${id}/sessions/${sid}`);
    navigate(`/campanhas/${id}/diario`);
  }

  const summary = session.summary;
  const empty = !summary || (!summary.encounters.length && !summary.rolls.length);

  return (
    <>
      {head}
      <div className="home session-editor">
        <section className="card">
          <div className="fields">
            <label className="field">
              <span className="field-label">{t('Data da sessão')}</span>
              <input type="date" required value={form.playedOn} onChange={(e) => set({ playedOn: e.target.value })} />
            </label>
            <label className="field">
              <span className="field-label">{t('Título (opcional)')}</span>
              <input value={form.title} maxLength={120} onChange={(e) => set({ title: e.target.value })} />
            </label>
          </div>
          <label>
            <span className="field-label">{t('Notas do mestre (só você vê)')}</span>
            <textarea
              rows={8}
              value={form.gmNotes}
              maxLength={20000}
              placeholder={t('Tópicos soltos do que aconteceu, segredos, ganchos para a próxima sessão…')}
              onChange={(e) => set({ gmNotes: e.target.value })}
            />
          </label>
          <label>
            <span className="field-label">{t('Recap para os jogadores')}</span>
            <textarea
              rows={12}
              value={form.recap}
              maxLength={20000}
              placeholder={t('Escreva o que aconteceu. Use [[Nome]] para ligar a uma página da wiki.')}
              onChange={(e) => set({ recap: e.target.value })}
            />
          </label>
          <p className="muted small">
            {t('Formatação: **negrito**, *itálico*, "- " para lista e [[Nome]] para link da wiki.')}
          </p>
          <div className="row wrap">
            <button className="primary" disabled={!!busy || !dirty} onClick={() => save()}>
              {busy === 'save' ? t('Salvando…') : t('Salvar')}
            </button>
            {!form.published ? (
              <button disabled={!!busy || !form.recap.trim()} onClick={() => save(true)}>
                {t('Salvar e publicar')}
              </button>
            ) : (
              <button disabled={!!busy} onClick={() => save(false)}>
                {t('Despublicar')}
              </button>
            )}
            {session.hasDiscord && session.published && (
              <button className="link" disabled={!!busy || dirty} onClick={resendDiscord}>
                {busy === 'discord' ? t('Enviando…') : t('Reenviar ao Discord')}
              </button>
            )}
            <span className={`tag ${form.published ? 'gold' : ''}`}>
              {session.published ? t('publicado') : t('rascunho')}
            </span>
            {msg && <span className="muted small">{msg}</span>}
            <button className="link danger push-right" onClick={remove}>
              {t('Excluir sessão')}
            </button>
          </div>
          {form.recap.trim() && (
            <>
              <h3>{t('Prévia')}</h3>
              <WikiText text={form.recap} campaignId={id!} known={known} canCreate />
            </>
          )}
        </section>
        <aside className="stack">
          <section className="card">
            <div className="row between">
              <h2>{t('Resumo automático')}</h2>
              <button className="link" disabled={!!busy} onClick={refreshSummary}>
                {busy === 'summary' ? t('Atualizando…') : t('Atualizar')}
              </button>
            </div>
            <p className="muted small">
              {summary?.from
                ? t('Combates e rolagens de 20 e 1 naturais desde a sessão anterior.')
                : t('Combates e rolagens de 20 e 1 naturais desde o começo da campanha.')}
            </p>
            {empty ? (
              <p className="muted">{t('Nada registrado no período.')}</p>
            ) : (
              <>
                {summary!.encounters.map((e, i) => (
                  <div key={i} className="summary-block">
                    <strong>{e.name}</strong>{' '}
                    <span className="muted small">
                      {t(e.rounds === 1 ? '{n} rodada' : '{n} rodadas', { n: e.rounds })}
                      {e.status === 'active' && ` · ${t('em andamento')}`}
                    </span>
                    {e.downed.length > 0 && (
                      <p className="small">{t('Caíram: {names}', { names: e.downed.join(', ') })}</p>
                    )}
                    <ul className="small summary-events">
                      {e.events.map((ev, j) => (
                        <li key={j}>{ev}</li>
                      ))}
                    </ul>
                  </div>
                ))}
                {summary!.rolls.length > 0 && (
                  <div className="summary-block">
                    <strong>{t('Rolagens marcantes')}</strong>
                    <ul className="small summary-events">
                      {summary!.rolls.map((r, j) => (
                        <li key={j}>
                          {r.source || r.userName}: {r.label} = {r.total} (
                          {r.outcome === 'crit' ? t('20 natural') : t('1 natural')})
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </>
            )}
          </section>
          {ai?.enabled && (
            <section className="card">
              <h2>{t('Escrever com IA')}</h2>
              <p className="muted small">
                {t(
                  'A IA lê as suas notas e o resumo automático e escreve um rascunho do recap, sem revelar o que for segredo. Você revisa antes de usar.',
                )}
              </p>
              <button className="primary" disabled={!!busy || ai.usedUsd >= ai.limitUsd} onClick={writeWithAi}>
                {busy === 'ai' ? t('Escrevendo… (até 1 minuto)') : t('Escrever rascunho')}
              </button>
              <p className="muted small">
                {t('Gasto da campanha neste mês: US$ {used} de US$ {limit}.', {
                  used: usd(ai.usedUsd),
                  limit: usd(ai.limitUsd),
                })}
              </p>
              {draft && (
                <div className="ai-draft">
                  <WikiText text={draft.recap} campaignId={id!} known={known} canCreate />
                  <div className="row wrap">
                    <button
                      className="primary"
                      onClick={() => {
                        set({ recap: draft.recap });
                        setMsg(t('Rascunho colocado no recap. Revise e salve.'));
                      }}
                    >
                      {t('Usar este texto')}
                    </button>
                    <button className="link" onClick={() => setDraft(null)}>
                      {t('Descartar')}
                    </button>
                  </div>
                  {draft.suggestions.length > 0 && (
                    <>
                      <h3>{t('Páginas sugeridas para a wiki')}</h3>
                      <ul className="list">
                        {draft.suggestions.map((s) => (
                          <li key={s.title}>
                            <div className="row between">
                              <span>
                                <strong>{s.title}</strong> <span className="tag">{t(WIKI_KIND_LABEL[s.kind])}</span>
                              </span>
                              {created.has(s.title) || known.has(wikiSlug(s.title)) ? (
                                <span className="muted small">{t('criada')}</span>
                              ) : (
                                <button className="link" onClick={() => createPage(s)}>
                                  {t('Criar página')}
                                </button>
                              )}
                            </div>
                            <p className="muted small">{s.body}</p>
                          </li>
                        ))}
                      </ul>
                    </>
                  )}
                </div>
              )}
            </section>
          )}
        </aside>
      </div>
    </>
  );
}
