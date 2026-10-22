import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { crToNumber, newMonster, type CampaignDto, type MonsterDto, type MonsterSummary } from '@dnd55/shared';
import { Avatar } from '../components/ui';
import { api } from '../lib/api';

export function MonsterList({ items, campaigns = [] }: { items: MonsterSummary[]; campaigns?: CampaignDto[] }) {
  if (!items.length) return <div className="empty-state">Nenhum monstro ainda.</div>;
  const campaignName = (id: string | null) => campaigns.find((c) => c.id === id)?.name;
  return (
    <ul className="char-grid">
      {items.map((m) => (
        <li key={m.id}>
          <Link to={`/monstros/${m.id}`} className="char-card">
            <Avatar name={m.name} />
            <span className="grow">
              <strong>{m.name}</strong>
              <span className="muted small">
                {m.size} {m.type} · ND {m.cr}
              </span>
              <span className="tags">
                {campaignName(m.campaignId) && <span className="tag gold">{campaignName(m.campaignId)}</span>}
                {m.origin === 'import' && <span className="tag">5etools{m.source && ` · ${m.source}`}</span>}
                {m.access === 'edit' && <span className="tag">{m.ownerName}</span>}
              </span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

const SORTS = {
  name: (a: MonsterSummary, b: MonsterSummary) => a.name.localeCompare(b.name, 'pt-BR'),
  cr: (a: MonsterSummary, b: MonsterSummary) => crToNumber(a.cr) - crToNumber(b.cr) || SORTS.name(a, b),
};

export function MonstersPage() {
  const navigate = useNavigate();
  const [monsters, setMonsters] = useState<MonsterSummary[] | null>(null);
  const [campaigns, setCampaigns] = useState<CampaignDto[]>([]);
  const [query, setQuery] = useState('');
  const [campaign, setCampaign] = useState('');
  const [sort, setSort] = useState<keyof typeof SORTS>('name');

  useEffect(() => {
    api<MonsterSummary[]>('GET', '/monsters').then(setMonsters);
    api<CampaignDto[]>('GET', '/campaigns').then(setCampaigns);
  }, []);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (monsters ?? [])
      .filter((m) => !q || m.name.toLowerCase().includes(q) || m.type.toLowerCase().includes(q))
      .filter((m) => !campaign || (campaign === 'none' ? !m.campaignId : m.campaignId === campaign))
      .sort(SORTS[sort]);
  }, [monsters, query, campaign, sort]);

  async function create() {
    const m = await api<MonsterDto>('POST', '/monsters', { data: newMonster(), campaignId: campaign && campaign !== 'none' ? campaign : null });
    navigate(`/monstros/${m.id}?editar`);
  }

  const gmCampaigns = campaigns.filter((c) => c.role === 'gm');

  return (
    <>
      <div className="page-head">
        <div>
          <span className="eyebrow accent">Mestre</span>
          <h1>Bestiário</h1>
          <p className="muted">Seus monstros e os das campanhas em que você é mestre. Jogadores não veem.</p>
        </div>
        <div className="row">
          <Link className="button" to="/encontros/gerar">
            Gerar encontro
          </Link>
          <Link className="button" to="/monstros/importar">
            Importar JSON
          </Link>
          <Link className="button" to="/monstros/catalogo">
            Catálogo 5etools
          </Link>
          <button className="primary" onClick={create}>
            + Novo monstro
          </button>
        </div>
      </div>
      <section className="card">
        <div className="row wrap filters">
          <input className="grow" placeholder="Buscar por nome ou tipo" value={query} onChange={(e) => setQuery(e.target.value)} />
          <select value={campaign} onChange={(e) => setCampaign(e.target.value)}>
            <option value="">Todas as campanhas</option>
            <option value="none">Sem campanha</option>
            {gmCampaigns.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <select value={sort} onChange={(e) => setSort(e.target.value as keyof typeof SORTS)}>
            <option value="name">Nome</option>
            <option value="cr">Nível de desafio</option>
          </select>
        </div>
        {monsters === null ? <p className="muted">Carregando…</p> : <MonsterList items={shown} campaigns={campaigns} />}
        {monsters && monsters.length > 0 && (
          <p className="muted small">
            {shown.length} de {monsters.length} monstros
          </p>
        )}
      </section>
    </>
  );
}
