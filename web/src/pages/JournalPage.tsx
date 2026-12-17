import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import type { CampaignDto, SessionDto, SessionSummaryItem, WikiIndexDto } from '@dnd55/shared';
import { WikiText } from '../components/WikiText';
import { api } from '../lib/api';
import { t } from '../lib/i18n';

export const today = () => new Date().toLocaleDateString('sv'); // AAAA-MM-DD no fuso local

export const formatDate = (iso: string) => {
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
};

export const sessionTitle = (s: Pick<SessionSummaryItem, 'number' | 'title'>) =>
  s.title ? t('Sessão {n}: {title}', { n: s.number, title: s.title }) : t('Sessão {n}', { n: s.number });

// Diário da campanha: os recaps das sessões, do mais novo para o mais antigo.
export function JournalPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [campaign, setCampaign] = useState<CampaignDto | null>(null);
  const [sessions, setSessions] = useState<SessionSummaryItem[] | null>(null);
  const [known, setKnown] = useState<Set<string>>();
  const [playedOn, setPlayedOn] = useState(today());
  const [title, setTitle] = useState('');
  const [error, setError] = useState('');
  const [webhook, setWebhook] = useState('');
  const [hookMsg, setHookMsg] = useState('');

  useEffect(() => {
    api<CampaignDto>('GET', `/campaigns/${id}`)
      .then((c) => {
        setCampaign(c);
        setWebhook(c.discordWebhook ?? '');
      })
      .catch((e) => setError(e.message));
    api<SessionSummaryItem[]>('GET', `/campaigns/${id}/sessions`)
      .then(setSessions)
      .catch((e) => setError(e.message));
    api<WikiIndexDto>('GET', `/campaigns/${id}/wiki`).then((w) => setKnown(new Set(w.pages.map((p) => p.slug))));
  }, [id]);

  if (error) return <p className="error center">{error}</p>;
  if (!campaign || !sessions) return <p className="center muted">{t('Carregando…')}</p>;
  const isGm = campaign.role === 'gm';

  async function create(e: React.FormEvent) {
    e.preventDefault();
    const s = await api<SessionDto>('POST', `/campaigns/${id}/sessions`, { title: title.trim(), playedOn });
    navigate(`/campanhas/${id}/diario/${s.id}`);
  }

  async function saveWebhook(e: React.FormEvent) {
    e.preventDefault();
    setHookMsg('');
    try {
      const r = await api<{ webhookUrl: string }>('PUT', `/campaigns/${id}/discord`, { webhookUrl: webhook.trim() });
      setCampaign({ ...campaign!, discordWebhook: r.webhookUrl });
      setHookMsg(r.webhookUrl ? t('Webhook salvo.') : t('Discord desligado.'));
    } catch (err) {
      setHookMsg((err as Error).message);
    }
  }

  async function testWebhook() {
    setHookMsg('');
    try {
      await api('POST', `/campaigns/${id}/discord/test`);
      setHookMsg(t('Mensagem de teste enviada. Confira o canal.'));
    } catch (err) {
      setHookMsg((err as Error).message);
    }
  }

  return (
    <>
      <div className="page-head">
        <div>
          <span className="eyebrow accent">
            <Link to={`/campanhas/${id}`}>{campaign.name}</Link>
          </span>
          <h1>{t('Diário da campanha')}</h1>
          <p className="muted">
            {isGm
              ? t('Um recap por sessão. Os jogadores só veem o que você publicar.')
              : t('O que aconteceu em cada sessão, contado pelo mestre.')}{' '}
            <Link to={`/campanhas/${id}/wiki`}>{t('Abrir a wiki')}</Link>
          </p>
        </div>
      </div>
      {isGm && (
        <form className="card row wrap new-session" onSubmit={create}>
          <label className="field">
            <span className="field-label">{t('Data da sessão')}</span>
            <input type="date" required value={playedOn} onChange={(e) => setPlayedOn(e.target.value)} />
          </label>
          <label className="field grow">
            <span className="field-label">{t('Título (opcional)')}</span>
            <input
              value={title}
              maxLength={120}
              placeholder={t('Ex.: A emboscada na ponte')}
              onChange={(e) => setTitle(e.target.value)}
            />
          </label>
          <button className="primary">{t('+ Nova sessão')}</button>
          <p className="muted small full">
            {t(
              'O app junta sozinho os combates e as rolagens marcantes desde a sessão anterior. Crie a entrada depois de jogar, ou atualize o resumo dentro dela.',
            )}
          </p>
        </form>
      )}
      {isGm && (
        <details className="card discord-box">
          <summary>
            <strong>{t('Publicar no Discord')}</strong>{' '}
            <span className="muted small">
              {campaign.discordWebhook ? t('ligado: cada recap publicado vai para o canal') : t('desligado')}
            </span>
          </summary>
          <p className="muted small">
            {t(
              'No Discord: Configurações do canal → Integrações → Webhooks → Novo webhook → Copiar URL do webhook. Cole aqui; ao publicar um recap, ele aparece no canal com links para a wiki.',
            )}
          </p>
          <form className="row wrap" onSubmit={saveWebhook}>
            <input
              className="grow"
              value={webhook}
              placeholder="https://discord.com/api/webhooks/…"
              onChange={(e) => setWebhook(e.target.value)}
            />
            <button className="primary" disabled={webhook.trim() === (campaign.discordWebhook ?? '')}>
              {t('Salvar')}
            </button>
            {campaign.discordWebhook && (
              <button type="button" onClick={testWebhook}>
                {t('Enviar teste')}
              </button>
            )}
          </form>
          {hookMsg && <p className="muted small">{hookMsg}</p>}
        </details>
      )}
      {sessions.length ? (
        sessions.map((s) => (
          <section key={s.id} className="card journal-entry">
            <div className="row between wrap">
              <div>
                <span className="eyebrow">{formatDate(s.playedOn)}</span>
                <h2>{sessionTitle(s)}</h2>
              </div>
              <span className="row">
                {isGm && !s.published && <span className="tag">{t('rascunho')}</span>}
                {isGm && <Link to={`/campanhas/${id}/diario/${s.id}`}>{t('Editar')}</Link>}
              </span>
            </div>
            {s.recap ? (
              <WikiText text={s.recap} campaignId={id!} known={known} canCreate={isGm} />
            ) : (
              <p className="muted">{t('Recap ainda não escrito.')}</p>
            )}
          </section>
        ))
      ) : (
        <div className="card empty-state">
          {isGm ? t('Nenhuma sessão ainda. Crie a primeira acima.') : t('O mestre ainda não publicou nenhum recap.')}
        </div>
      )}
    </>
  );
}
