import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  MONSTER_IMPORT_BATCH,
  import5etools,
  sizeLabel,
  type CampaignDto,
  type CatalogSources,
  type ImportResult,
} from '@dnd55/shared';
import { MonsterStatblock } from '../components/MonsterStatblock';
import { SectionHead } from '../components/ui';
import { api } from '../lib/api';
import { useEdition } from '../lib/edition';

type Mode = 'paste' | 'catalog';

export function ImportMonstersPage() {
  const navigate = useNavigate();
  const { edition } = useEdition();
  const [mode, setMode] = useState<Mode>('paste');
  const [catalog, setCatalog] = useState<CatalogSources | null>(null);
  const [campaigns, setCampaigns] = useState<CampaignDto[]>([]);
  const [text, setText] = useState('');
  const [book, setBook] = useState('');
  const [result, setResult] = useState<ImportResult | null>(null);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [preview, setPreview] = useState<number | null>(null);
  const [query, setQuery] = useState('');
  const [campaignId, setCampaignId] = useState('');
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  // Último JSON lido, para reconverter quando o ajuste pré-5.5 muda.
  const [input, setInput] = useState<unknown>(null);
  const [adjust, setAdjust] = useState(true);

  useEffect(() => {
    api<CatalogSources>('GET', '/catalog/monsters').then(setCatalog).catch(() => setCatalog({ available: false, sources: [] }));
    api<CampaignDto[]>('GET', '/campaigns').then((cs) => setCampaigns(cs.filter((c) => c.role === 'gm' && c.edition === edition)));
  }, [edition]);

  const convert = (raw: unknown, adj = adjust) =>
    import5etools(raw, { edition, adjustPre55: adj, published: catalog?.published });

  function show(raw: unknown, selectAll: boolean) {
    const r = convert(raw);
    setInput(raw);
    setResult(r);
    setSelected(new Set(selectAll ? r.monsters.map((_, i) => i) : []));
    setPreview(r.monsters.length ? 0 : null);
    setQuery('');
  }

  function parseText(raw: string) {
    setError('');
    try {
      show(JSON.parse(raw), true);
    } catch {
      setError('Não é um JSON válido. Copie o JSON do monstro no 5etools (ou envie o arquivo do bestiário).');
      setResult(null);
    }
  }

  async function onFiles(files: FileList | null) {
    if (!files?.length) return;
    setError('');
    // Junta vários arquivos numa lista só, para resolver _copy entre eles.
    const all: unknown[] = [];
    try {
      for (const f of Array.from(files)) {
        const json = JSON.parse(await f.text());
        all.push(...(Array.isArray(json) ? json : Array.isArray(json?.monster) ? json.monster : [json]));
      }
      show(all, true);
    } catch {
      setError('Um dos arquivos não é um JSON válido.');
    }
  }

  async function loadBook(id: string) {
    setBook(id);
    setResult(null);
    if (!id) return;
    setBusy('Carregando livro…');
    try {
      show(await api('GET', `/catalog/monsters/${encodeURIComponent(id)}`), false);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy('');
    }
  }

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (result?.monsters ?? []).map((m, i) => ({ m, i })).filter(({ m }) => !q || m.name.toLowerCase().includes(q));
  }, [result, query]);

  function toggle(i: number, on: boolean) {
    const next = new Set(selected);
    if (on) next.add(i);
    else next.delete(i);
    setSelected(next);
  }

  async function doImport() {
    const list = [...selected].sort((a, b) => a - b).map((i) => result!.monsters[i]);
    setError('');
    const ids: string[] = [];
    try {
      for (let start = 0; start < list.length; start += MONSTER_IMPORT_BATCH) {
        setBusy(`Importando ${Math.min(start + MONSTER_IMPORT_BATCH, list.length)} de ${list.length}…`);
        const res = await api<{ ids: string[] }>('POST', '/monsters/import', {
          monsters: list.slice(start, start + MONSTER_IMPORT_BATCH),
          campaignId: campaignId || null,
        });
        ids.push(...res.ids);
      }
      navigate(ids.length === 1 ? `/monstros/${ids[0]}` : '/monstros');
    } catch (e) {
      setError(`${(e as Error).message}${ids.length ? ` (${ids.length} já foram importados)` : ''}`);
    } finally {
      setBusy('');
    }
  }

  return (
    <>
      <div className="page-head">
        <div>
          <span className="eyebrow accent">Bestiário</span>
          <h1>Importar monstros</h1>
          <p className="muted">
            Formato JSON do 5etools: um monstro, uma lista ou um arquivo de bestiário. Os textos ficam no idioma original.
          </p>
        </div>
        <Link className="button" to="/monstros">
          Voltar ao bestiário
        </Link>
      </div>

      <div className="tabs">
        <button className={mode === 'paste' ? 'active' : ''} onClick={() => setMode('paste')}>
          Colar ou enviar arquivo
        </button>
        {catalog?.available && (
          <button className={mode === 'catalog' ? 'active' : ''} onClick={() => setMode('catalog')}>
            Catálogo 5etools
          </button>
        )}
      </div>

      {mode === 'paste' ? (
        <section className="card">
          <textarea
            rows={8}
            className="mono"
            placeholder='{"name": "Goblin Warrior", "source": "XMM", "size": ["S"], ...}'
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
          <div className="row wrap">
            <button className="primary" disabled={!text.trim()} onClick={() => parseText(text)}>
              Ler JSON
            </button>
            <span className="muted small">ou</span>
            <label className="button file-button">
              Enviar arquivos .json
              <input type="file" accept=".json,application/json" multiple onChange={(e) => onFiles(e.target.files)} />
            </label>
          </div>
          <p className="muted small">
            No 5e.tools, abra o monstro e use a opção de ver/copiar o JSON da ficha. Arquivos de homebrew no mesmo formato também
            funcionam.
          </p>
        </section>
      ) : (
        <section className="card">
          <label className="field">
            <span className="field-label">Livro</span>
            <select value={book} onChange={(e) => loadBook(e.target.value)}>
              <option value="">Escolha um livro…</option>
              {catalog!.sources.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.id}
                </option>
              ))}
            </select>
          </label>
        </section>
      )}

      {busy && <p className="muted">{busy}</p>}
      {error && <p className="error">{error}</p>}

      {result && (
        <div className="import-layout">
          <section className="card">
            <SectionHead
              icon="📥"
              title={`${result.monsters.length} monstros encontrados`}
              hint={`${selected.size} selecionados${result.errors.length ? ` · ${result.errors.length} com erro` : ''}`}
            />
            {edition === '55' && (
            <label className="row small">
              <input
                type="checkbox"
                checked={adjust}
                onChange={(e) => {
                  setAdjust(e.target.checked);
                  if (input !== null) setResult(convert(input, e.target.checked));
                }}
              />
              <span>
                Ajustar monstros pré-5.5 para personagens 5.5: ND 5 a 10 ganham +1 em ataques, CDs e dano; ND 11 a 16, +3 em
                ataques e CDs e um dado extra de dano.
                {adjust && ` ${result.adjusted} ${result.adjusted === 1 ? 'ajustado' : 'ajustados'}.`}
              </span>
            </label>
            )}
            {result.errors.map((e, i) => (
              <p key={i} className="error small">
                {e.name && <strong>{e.name}: </strong>}
                {e.error}
              </p>
            ))}
            {result.monsters.length > 0 && (
              <>
                <div className="row wrap">
                  <input className="grow" placeholder="Filtrar por nome" value={query} onChange={(e) => setQuery(e.target.value)} />
                  <button onClick={() => setSelected(new Set([...selected, ...visible.map((v) => v.i)]))}>Marcar visíveis</button>
                  <button onClick={() => setSelected(new Set())}>Limpar</button>
                </div>
                <ul className="import-list">
                  {visible.slice(0, 300).map(({ m, i }) => {
                    const warns = result.warnings.filter((w) => w.name === m.name);
                    return (
                      <li key={i} className={preview === i ? 'on' : ''}>
                        <input type="checkbox" checked={selected.has(i)} onChange={(e) => toggle(i, e.target.checked)} />
                        <button className="ghost grow" onClick={() => setPreview(i)}>
                          <strong>{m.name}</strong>
                          <span className="muted small">
                            {sizeLabel(m)} {m.type} · ND {m.cr}
                            {m.origin.source && ` · ${m.origin.source}`}
                          </span>
                          {warns.map((w, j) => (
                            <span key={j} className="small gold-text">
                              {w.warning}
                            </span>
                          ))}
                        </button>
                      </li>
                    );
                  })}
                </ul>
                {visible.length > 300 && <p className="muted small">Mostrando 300 de {visible.length}; use o filtro.</p>}
                <div className="row wrap import-actions">
                  <select value={campaignId} onChange={(e) => setCampaignId(e.target.value)}>
                    <option value="">Sem campanha</option>
                    {campaigns.map((c) => (
                      <option key={c.id} value={c.id}>
                        Campanha: {c.name}
                      </option>
                    ))}
                  </select>
                  <button className="primary" disabled={!selected.size || !!busy} onClick={doImport}>
                    Importar {selected.size} {selected.size === 1 ? 'monstro' : 'monstros'}
                  </button>
                </div>
              </>
            )}
          </section>
          {preview !== null && result.monsters[preview] && (
            <aside className="import-preview">
              <span className="eyebrow">Prévia</span>
              <MonsterStatblock monster={result.monsters[preview]} />
            </aside>
          )}
        </div>
      )}
    </>
  );
}
