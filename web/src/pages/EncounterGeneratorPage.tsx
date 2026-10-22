import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  CREATURE_TYPES,
  CR_VALUES,
  DIFFICULTY_HINT,
  DIFFICULTY_LABEL,
  DIFFICULTY_LEVELS,
  ENCOUNTER_SHAPES,
  crXp,
  defaultMaxCr,
  encounterDifficulty,
  generateEncounters,
  type CampaignDto,
  type CreatureType,
  type EncounterAction,
  type EncounterDto,
  type EncounterShape,
  type GeneratedEncounter,
  type GeneratorDifficulty,
  type GeneratorOutput,
  type MonsterCandidate,
  type MonsterSummary,
} from '@dnd55/shared';
import { api } from '../lib/api';

interface PartyRow {
  count: number;
  level: number;
}

const fmt = (n: number) => n.toLocaleString('pt-BR');
const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, Math.trunc(n) || lo));

// Agrupa os níveis das fichas em linhas "3 personagens de nível 4".
function rowsFromLevels(levels: number[]): PartyRow[] {
  const by = new Map<number, number>();
  for (const l of levels) by.set(l, (by.get(l) ?? 0) + 1);
  return [...by].sort(([a], [b]) => a - b).map(([level, count]) => ({ level, count }));
}

const encounterName = (g: GeneratedEncounter) =>
  g.monsters
    .map((x) => (x.count > 1 ? `${x.count} ${x.monster.name}` : x.monster.name))
    .join(', ')
    .slice(0, 80);

// Gerador de encontros: o mestre descreve o grupo, a dificuldade e que tipo de
// monstro quer; o gerador monta opções dentro do orçamento de XP de 2024.
export function EncounterGeneratorPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [campaigns, setCampaigns] = useState<CampaignDto[]>([]);
  const [campaignId, setCampaignId] = useState(params.get('campanha') ?? '');
  const [party, setParty] = useState<PartyRow[]>([{ count: 4, level: 3 }]);
  const [difficulty, setDifficulty] = useState<GeneratorDifficulty>('moderate');
  const [shape, setShape] = useState<EncounterShape>('any');
  const [maxMonsters, setMaxMonsters] = useState(8);
  const [minCr, setMinCr] = useState('');
  const [maxCr, setMaxCr] = useState('');
  const [types, setTypes] = useState<CreatureType[]>([]);
  const [required, setRequired] = useState<string[]>([]);
  const [query, setQuery] = useState('');
  const [bestiary, setBestiary] = useState<MonsterSummary[] | null>(null);
  const [out, setOut] = useState<GeneratorOutput | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    api<CampaignDto[]>('GET', '/campaigns').then((cs) => setCampaigns(cs.filter((c) => c.role === 'gm')));
    api<MonsterSummary[]>('GET', '/monsters').then(setBestiary);
  }, []);

  // Com uma campanha, o grupo vem das fichas dela.
  const campaign = campaigns.find((c) => c.id === campaignId);
  useEffect(() => {
    if (campaign?.characters.length) setParty(rowsFromLevels(campaign.characters.map((c) => c.level)));
  }, [campaign]);

  const levels = party.flatMap((r) => Array.from({ length: r.count }, () => r.level));
  const budget = encounterDifficulty(levels, []).budget;
  const candidates = useMemo<MonsterCandidate[]>(
    () => (bestiary ?? []).map((m) => ({ id: m.id, name: m.name, cr: m.cr, type: m.type, source: m.source })),
    [bestiary],
  );
  const autoMax = defaultMaxCr(levels, difficulty);

  function generate() {
    setOut(
      generateEncounters(candidates, {
        levels,
        difficulty,
        shape,
        maxMonsters,
        minCr: minCr || undefined,
        maxCr: maxCr || undefined,
        types,
        required,
      }),
    );
    // No celular os resultados ficam abaixo do formulário.
    requestAnimationFrame(() => {
      if (window.matchMedia('(max-width: 900px)').matches) {
        document.querySelector('.generator-results')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    });
  }

  async function createCombat(g: GeneratedEncounter) {
    if (!campaignId) return setError('Escolha a campanha onde o combate vai acontecer.');
    setBusy(true);
    setError('');
    try {
      const enc = await api<EncounterDto>('POST', `/campaigns/${campaignId}/encounters`, { name: encounterName(g) });
      const add: EncounterAction = {
        type: 'add',
        combatants: g.monsters.map((x) => ({ kind: 'monster', monsterId: x.monster.id, count: x.count, hpMode: 'average', hidden: false })),
      };
      await api('POST', `/encounters/${enc.id}/actions`, add);
      navigate(`/combates/${enc.id}`);
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }

  const q = query.trim().toLowerCase();
  const matches = q ? candidates.filter((m) => m.name.toLowerCase().includes(q) && !required.includes(m.id)).slice(0, 8) : [];
  const toggleType = (t: CreatureType) => setTypes(types.includes(t) ? types.filter((x) => x !== t) : [...types, t]);

  return (
    <>
      <div className="page-head">
        <div>
          <span className="eyebrow accent">Mestre</span>
          <h1>Gerar encontro</h1>
          <p className="muted">Diga quem vai lutar e o quanto deve doer; o gerador monta opções pelo orçamento de XP de 2024.</p>
        </div>
      </div>

      <div className="generator-layout">
        <div>
          <section className="card">
            <h2>Grupo</h2>
            <label className="field">
              <span className="field-label">Campanha</span>
              <select value={campaignId} onChange={(e) => setCampaignId(e.target.value)}>
                <option value="">Nenhuma (só simular)</option>
                {campaigns.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
            {campaign && !campaign.characters.length && (
              <p className="muted small">Esta campanha ainda não tem fichas; informe o grupo abaixo.</p>
            )}
            <ul className="party-rows">
              {party.map((r, i) => (
                <li key={i} className="row">
                  <input
                    type="number"
                    min={1}
                    max={12}
                    value={r.count}
                    aria-label="Quantidade de personagens"
                    onChange={(e) => setParty(party.map((x, j) => (j === i ? { ...x, count: clamp(Number(e.target.value), 1, 12) } : x)))}
                  />
                  <span className="muted">{r.count === 1 ? 'personagem' : 'personagens'} de nível</span>
                  <input
                    type="number"
                    min={1}
                    max={20}
                    value={r.level}
                    aria-label="Nível"
                    onChange={(e) => setParty(party.map((x, j) => (j === i ? { ...x, level: clamp(Number(e.target.value), 1, 20) } : x)))}
                  />
                  {party.length > 1 && (
                    <button className="link" onClick={() => setParty(party.filter((_, j) => j !== i))}>
                      Remover
                    </button>
                  )}
                </li>
              ))}
            </ul>
            <button className="link" onClick={() => setParty([...party, { count: 1, level: party.at(-1)?.level ?? 1 }])}>
              + Outro nível
            </button>

            <h2>Dificuldade</h2>
            <div className="difficulty-pick">
              {DIFFICULTY_LEVELS.map((d) => (
                <button key={d} className={`pill ${difficulty === d ? 'on' : ''}`} title={DIFFICULTY_HINT[d]} onClick={() => setDifficulty(d)}>
                  <strong>{DIFFICULTY_LABEL[d]}</strong>
                  <span>até {fmt(budget[d])} XP</span>
                </button>
              ))}
            </div>
            <p className="muted small">{DIFFICULTY_HINT[difficulty]}</p>
          </section>

          <section className="card">
            <h2>Monstros</h2>
            {bestiary && !bestiary.length && (
              <div className="callout">
                Seu bestiário está vazio. <Link to="/monstros/importar">Importe monstros do 5etools</Link> ou crie alguns para o
                gerador ter de onde escolher.
              </div>
            )}
            <div className="fields">
              <label className="field">
                <span className="field-label">Formato</span>
                <select value={shape} onChange={(e) => setShape(e.target.value as EncounterShape)}>
                  {Object.entries(ENCOUNTER_SHAPES).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                <span className="field-label">Máx. de monstros</span>
                <input type="number" min={1} max={20} value={maxMonsters} onChange={(e) => setMaxMonsters(clamp(Number(e.target.value), 1, 20))} />
              </label>
              <label className="field">
                <span className="field-label">ND mínimo</span>
                <select value={minCr} onChange={(e) => setMinCr(e.target.value)}>
                  <option value="">Qualquer</option>
                  {CR_VALUES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                <span className="field-label">ND máximo</span>
                <select value={maxCr} onChange={(e) => setMaxCr(e.target.value)}>
                  <option value="">Automático ({autoMax})</option>
                  {CR_VALUES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <span className="field-label">Tipos de criatura</span>
            <div className="chips">
              {(Object.entries(CREATURE_TYPES) as [CreatureType, string][]).map(([k, v]) => (
                <button key={k} type="button" className={`chip ${types.includes(k) ? 'on' : ''}`} onClick={() => toggleType(k)}>
                  {v}
                </button>
              ))}
            </div>

            <span className="field-label">Monstros que devem aparecer</span>
            <p className="muted small">O gerador decide quantos de cada para fechar a dificuldade. Sem nenhum, ele escolhe pelos filtros.</p>
            <div className="chips">
              {required.map((id) => {
                const m = candidates.find((c) => c.id === id);
                return (
                  <button key={id} type="button" className="chip on" onClick={() => setRequired(required.filter((x) => x !== id))} title="Tirar">
                    {m?.name ?? id} ✕
                  </button>
                );
              })}
            </div>
            <input className="full" placeholder="Buscar no bestiário para incluir" value={query} onChange={(e) => setQuery(e.target.value)} />
            {matches.length > 0 && (
              <ul className="pick-list">
                {matches.map((m) => (
                  <li key={m.id}>
                    <button
                      type="button"
                      onClick={() => {
                        setRequired([...required, m.id]);
                        setQuery('');
                      }}
                    >
                      <strong>{m.name}</strong>
                      <span className="muted small">
                        ND {m.cr} · {fmt(crXp(m.cr))} XP
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}

            <div className="row">
              <button className="primary cta" onClick={generate} disabled={!candidates.length}>
                {out ? 'Gerar de novo' : 'Gerar encontros'}
              </button>
            </div>
          </section>
        </div>

        <aside className="generator-results">
          {error && <p className="error">{error}</p>}
          {!out && (
            <div className="empty-state">
              Ajuste o grupo e os monstros e clique em <strong>Gerar encontros</strong>. Você recebe três opções para escolher.
            </div>
          )}
          {out?.message && <div className="callout">{out.message}</div>}
          {out?.options.map((g, i) => (
            <section key={i} className="card generated">
              <div className="row between">
                <span className={`badge diff-${g.result.difficulty}`}>{DIFFICULTY_LABEL[g.result.difficulty]}</span>
                <span className="muted small">
                  {fmt(g.result.xp)} de {fmt(g.target)} XP
                </span>
              </div>
              <div className="budget-bar">
                <div style={{ width: `${Math.min(100, (g.result.xp / g.target) * 100)}%` }} />
              </div>
              <ul className="generated-list">
                {g.monsters.map((x) => (
                  <li key={x.monster.id}>
                    <strong className="count">{x.count}×</strong>
                    <Link to={`/monstros/${x.monster.id}`}>{x.monster.name}</Link>
                    <span className="muted small">
                      ND {x.monster.cr} · {fmt(crXp(x.monster.cr) * x.count)} XP
                    </span>
                  </li>
                ))}
              </ul>
              <button className="primary" disabled={busy || !campaignId} onClick={() => createCombat(g)}>
                {campaignId ? 'Criar combate com este' : 'Escolha uma campanha para criar o combate'}
              </button>
            </section>
          ))}
          {out && out.pool > 0 && <p className="muted small">{out.pool} monstros do bestiário passaram nos filtros.</p>}
        </aside>
      </div>
    </>
  );
}
