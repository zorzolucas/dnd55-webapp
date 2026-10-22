import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import type { CampaignDto, EncounterDto, EncounterSummary, MonsterSummary } from '@dnd55/shared';
import { Avatar } from '../components/ui';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import { EditionTag, useFollowEdition } from '../lib/edition';
import { CharacterList } from './HomePage';
import { MonsterList } from './MonstersPage';

const ENCOUNTER_STATUS = { preparing: 'Em preparação', active: 'Em andamento', ended: 'Encerrado' } as const;

export function CampaignPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [campaign, setCampaign] = useState<CampaignDto | null>(null);
  const [error, setError] = useState('');
  const [monsters, setMonsters] = useState<MonsterSummary[]>([]);
  const [encounters, setEncounters] = useState<EncounterSummary[]>([]);
  const [encounterName, setEncounterName] = useState('');

  const load = () =>
    api<CampaignDto>('GET', `/campaigns/${id}`)
      .then(setCampaign)
      .catch((e) => setError(e.message));
  useEffect(() => void load(), [id]);
  useEffect(() => void api<EncounterSummary[]>('GET', `/campaigns/${id}/encounters`).then(setEncounters), [id]);
  useEffect(() => {
    if (campaign?.role === 'gm') api<MonsterSummary[]>('GET', `/monsters?campaign=${id}`).then(setMonsters);
  }, [id, campaign?.role]);

  useFollowEdition(campaign?.edition);

  if (error) return <p className="error center">{error}</p>;
  if (!campaign) return <p className="center muted">Carregando…</p>;
  const isGm = campaign.role === 'gm';

  async function createEncounter(e: React.FormEvent) {
    e.preventDefault();
    const enc = await api<EncounterDto>('POST', `/campaigns/${id}/encounters`, {
      name: encounterName.trim() || `Combate ${encounters.length + 1}`,
    });
    navigate(`/combates/${enc.id}`);
  }
  const active = encounters.filter((e) => e.status === 'active');

  async function remove(userId: string) {
    await api('DELETE', `/campaigns/${id}/members/${userId}`);
    if (userId === user!.id) navigate('/');
    else load();
  }

  return (
    <>
      <div className="page-head">
        <div>
          <span className="eyebrow accent">{isGm ? 'Você é o mestre' : 'Campanha'}</span>
          <h1>{campaign.name}</h1>
          <EditionTag edition={campaign.edition} />
          {campaign.description && <p className="muted">{campaign.description}</p>}
        </div>
        {isGm && (
          <div className="invite-box">
            <span className="eyebrow">Código de convite</span>
            <code className="invite">{campaign.inviteCode}</code>
            <span className="muted small">Passe para os jogadores entrarem.</span>
          </div>
        )}
      </div>
      {!isGm &&
        active.map((e) => (
          <Link key={e.id} to={`/combates/${e.id}`} className="turn-banner link-banner">
            <span className="eyebrow">Combate em andamento · rodada {e.round}</span>
            <strong>{e.name}</strong>
            <span className="small">Entrar →</span>
          </Link>
        ))}
      <div className="home">
        <section className="card">
          {isGm && (
            <>
              <h2>Combates</h2>
              {encounters.length ? (
                <ul className="list">
                  {encounters.map((e) => (
                    <li key={e.id}>
                      <Link to={`/combates/${e.id}`}>
                        <strong>{e.name}</strong>
                        <span className="muted small">
                          {ENCOUNTER_STATUS[e.status]}
                          {e.status === 'active' && ` · rodada ${e.round}`} · {e.combatants} combatentes
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="empty-state">Nenhum combate ainda.</div>
              )}
              <form className="row new-encounter" onSubmit={createEncounter}>
                <input
                  className="grow"
                  placeholder="Nome do combate (ex.: Emboscada na ponte)"
                  value={encounterName}
                  maxLength={80}
                  onChange={(e) => setEncounterName(e.target.value)}
                />
                <button className="primary">+ Novo combate</button>
              </form>
              <p className="muted small">
                O combate já começa com as fichas da campanha; depois é só adicionar os monstros. Ou{' '}
                <Link to={`/encontros/gerar?campanha=${id}`}>gere um encontro</Link> pela dificuldade.
              </p>
            </>
          )}
          <h2>Fichas na campanha</h2>
          <CharacterList items={campaign.characters} />
          <p className="muted small">
            Para incluir uma ficha ({campaign.edition === '2014' ? '5e 2014' : '5.5'}, como a campanha), abra-a e marque esta campanha em “Compartilhar”. O mestre pode editar as fichas da
            campanha; os demais jogadores só visualizam.
          </p>
          {isGm && (
            <>
              <div className="row between">
                <h2>Monstros da campanha</h2>
                <Link to="/monstros">Bestiário</Link>
              </div>
              <MonsterList items={monsters} campaigns={[campaign]} />
              <p className="muted small">Só os mestres veem os monstros. Ligue um monstro à campanha na ficha dele.</p>
            </>
          )}
        </section>
        <section className="card">
          <h2>Membros</h2>
          <ul className="list">
            {campaign.members.map((m) => (
              <li key={m.userId} className="row between">
                <span className="row">
                  <Avatar name={m.displayName} />
                  <span>
                    {m.displayName}{' '}
                    <span className={`tag ${m.role === 'gm' ? 'gold' : ''}`}>
                      {m.role === 'gm' ? 'mestre' : 'jogador'}
                    </span>
                  </span>
                </span>
                {m.role !== 'gm' && (isGm || m.userId === user!.id) && (
                  <button className="link" onClick={() => remove(m.userId)}>
                    {m.userId === user!.id ? 'Sair' : 'Remover'}
                  </button>
                )}
              </li>
            ))}
          </ul>
        </section>
      </div>
    </>
  );
}
