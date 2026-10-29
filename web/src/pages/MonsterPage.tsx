import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import type { CampaignDto, Monster, MonsterDto } from '@dnd55/shared';
import { MonsterEditor } from '../components/MonsterEditor';
import { MonsterStatblock } from '../components/MonsterStatblock';
import { ApiError, api } from '../lib/api';
import { EditionTag, useFollowEdition } from '../lib/edition';
import { t, term, tk } from '../lib/i18n';

type SaveState = 'saved' | 'pending' | 'saving' | 'error' | 'conflict';
const SAVE_LABEL: Record<SaveState, string> = {
  saved: tk('Salvo'),
  pending: tk('Alterações não salvas…'),
  saving: tk('Salvando…'),
  error: tk('Erro ao salvar'),
  conflict: tk('Conflito'),
};

export function MonsterPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { search } = useLocation();
  const [dto, setDto] = useState<MonsterDto | null>(null);
  const [monster, setMonster] = useState<Monster | null>(null);
  const [editing, setEditing] = useState(search.includes('editar'));
  const [state, setState] = useState<SaveState>('saved');
  const [error, setError] = useState('');
  const [conflict, setConflict] = useState<MonsterDto | null>(null);
  const [campaigns, setCampaigns] = useState<CampaignDto[]>([]);
  const versionRef = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const load = useCallback(async () => {
    try {
      const d = await api<MonsterDto>('GET', `/monsters/${id}`);
      versionRef.current = d.version;
      setDto(d);
      setMonster(d.data);
      setState('saved');
    } catch (e) {
      setError((e as Error).message);
    }
  }, [id]);

  useEffect(() => void load(), [load]);
  useEffect(() => void api<CampaignDto[]>('GET', '/campaigns').then(setCampaigns), []);
  useFollowEdition(dto?.data.edition);

  const save = useCallback(
    async (data: Monster, version = versionRef.current) => {
      setState('saving');
      try {
        const d = await api<MonsterDto>('PUT', `/monsters/${id}`, { version, data });
        versionRef.current = d.version;
        setDto(d);
        setState((s) => (s === 'saving' ? 'saved' : s));
      } catch (e) {
        if (e instanceof ApiError && e.status === 409) {
          setConflict(e.body.current);
          setState('conflict');
        } else {
          setError(
            e instanceof ApiError && e.status === 400
              ? t('Algum campo está inválido (o nome não pode ficar vazio).')
              : (e as Error).message,
          );
          setState('error');
        }
      }
    },
    [id],
  );

  function onChange(next: Monster) {
    setMonster(next);
    setError('');
    if (state === 'conflict') return;
    setState('pending');
    clearTimeout(timer.current);
    timer.current = setTimeout(() => save(next), 800);
  }

  async function duplicate() {
    const copy = await api<MonsterDto>('POST', '/monsters', {
      data: { ...monster!, name: `${monster!.name} (${t('cópia')})`.slice(0, 120) },
      campaignId: dto!.campaignId,
    });
    navigate(`/monstros/${copy.id}?editar`);
  }

  async function changeCampaign(campaignId: string | null) {
    await api('PUT', `/monsters/${id}/campaign`, { campaignId });
    setDto({ ...dto!, campaignId });
  }

  if (error && !monster) return <p className="error center">{error}</p>;
  if (!dto || !monster) return <p className="center muted">{t('Carregando…')}</p>;
  const isOwner = dto.access === 'owner';

  return (
    <div>
      <div className="toolbar">
        <EditionTag edition={monster.edition ?? '55'} />
        <span className="muted small">
          {t('Dono: {ownerName}', { ownerName: dto.ownerName })}
          {dto.access === 'edit' && ` · ${t('você edita como mestre da campanha')}`}
        </span>
        <span className={`save-state ${state}`}>{t(SAVE_LABEL[state])}</span>
        {isOwner && (
          <select
            value={dto.campaignId ?? ''}
            onChange={(e) => changeCampaign(e.target.value || null)}
            title={t('Campanha')}
          >
            <option value="">{t('Sem campanha')}</option>
            {campaigns
              .filter((c) => c.role === 'gm' && c.edition === (monster.edition ?? '55'))
              .map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
          </select>
        )}
        <button className={editing ? 'primary' : ''} onClick={() => setEditing(!editing)}>
          {editing ? t('Ver ficha') : t('Editar')}
        </button>
        <button onClick={duplicate}>{t('Duplicar')}</button>
        <Link className="button" to={`/monstros/imprimir?ids=${id}`}>
          {t('Imprimir')}
        </Link>
        {isOwner && (
          <button
            className="danger"
            onClick={async () => {
              if (!confirm(t('Excluir {name}? Isso não pode ser desfeito.', { name: term(monster.name, 'monster') })))
                return;
              await api('DELETE', `/monsters/${id}`);
              navigate('/monstros');
            }}
          >
            {t('Excluir')}
          </button>
        )}
      </div>

      {conflict && (
        <div className="banner">
          {t('Outra pessoa salvou este monstro enquanto você editava.')}
          <button
            onClick={() => {
              setConflict(null);
              load();
            }}
          >
            {t('Descartar as minhas e recarregar')}
          </button>
          <button
            className="danger"
            onClick={() => {
              setConflict(null);
              save(monster, conflict.version);
            }}
          >
            {t('Manter as minhas')}
          </button>
        </div>
      )}
      {error && <p className="error">{error}</p>}

      {editing ? (
        <div className="monster-edit-layout">
          <MonsterEditor monster={monster} onChange={onChange} />
          <aside className="monster-edit-preview">
            <span className="eyebrow">{t('Prévia')}</span>
            <MonsterStatblock monster={monster} />
          </aside>
        </div>
      ) : (
        <MonsterStatblock monster={monster} />
      )}
    </div>
  );
}
