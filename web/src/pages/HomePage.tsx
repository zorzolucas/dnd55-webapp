import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { EDITIONS, type CampaignDto, type CharacterSummary } from '@dnd55/shared';
import { Avatar } from '../components/ui';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useEdition } from '../lib/edition';
import { classLabelText, t, term, tk } from '../lib/i18n';

const ACCESS_LABEL = {
  owner: '',
  edit: tk('mestre: pode editar'),
  view: tk('só leitura'),
};

export function CharacterList({ items }: { items: CharacterSummary[] }) {
  if (!items.length) return <div className="empty-state">{t('Nenhuma ficha ainda.')}</div>;
  return (
    <ul className="char-grid">
      {items.map((c) => (
        <li key={c.id}>
          <Link to={`/personagens/${c.id}`} className="char-card">
            <Avatar name={c.name} />
            <span className="grow">
              <strong>{c.name}</strong>
              <span className="muted small">
                {c.species && `${term(c.species)} · `}
                {classLabelText(c.classLabel)}
              </span>
              <span className="tags">
                {c.access !== 'owner' && <span className="tag">{c.ownerName}</span>}
                {ACCESS_LABEL[c.access] && <span className="tag gold">{t(ACCESS_LABEL[c.access])}</span>}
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
  const { edition } = useEdition();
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
    const c = await api<CampaignDto>('POST', '/campaigns', { name: campaignName, edition });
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

  // Cada edição tem as suas fichas e campanhas; a outra aparece só como contagem.
  const here = characters.filter((c) => c.edition === edition);
  const mine = here.filter((c) => c.ownerId === user!.id);
  const shared = here.filter((c) => c.ownerId !== user!.id);
  const tables = campaigns.filter((c) => c.edition === edition);
  const other = edition === '55' ? '2014' : '55';
  const elsewhere = characters.filter((c) => c.edition === other).length + campaigns.filter((c) => c.edition === other).length;

  return (
    <>
      <div className="page-head">
        <div>
          <span className="eyebrow accent">{t('Taverna · {name}', { name: t(EDITIONS[edition].name) })}</span>
          <h1>{t('Olá, {displayName}', { displayName: user!.displayName })}</h1>
          <p className="muted small">
            {t(EDITIONS[edition].rules)}.{' '}
            {elsewhere > 0 &&
              t(
                elsewhere === 1
                  ? 'Você tem {n} item na {edition}: troque a edição no topo.'
                  : 'Você tem {n} itens na {edition}: troque a edição no topo.',
                {
                  n: elsewhere,
                  edition: t(EDITIONS[other].name),
                },
              )}
          </p>
        </div>
        <div className="row">
          <Link className="button" to="/monstros">
            {t('Bestiário')}
          </Link>
          <Link className="button primary" to="/personagens/novo">
            {t('+ Nova ficha')}
          </Link>
        </div>
      </div>
      <div className="home">
        <section className="card">
          <h2>{t('Minhas fichas')}</h2>
          <CharacterList items={mine} />
          {shared.length > 0 && (
            <>
              <h3>{t('Compartilhadas comigo')}</h3>
              <CharacterList items={shared} />
            </>
          )}
        </section>

        <section className="card">
          <h2>{t('Campanhas')}</h2>
          {tables.length ? (
            <ul className="list">
              {tables.map((c) => (
                <li key={c.id}>
                  <Link to={`/campanhas/${c.id}`}>
                    <strong>{c.name}</strong>
                    <span className="muted">
                      {c.role === 'gm' ? t('Você é o mestre') : t('Jogador')} ·{' '}
                      {t(c.members.length === 1 ? '{n} membro' : '{n} membros', { n: c.members.length })}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="muted">
              {t('Você ainda não está em nenhuma campanha {name}.', { name: t(EDITIONS[edition].name) })}
            </p>
          )}
          <form className="row" onSubmit={createCampaign}>
            <input
              placeholder={t('Nome da nova campanha {short}', { short: t(EDITIONS[edition].short) })}
              value={campaignName}
              onChange={(e) => setCampaignName(e.target.value)}
              required
            />
            <button>{t('Criar (sou mestre)')}</button>
          </form>
          <form className="row" onSubmit={join}>
            <input
              placeholder={t('Código de convite')}
              value={invite}
              onChange={(e) => setInvite(e.target.value)}
              required
            />
            <button>{t('Entrar')}</button>
          </form>
          {error && <p className="error">{error}</p>}
        </section>
      </div>
    </>
  );
}
