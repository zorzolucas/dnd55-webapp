import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import type { CampaignDto, EncounterDto, EncounterSummary, MonsterSummary, SessionSummaryItem } from '@dnd55/shared';
import { WikiText } from '../components/WikiText';
import { formatDate, sessionTitle } from './JournalPage';
import { Avatar } from '../components/ui';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useRollCampaigns } from '../lib/rollHistory';
import { EditionTag, useFollowEdition } from '../lib/edition';
import { CharacterList } from './HomePage';
import { MonsterList } from './MonstersPage';
import { t, tk } from '../lib/i18n';
import { useRememberTab } from '../lib/nav';

const ENCOUNTER_STATUS = {
  preparing: tk('Em preparação'),
  active: tk('Em andamento'),
  ended: tk('Encerrado'),
} as const;

export function CampaignPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [campaign, setCampaign] = useState<CampaignDto | null>(null);
  const [error, setError] = useState('');
  const [monsters, setMonsters] = useState<MonsterSummary[]>([]);
  const [encounters, setEncounters] = useState<EncounterSummary[]>([]);
  const [encounterName, setEncounterName] = useState('');
  const [sessions, setSessions] = useState<SessionSummaryItem[]>([]);

  const load = () =>
    api<CampaignDto>('GET', `/campaigns/${id}`)
      .then(setCampaign)
      .catch((e) => setError(e.message));
  useEffect(() => void load(), [id]);
  useEffect(() => void api<EncounterSummary[]>('GET', `/campaigns/${id}/encounters`).then(setEncounters), [id]);
  useEffect(() => void api<SessionSummaryItem[]>('GET', `/campaigns/${id}/sessions`).then(setSessions), [id]);
  useEffect(() => {
    if (campaign?.role === 'gm') api<MonsterSummary[]>('GET', `/monsters?campaign=${id}`).then(setMonsters);
  }, [id, campaign?.role]);

  useFollowEdition(campaign?.edition);
  useRememberTab('campanhas', campaign?.edition, !!error && !campaign);
  useRollCampaigns(id ? [id] : undefined);

  if (error) return <p className="error center">{error}</p>;
  if (!campaign) return <p className="center muted">{t('Carregando…')}</p>;
  const isGm = campaign.role === 'gm';

  async function createEncounter(e: React.FormEvent) {
    e.preventDefault();
    const enc = await api<EncounterDto>('POST', `/campaigns/${id}/encounters`, {
      name: encounterName.trim() || t('Combate {n}', { n: encounters.length + 1 }),
    });
    navigate(`/combates/${enc.id}`);
  }
  const active = encounters.filter((e) => e.status === 'active');
  const lastRecap =
    sessions.find((s) => s.recap.trim() && (s.published || !isGm)) ??
    (isGm ? sessions.find((s) => s.recap.trim()) : undefined);

  async function remove(userId: string) {
    await api('DELETE', `/campaigns/${id}/members/${userId}`);
    if (userId === user!.id) navigate('/');
    else load();
  }

  return (
    <>
      <div className="page-head">
        <div>
          <span className="eyebrow accent">{isGm ? t('Você é o mestre') : t('Campanha')}</span>
          <h1>{campaign.name}</h1>
          <EditionTag edition={campaign.edition} />
          {campaign.description && <p className="muted">{campaign.description}</p>}
        </div>
        {isGm && (
          <div className="invite-box">
            <span className="eyebrow">{t('Código de convite')}</span>
            <code className="invite">{campaign.inviteCode}</code>
            <span className="muted small">{t('Passe para os jogadores entrarem.')}</span>
          </div>
        )}
      </div>
      {!isGm &&
        active.map((e) => (
          <Link key={e.id} to={`/combates/${e.id}`} className="turn-banner link-banner">
            <span className="eyebrow">{t('Combate em andamento · rodada {round}', { round: e.round })}</span>
            <strong>{e.name}</strong>
            <span className="small">{t('Entrar →')}</span>
          </Link>
        ))}
      <div className="home">
        <section className="card">
          {isGm && (
            <>
              <h2>{t('Combates')}</h2>
              {encounters.length ? (
                <ul className="list">
                  {encounters.map((e) => (
                    <li key={e.id}>
                      <Link to={`/combates/${e.id}`}>
                        <strong>{e.name}</strong>
                        <span className="muted small">
                          {t(ENCOUNTER_STATUS[e.status])}
                          {e.status === 'active' && ` · ${t('rodada {round}', { round: e.round })}`} ·{' '}
                          {t(e.combatants === 1 ? '{n} combatente' : '{n} combatentes', { n: e.combatants })}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="empty-state">{t('Nenhum combate ainda.')}</div>
              )}
              <form className="row new-encounter" onSubmit={createEncounter}>
                <input
                  className="grow"
                  placeholder={t('Nome do combate (ex.: Emboscada na ponte)')}
                  value={encounterName}
                  maxLength={80}
                  onChange={(e) => setEncounterName(e.target.value)}
                />
                <button className="primary">{t('+ Novo combate')}</button>
              </form>
              <p className="muted small">
                {t('O combate já começa com as fichas da campanha; depois é só adicionar os monstros. Ou')}{' '}
                <Link to={`/encontros/gerar?campanha=${id}`}>{t('gere um encontro')}</Link> {t('pela dificuldade.')}{' '}
                {t('Depois da luta,')} <Link to="/tesouro/gerar">{t('gere o tesouro')}</Link>.{' '}
                {t('Para a próxima masmorra,')} <Link to={`/mapas/novo?campanha=${id}`}>{t('gere um mapa')}</Link>.
              </p>
            </>
          )}
          <h2>{t('Fichas na campanha')}</h2>
          <CharacterList items={campaign.characters} />
          <p className="muted small">
            {t(
              'Para incluir uma ficha ({edition}, como a campanha), abra-a e marque esta campanha em “Compartilhar”. Só você e o mestre veem a sua ficha; o mestre vê e edita todas as fichas da campanha.',
              {
                edition: campaign.edition === '2014' ? '5e 2014' : '5.5',
              },
            )}
          </p>
          {isGm && (
            <>
              <div className="row between">
                <h2>{t('Monstros da campanha')}</h2>
                <Link to="/monstros">{t('Bestiário')}</Link>
              </div>
              <MonsterList items={monsters} campaigns={[campaign]} />
              <p className="muted small">
                {t('Só os mestres veem os monstros. Ligue um monstro à campanha na ficha dele.')}
              </p>
            </>
          )}
        </section>
        <div className="campaign-side">
          <section className="card campaign-journal">
            <h2>{t('Diário e wiki')}</h2>
            {lastRecap ? (
              <>
                <span className="eyebrow">
                  {formatDate(lastRecap.playedOn)} · {sessionTitle(lastRecap)}
                </span>
                <WikiText text={lastRecap.recap} campaignId={id!} />
                <Link to={`/campanhas/${id}/diario`}>{t('Ler o diário →')}</Link>
              </>
            ) : (
              <p className="muted small">
                {isGm
                  ? t('Escreva um recap a cada sessão; o app junta os combates e as rolagens marcantes.')
                  : t('Quando o mestre publicar o recap de uma sessão, ele aparece aqui.')}
              </p>
            )}
            <div className="row wrap">
              {isGm && !lastRecap && (
                <Link className="button primary" to={`/campanhas/${id}/diario`}>
                  {t('Abrir o diário')}
                </Link>
              )}
              <Link to={`/campanhas/${id}/wiki`}>{t('Wiki da campanha')}</Link>
            </div>
          </section>
          <section className="card">
            <h2>{t('Membros')}</h2>
            <ul className="list">
              {campaign.members.map((m) => (
                <li key={m.userId} className="row between">
                  <span className="row">
                    <Avatar name={m.displayName} />
                    <span>
                      {m.displayName}{' '}
                      <span className={`tag ${m.role === 'gm' ? 'gold' : ''}`}>
                        {m.role === 'gm' ? t('mestre') : t('jogador')}
                      </span>
                    </span>
                  </span>
                  {m.role !== 'gm' && (isGm || m.userId === user!.id) && (
                    <button className="link" onClick={() => remove(m.userId)}>
                      {m.userId === user!.id ? t('Sair') : t('Remover')}
                    </button>
                  )}
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    </>
  );
}
