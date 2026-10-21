import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import type { CampaignDto, MonsterSummary } from '@dnd55/shared';
import { Avatar } from '../components/ui';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import { CharacterList } from './HomePage';
import { MonsterList } from './MonstersPage';

export function CampaignPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [campaign, setCampaign] = useState<CampaignDto | null>(null);
  const [error, setError] = useState('');
  const [monsters, setMonsters] = useState<MonsterSummary[]>([]);

  const load = () =>
    api<CampaignDto>('GET', `/campaigns/${id}`)
      .then(setCampaign)
      .catch((e) => setError(e.message));
  useEffect(() => void load(), [id]);
  useEffect(() => {
    if (campaign?.role === 'gm') api<MonsterSummary[]>('GET', `/monsters?campaign=${id}`).then(setMonsters);
  }, [id, campaign?.role]);

  if (error) return <p className="error center">{error}</p>;
  if (!campaign) return <p className="center muted">Carregando…</p>;
  const isGm = campaign.role === 'gm';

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
      <div className="home">
        <section className="card">
          <h2>Fichas na campanha</h2>
          <CharacterList items={campaign.characters} />
          <p className="muted small">
            Para incluir uma ficha, abra-a e marque esta campanha em “Compartilhar”. O mestre pode editar as fichas da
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
