import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import type { CampaignDto, CharacterDto, CharacterSheet as Sheet } from '@dnd55/shared';
import { canLevelUp, totalLevel } from '@dnd55/shared';
import { CharacterSheet } from '../components/CharacterSheet';
import { RollSource } from '../components/ui';
import { ApiError, api } from '../lib/api';
import { EditionTag, useFollowEdition } from '../lib/edition';
import { t, tk } from '../lib/i18n';
import { useRememberTab } from '../lib/nav';

type SaveState = 'saved' | 'pending' | 'saving' | 'error' | 'conflict';
const SAVE_LABEL: Record<SaveState, string> = {
  saved: tk('Salvo'),
  pending: tk('Alterações não salvas…'),
  saving: tk('Salvando…'),
  error: tk('Erro ao salvar'),
  conflict: tk('Conflito'),
};

export function CharacterPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [dto, setDto] = useState<CharacterDto | null>(null);
  const [sheet, setSheet] = useState<Sheet | null>(null);
  const [state, setState] = useState<SaveState>('saved');
  const [error, setError] = useState('');
  const [conflict, setConflict] = useState<CharacterDto | null>(null);
  const [showShare, setShowShare] = useState(false);
  const versionRef = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const load = useCallback(async () => {
    try {
      const d = await api<CharacterDto>('GET', `/characters/${id}`);
      versionRef.current = d.version;
      setDto(d);
      setSheet(d.data);
      setState('saved');
    } catch (e) {
      setError((e as Error).message);
    }
  }, [id]);

  useEffect(() => void load(), [load]);
  useFollowEdition(dto?.data.edition);
  useRememberTab('fichas', dto?.data.edition, !!error && !dto);

  // Sem alterações locais, busca atualizações a cada 10 s (mestre e jogador na mesma ficha).
  useEffect(() => {
    if (state !== 'saved') return;
    const t = setInterval(async () => {
      const d = await api<CharacterDto>('GET', `/characters/${id}`).catch(() => null);
      if (d && d.version !== versionRef.current) {
        versionRef.current = d.version;
        setDto(d);
        setSheet(d.data);
      }
    }, 10_000);
    return () => clearInterval(t);
  }, [id, state]);

  const save = useCallback(
    async (data: Sheet, version = versionRef.current) => {
      setState('saving');
      try {
        const d = await api<CharacterDto>('PUT', `/characters/${id}`, { version, data });
        versionRef.current = d.version;
        setDto(d);
        setState((s) => (s === 'saving' ? 'saved' : s));
      } catch (e) {
        if (e instanceof ApiError && e.status === 409) {
          setConflict(e.body.current);
          setState('conflict');
        } else {
          setError((e as Error).message);
          setState('error');
        }
      }
    },
    [id],
  );

  function onChange(next: Sheet) {
    setSheet(next);
    if (state === 'conflict') return;
    setState('pending');
    clearTimeout(timer.current);
    timer.current = setTimeout(() => save(next), 800);
  }

  if (error && !sheet) return <p className="error center">{error}</p>;
  if (!dto || !sheet) return <p className="center muted">{t('Carregando…')}</p>;
  const readOnly = dto.access === 'view';
  const levelGate = { gm: !!dto.gm, inCampaign: dto.campaignIds.length > 0 };

  return (
    <div>
      <div className="toolbar">
        <EditionTag edition={sheet.edition ?? '55'} />
        <span className="muted small">
          {t('Dono: {ownerName}', { ownerName: dto.ownerName })}
          {dto.access === 'edit' && ` · ${t('você edita como mestre')}`}
          {readOnly && ` · ${t('somente leitura')}`}
        </span>
        {!readOnly && <span className={`save-state ${state}`}>{t(SAVE_LABEL[state])}</span>}
        {!readOnly && totalLevel(sheet) < 20 && levelGate.gm && levelGate.inCampaign && (
          <span className="row" style={{ gap: 6 }}>
            <button
              onClick={() => onChange({ ...sheet, levelUps: Math.min(19, sheet.levelUps + 1) })}
              title={t('Libera o jogador para subir um nível')}
            >
              {sheet.levelUps
                ? t('⬆ Níveis liberados: {n}', { n: sheet.levelUps })
                : t('⬆ Liberar subir de nível')}
            </button>
            {sheet.levelUps > 0 && (
              <button
                className="link"
                onClick={() => onChange({ ...sheet, levelUps: sheet.levelUps - 1 })}
                title={t('Tira uma liberação')}
              >
                −
              </button>
            )}
          </span>
        )}
        {!readOnly && totalLevel(sheet) < 20 && canLevelUp(sheet, levelGate) && (
          <Link
            className="button primary"
            to={`/personagens/${id}/subir-nivel`}
            title={t('Escolhe a classe do novo nível, os PV, as características, os talentos e as magias novas')}
          >
            {t('⬆ Subir de nível')}
          </Link>
        )}
        {!readOnly && totalLevel(sheet) < 20 && !canLevelUp(sheet, levelGate) && (
          <button disabled title={t('O mestre da campanha libera o próximo nível.')}>
            {t('⬆ Aguardando o mestre liberar o nível')}
          </button>
        )}
        {!readOnly && (
          <Link
            className="button"
            to={`/personagens/${id}/editar`}
            title={t('Reabre o assistente de criação com as escolhas desta ficha')}
          >
            {t('✎ Editar escolhas')}
          </Link>
        )}
        {!readOnly && (
          <Link className="button" to={`/personagens/${id}/mercado`}>
            {t('🛒 Mercado')}
          </Link>
        )}
        <Link className="button" to={`/personagens/${id}/imprimir`} title={t('Ficha no formato de papel, para imprimir ou salvar em PDF')}>
          {t('🖨 Imprimir')}
        </Link>
        {dto.access === 'owner' && <button onClick={() => setShowShare(!showShare)}>{t('Compartilhar')}</button>}
        {dto.access === 'owner' && (
          <button
            className="danger"
            onClick={async () => {
              if (!confirm(t('Excluir a ficha de {name}? Isso não pode ser desfeito.', { name: sheet.name }))) return;
              await api('DELETE', `/characters/${id}`);
              navigate('/');
            }}
          >
            {t('Excluir')}
          </button>
        )}
      </div>

      {conflict && (
        <div className="banner">
          {t('Outra pessoa salvou esta ficha enquanto você editava.')}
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
              save(sheet, conflict.version);
            }}
          >
            {t('Manter as minhas')}
          </button>
        </div>
      )}

      {showShare && <SharePanel dto={dto} onChange={setDto} />}
      {error && <p className="error">{error}</p>}

      <RollSource source={sheet.name} campaignIds={dto?.campaignIds}>
        <CharacterSheet sheet={sheet} readOnly={readOnly} onChange={onChange} />
      </RollSource>
    </div>
  );
}

function SharePanel({ dto, onChange }: { dto: CharacterDto; onChange(d: CharacterDto): void }) {
  const [campaigns, setCampaigns] = useState<CampaignDto[]>([]);
  // Só campanhas da mesma edição da ficha.
  useEffect(
    () => void api<CampaignDto[]>('GET', '/campaigns').then((cs) => setCampaigns(cs.filter((c) => c.edition === (dto.data.edition ?? '55')))),
    [dto.data.edition],
  );
  const link = dto.shareToken ? `${location.origin}/s/${dto.shareToken}` : null;

  async function toggleCampaign(cid: string, on: boolean) {
    const campaignIds = on ? [...dto.campaignIds, cid] : dto.campaignIds.filter((c) => c !== cid);
    await api('PUT', `/characters/${dto.id}/campaigns`, { campaignIds });
    onChange({ ...dto, campaignIds });
  }

  return (
    <div className="card share">
      <h3>{t('Campanhas')}</h3>
      {campaigns.length ? (
        campaigns.map((c) => (
          <label key={c.id} className="inline">
            <input type="checkbox" checked={dto.campaignIds.includes(c.id)} onChange={(e) => toggleCampaign(c.id, e.target.checked)} />
            {c.name}
          </label>
        ))
      ) : (
        <p className="muted small">{t('Você não está em nenhuma campanha desta edição.')}</p>
      )}
      <p className="muted small">{t('O mestre da campanha vê e edita; os outros jogadores não veem a ficha.')}</p>
      <h3>{t('Link público (só leitura)')}</h3>
      {link ? (
        <div className="row">
          <input readOnly value={link} onFocus={(e) => e.target.select()} />
          <button onClick={() => navigator.clipboard.writeText(link)}>{t('Copiar')}</button>
          <button
            className="link"
            onClick={async () => {
              await api('DELETE', `/characters/${dto.id}/share-link`);
              onChange({ ...dto, shareToken: null });
            }}
          >
            {t('Revogar')}
          </button>
        </div>
      ) : (
        <button
          onClick={async () => {
            const { shareToken } = await api<{ shareToken: string }>('POST', `/characters/${dto.id}/share-link`);
            onChange({ ...dto, shareToken });
          }}
        >
          {t('Gerar link')}
        </button>
      )}
    </div>
  );
}
