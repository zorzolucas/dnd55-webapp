import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  MAP_KINDS,
  generateMap,
  newMapDoc,
  playerView,
  randomSeed,
  type CampaignDto,
  type MapDoc,
  type MapDto,
  type MapKind,
  type MapSize,
  type MapSummary,
} from '@dnd55/shared';
import { MapSvg, downloadPng } from '../components/MapSvg';
import { api, ApiError } from '../lib/api';
import { t, tk } from '../lib/i18n';

export const MAP_KIND_LABEL: Record<MapKind, string> = {
  dungeon: tk('Masmorra'),
  cave: tk('Caverna'),
  wilderness: tk('Ermos'),
};
const MAP_SIZE_LABEL: Record<MapSize, string> = {
  small: tk('Pequeno (30 × 20)'),
  medium: tk('Médio (40 × 28)'),
  large: tk('Grande (56 × 40)'),
};
const DENSITY_LABEL = [tk('Pouca'), tk('Média'), tk('Muita')];

// Lista dos mapas salvos (do mestre e das campanhas em que ele mestra).
export function MapsPage() {
  const [maps, setMaps] = useState<MapSummary[] | null>(null);
  useEffect(() => void api<MapSummary[]>('GET', '/maps').then(setMaps), []);
  return (
    <>
      <div className="page-head">
        <div>
          <span className="eyebrow accent">{t('Ferramenta do mestre')}</span>
          <h1>{t('Mapas')}</h1>
          <p className="muted">
            {t(
              'Masmorras, cavernas e ermos gerados em grade (1 quadrado = 1,5 m), prontos para imprimir ou usar no VTT.',
            )}
          </p>
        </div>
        <Link className="button primary" to="/mapas/novo">
          {t('+ Gerar mapa')}
        </Link>
      </div>
      <section className="card">
        {!maps ? (
          <p className="muted">{t('Carregando…')}</p>
        ) : maps.length ? (
          <ul className="list">
            {maps.map((m) => (
              <li key={m.id}>
                <Link to={`/mapas/${m.id}`}>
                  <strong>{m.name}</strong>
                  <span className="muted small">
                    {t(MAP_KIND_LABEL[m.kind])}
                    {m.campaignName && ` · ${m.campaignName}`}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <div className="empty-state">{t('Nenhum mapa salvo ainda.')}</div>
        )}
      </section>
    </>
  );
}

// Gerador e editor de um mapa: /mapas/novo (?campanha=) ou /mapas/:id.
export function MapPage() {
  const { id } = useParams();
  const isNew = !id || id === 'novo';
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const svgRef = useRef<SVGSVGElement>(null);
  const [saved, setSaved] = useState<MapDto | null>(null);
  const [doc, setDoc] = useState<MapDoc | null>(isNew ? newMapDoc(randomSeed()) : null);
  const [name, setName] = useState('');
  const [campaignId, setCampaignId] = useState<string | null>(params.get('campanha'));
  const [campaigns, setCampaigns] = useState<CampaignDto[]>([]);
  const [gm, setGm] = useState(true);
  const [grid, setGrid] = useState(true);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    api<CampaignDto[]>('GET', '/campaigns').then((cs) => setCampaigns(cs.filter((c) => c.role === 'gm')));
    if (!isNew)
      api<MapDto>('GET', `/maps/${id}`)
        .then((m) => {
          setSaved(m);
          setDoc(m.data);
          setName(m.name);
          setCampaignId(m.campaignId);
        })
        .catch((e) => setError(e.message));
  }, [id]);

  const map = useMemo(() => (doc ? generateMap(doc) : null), [doc && JSON.stringify({ ...doc, notes: {} })]);
  if (error) return <p className="error center">{error}</p>;
  if (!doc || !map) return <p className="center muted">{t('Carregando…')}</p>;
  const shown = gm ? map : playerView(map);
  const set = (patch: Partial<MapDoc>) => setDoc({ ...doc, ...patch });
  const dirty =
    !saved ||
    saved.name !== name ||
    saved.campaignId !== campaignId ||
    JSON.stringify(saved.data) !== JSON.stringify(doc);
  const title = name.trim() || t('Mapa sem nome');

  async function save() {
    setMsg('');
    const body = { name: title, campaignId, data: doc };
    try {
      if (saved) {
        const m = await api<MapDto>('PUT', `/maps/${saved.id}`, { ...body, version: saved.version });
        setSaved(m);
        setName(m.name);
        setMsg(t('Salvo.'));
      } else {
        const m = await api<MapDto>('POST', '/maps', body);
        navigate(`/mapas/${m.id}`, { replace: true });
      }
    } catch (e) {
      if (e instanceof ApiError && e.status === 409) {
        setSaved(e.body.current);
        setDoc(e.body.current.data);
        setName(e.body.current.name);
        setMsg(t('O mapa foi alterado em outro lugar. Recarreguei a versão mais nova; refaça a sua mudança.'));
      } else setMsg((e as Error).message);
    }
  }

  async function remove() {
    if (!window.confirm(t('Excluir este mapa? Não dá para desfazer.'))) return;
    await api('DELETE', `/maps/${saved!.id}`);
    navigate('/mapas');
  }

  const notes = map.areas.filter((a) => doc.notes[a.n]?.trim());

  return (
    <>
      <div className="page-head no-print">
        <div>
          <span className="eyebrow accent">
            <Link to="/mapas">{t('Mapas')}</Link>
          </span>
          <h1>{isNew ? t('Gerar mapa') : title}</h1>
        </div>
        <div className="row wrap">
          <button className="primary" disabled={!dirty} onClick={save}>
            {saved ? t('Salvar') : t('Salvar mapa')}
          </button>
          <button onClick={() => downloadPng(svgRef.current!, `${title}${gm ? '' : ` (${t('jogadores')})`}.png`)}>
            {t('Baixar PNG')}
          </button>
          <button onClick={() => window.print()}>{t('Imprimir')}</button>
          {saved && (
            <button className="link danger" onClick={remove}>
              {t('Excluir')}
            </button>
          )}
        </div>
      </div>
      {msg && <p className="muted no-print">{msg}</p>}
      <div className="map-layout">
        <aside className="card no-print map-controls">
          <label>
            <span className="field-label">{t('Nome')}</span>
            <input
              value={name}
              maxLength={120}
              placeholder={t('Ex.: Covil dos goblins')}
              onChange={(e) => setName(e.target.value)}
            />
          </label>
          <label>
            <span className="field-label">{t('Campanha')}</span>
            <select value={campaignId ?? ''} onChange={(e) => setCampaignId(e.target.value || null)}>
              <option value="">{t('Nenhuma')}</option>
              {campaigns.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
          <div className="map-kinds">
            {MAP_KINDS.map((k) => (
              <button key={k} className={doc.kind === k ? 'primary' : ''} onClick={() => set({ kind: k })}>
                {t(MAP_KIND_LABEL[k])}
              </button>
            ))}
          </div>
          <label>
            <span className="field-label">{t('Tamanho')}</span>
            <select value={doc.size} onChange={(e) => set({ size: e.target.value as MapSize })}>
              {(Object.keys(MAP_SIZE_LABEL) as MapSize[]).map((s) => (
                <option key={s} value={s}>
                  {t(MAP_SIZE_LABEL[s])}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span className="field-label">
              {doc.kind === 'dungeon' ? t('Salas: {n}', { n: doc.rooms }) : t('Áreas numeradas: {n}', { n: doc.rooms })}
            </span>
            <input
              type="range"
              min={3}
              max={20}
              value={doc.rooms}
              onChange={(e) => set({ rooms: Number(e.target.value) })}
            />
          </label>
          {doc.kind !== 'dungeon' && (
            <label>
              <span className="field-label">
                {doc.kind === 'cave'
                  ? t('Rocha: {level}', { level: t(DENSITY_LABEL[doc.density - 1]) })
                  : t('Mata e pedras: {level}', { level: t(DENSITY_LABEL[doc.density - 1]) })}
              </span>
              <input
                type="range"
                min={1}
                max={3}
                value={doc.density}
                onChange={(e) => set({ density: Number(e.target.value) })}
              />
            </label>
          )}
          <label className="check-row">
            <input type="checkbox" checked={doc.secrets} onChange={(e) => set({ secrets: e.target.checked })} />
            {t('Portas secretas e armadilhas')}
          </label>
          <div className="row">
            <label className="grow">
              <span className="field-label">{t('Semente')}</span>
              <input
                value={doc.seed}
                maxLength={40}
                onChange={(e) => e.target.value && set({ seed: e.target.value })}
              />
            </label>
            <button className="map-reroll" onClick={() => set({ seed: randomSeed(), notes: {} })}>
              {t('Outro mapa')}
            </button>
          </div>
          <p className="muted small">{t('A mesma semente e as mesmas opções geram sempre o mesmo mapa.')}</p>
          <div className="row wrap">
            <label className="check-row">
              <input type="checkbox" checked={gm} onChange={(e) => setGm(e.target.checked)} />
              {t('Versão do mestre')}
            </label>
            <label className="check-row">
              <input type="checkbox" checked={grid} onChange={(e) => setGrid(e.target.checked)} />
              {t('Grade')}
            </label>
          </div>
          <p className="muted small">
            {t('Na versão dos jogadores, portas secretas viram parede e as armadilhas somem.')}
          </p>
        </aside>
        <section className="map-main">
          <h2 className="print-only">{title}</h2>
          <div className="map-frame">
            <MapSvg ref={svgRef} map={shown} outdoor={doc.kind === 'wilderness'} grid={grid} gm={gm} />
          </div>
          <div className="map-legend no-print small muted">
            <span>
              <i className="sw door" /> {t('porta')}
            </span>
            {gm && (
              <>
                <span>
                  <i className="sw secret" /> {t('porta secreta')}
                </span>
                <span>
                  <i className="sw trap" /> {t('armadilha')}
                </span>
              </>
            )}
            <span>{t('1 quadrado = 1,5 m')}</span>
          </div>
          {gm && (
            <section className="card map-notes">
              <h2>{t('Notas das áreas')}</h2>
              <div className="no-print">
                {map.areas.map((a) => (
                  <label key={a.n} className="map-note">
                    <span className="field-label">{t('Área {n}', { n: a.n })}</span>
                    <textarea
                      rows={2}
                      maxLength={2000}
                      value={doc.notes[a.n] ?? ''}
                      placeholder={t('O que há aqui: criaturas, tesouro, armadilha…')}
                      onChange={(e) => set({ notes: { ...doc.notes, [a.n]: e.target.value } })}
                    />
                  </label>
                ))}
              </div>
              <ol className="print-only map-print-notes">
                {notes.map((a) => (
                  <li key={a.n} value={a.n}>
                    {doc.notes[a.n]}
                  </li>
                ))}
              </ol>
            </section>
          )}
        </section>
      </div>
    </>
  );
}

// Recria a página ao trocar de mapa (ou de /mapas/novo para o mapa salvo).
export function MapRoute() {
  const { id } = useParams();
  return <MapPage key={id} />;
}
