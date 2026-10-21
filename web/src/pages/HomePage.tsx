import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import type { CampaignDto, CharacterSummary } from '@dnd55/shared';
import { Avatar } from '../components/ui';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';

const ACCESS_LABEL = {
  owner: '',
  edit: 'mestre: pode editar',
  view: 'só leitura',
};

export function CharacterList({ items }: { items: CharacterSummary[] }) {
  if (!items.length) return <div className="empty-state">Nenhuma ficha ainda.</div>;
  return (
    <ul className="char-grid">
      {items.map((c) => (
        <li key={c.id}>
          <Link to={`/personagens/${c.id}`} className="char-card">
            <Avatar name={c.name} />
            <span className="grow">
              <strong>{c.name}</strong>
              <span className="muted small">
                {c.species && `${c.species} · `}
                {c.classLabel}
              </span>
              <span className="tags">
                {c.access !== 'owner' && <span className="tag">{c.ownerName}</span>}
                {ACCESS_LABEL[c.access] && <span className="tag gold">{ACCESS_LABEL[c.access]}</span>}
              </span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function HomePage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [characters, setCharacters] = useState<CharacterSummary[]>([]);
  const [campaigns, setCampaigns] = useState<CampaignDto[]>([]);
  const [campaignName, setCampaignName] = useState('');
  const [invite, setInvite] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    api<CharacterSummary[]>('GET', '/characters').then(setCharacters);
    api<CampaignDto[]>('GET', '/campaigns').then(setCampaigns);
  }, []);

  async function createCampaign(e: FormEvent) {
    e.preventDefault();
    const c = await api<CampaignDto>('POST', '/campaigns', { name: campaignName });
    navigate(`/campanhas/${c.id}`);
  }

  async function join(e: FormEvent) {
    e.preventDefault();
    setError('');
    try {
      const c = await api<CampaignDto>('POST', '/campaigns/join', { inviteCode: invite });
      navigate(`/campanhas/${c.id}`);
    } catch (err) {
      setError((err as Error).message);
    }
  }

  const mine = characters.filter((c) => c.ownerId === user!.id);
  const shared = characters.filter((c) => c.ownerId !== user!.id);

  return (
    <>
      <div className="page-head">
        <div>
          <span className="eyebrow accent">Taverna</span>
          <h1>Olá, {user!.displayName}</h1>
        </div>
        <div className="row">
          <Link className="button" to="/monstros">
            Bestiário
          </Link>
          <Link className="button primary" to="/personagens/novo">
            + Nova ficha
          </Link>
        </div>
      </div>
      <div className="home">
        <section className="card">
          <h2>Minhas fichas</h2>
          <CharacterList items={mine} />
          {shared.length > 0 && (
            <>
              <h3>Compartilhadas comigo</h3>
              <CharacterList items={shared} />
            </>
          )}
        </section>

        <section className="card">
          <h2>Campanhas</h2>
          {campaigns.length ? (
            <ul className="list">
              {campaigns.map((c) => (
                <li key={c.id}>
                  <Link to={`/campanhas/${c.id}`}>
                    <strong>{c.name}</strong>
                    <span className="muted">
                      {c.role === 'gm' ? 'Você é o mestre' : 'Jogador'} · {c.members.length} membros
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="muted">Você ainda não está em nenhuma campanha.</p>
          )}
          <form className="row" onSubmit={createCampaign}>
            <input
              placeholder="Nome da nova campanha"
              value={campaignName}
              onChange={(e) => setCampaignName(e.target.value)}
              required
            />
            <button>Criar (sou mestre)</button>
          </form>
          <form className="row" onSubmit={join}>
            <input
              placeholder="Código de convite"
              value={invite}
              onChange={(e) => setInvite(e.target.value)}
              required
            />
            <button>Entrar</button>
          </form>
          {error && <p className="error">{error}</p>}
        </section>
      </div>
    </>
  );
}
