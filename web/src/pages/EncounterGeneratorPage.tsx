import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  CREATURE_TYPES,
  CR_VALUES,
  DIFFICULTY_HINT,
  DIFFICULTY_HINT_2014,
  difficultyLabel,
  difficultyLevels,
  DEFAULT_EDITION_FILTER,
  EDITION_FILTERS,
  ENCOUNTER_SHAPES,
  ENVIRONMENT_NAMES,
  crXp,
  defaultMaxCr,
  editionVisible,
  encounterDifficulty,
  generateEncounters,
  monsterKey,
  type CampaignDto,
  type CatalogMonster,
  type CreatureType,
  type EditionFilter,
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
import { useEdition, useFollowEdition } from '../lib/edition';
import { addCatalogMonsters, loadMonsterCatalog } from '../lib/monsterCatalog';

type Source = 'bestiary' | 'catalog';
// Candidatos do catálogo levam este prefixo no id, para não confundir com o bestiário.
const CATALOG = 'cat:';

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
// monstro quer; o gerador monta opções dentro do orçamento de XP da edição (DMG 2024,
// ou limiares e multiplicador do DMG 2014).
export function EncounterGeneratorPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { edition } = useEdition();
  const [allCampaigns, setCampaigns] = useState<CampaignDto[]>([]);
  const [allBestiary, setBestiary] = useState<MonsterSummary[] | null>(null);
  // Campanhas e bestiário da edição em uso.
  const campaigns = useMemo(() => allCampaigns.filter((c) => c.edition === edition), [allCampaigns, edition]);
  const bestiary = useMemo(() => allBestiary && allBestiary.filter((m) => m.edition === edition), [allBestiary, edition]);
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
  const [catalog, setCatalog] = useState<CatalogMonster[] | null>(null);
  const [source, setSource] = useState<Source>('bestiary');
  const [chosenFilter, setEditionFilter] = useState<EditionFilter>(DEFAULT_EDITION_FILTER[edition]);
  const editionFilter = EDITION_FILTERS[edition].some(([k]) => k === chosenFilter) ? chosenFilter : DEFAULT_EDITION_FILTER[edition];
  const [environments, setEnvironments] = useState<string[]>([]);
  const [npcs, setNpcs] = useState(false);
  const [out, setOut] = useState<GeneratorOutput | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    api<CampaignDto[]>('GET', '/campaigns').then((cs) => setCampaigns(cs.filter((c) => c.role === 'gm')));
    api<MonsterSummary[]>('GET', '/monsters').then(setBestiary);
    // Com o catálogo do 5etools disponível, ele vira a fonte padrão (bem maior que o bestiário).
    loadMonsterCatalog()
      .then((idx) => {
        if (!idx.available) return;
        setCatalog(idx.monsters);
        setSource('catalog');
      })
      .catch(() => {});
  }, []);

  // Com uma campanha, o grupo vem das fichas dela (e a edição também).
  const campaign = allCampaigns.find((c) => c.id === campaignId);
  useFollowEdition(campaign?.edition);
  // Trocou a edição no topo: a campanha de outra edição sai da escolha.
  useEffect(() => {
    if (campaign && campaign.edition !== edition) setCampaignId('');
  }, [edition]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (campaign?.characters.length) setParty(rowsFromLevels(campaign.characters.map((c) => c.level)));
  }, [campaign]);

  const levels = party.flatMap((r) => Array.from({ length: r.count }, () => r.level));
  const partyXp = encounterDifficulty(levels, [], edition);
  const budget = partyXp.budget;
  const hint = (d: GeneratorDifficulty) => (edition === '2014' ? DIFFICULTY_HINT_2014[d] : DIFFICULTY_HINT[d]) ?? '';
  // Na 2014 "Baixa" não existe: vira Fácil.
  useEffect(() => {
    if (!difficultyLevels(edition).includes(difficulty)) setDifficulty('easy');
  }, [edition, difficulty]);
  const candidates = useMemo<MonsterCandidate[]>(
    () =>
      source === 'catalog'
        ? (catalog ?? [])
            // Invocações têm PV que dependem de quem conjura; fora do sorteio.
            .filter((m) => !m.summon && (npcs || !m.npc) && m.crNum >= 0 && editionVisible(m, editionFilter))
            .map((m) => ({
              id: CATALOG + monsterKey(m),
              name: m.name,
              cr: m.cr,
              type: m.type,
              source: m.source,
              environments: m.environments,
              is55: m.edition !== 'legacy',
            }))
        : (bestiary ?? []).map((m) => ({ id: m.id, name: m.name, cr: m.cr, type: m.type, source: m.source })),
    [source, catalog, bestiary, editionFilter, npcs],
  );
  const autoMax = defaultMaxCr(levels, difficulty);

  function generate() {
    setOut(
      generateEncounters(candidates, {
        levels,
        edition,
        difficulty,
        shape,
        maxMonsters,
        minCr: minCr || undefined,
        maxCr: maxCr || undefined,
        types,
        environments: source === 'catalog' ? environments : [],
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

  // Monstros do catálogo entram no bestiário (convertidos e ajustados se pré-5.5);
  // os que já foram importados antes são reaproveitados.
  async function bestiaryIds(g: GeneratedEncounter): Promise<string[]> {
    const ids = g.monsters.map((x) => {
      if (!x.monster.id.startsWith(CATALOG)) return x.monster.id;
      const known = bestiary?.find((b) => b.origin === 'import' && b.name === x.monster.name && b.source === x.monster.source);
      return known?.id ?? null;
    });
    const missing = g.monsters.filter((_, i) => ids[i] === null).map((x) => ({ name: x.monster.name, source: x.monster.source! }));
    if (missing.length) {
      const created = await addCatalogMonsters(missing, { edition, campaignId });
      for (let i = 0, j = 0; i < ids.length; i++) if (ids[i] === null) ids[i] = created[j++];
    }
    return ids as string[];
  }

  async function createCombat(g: GeneratedEncounter) {
    if (!campaignId) return setError('Escolha a campanha onde o combate vai acontecer.');
    setBusy(true);
    setError('');
    try {
      const enc = await api<EncounterDto>('POST', `/campaigns/${campaignId}/encounters`, { name: encounterName(g) });
      const ids = await bestiaryIds(g);
      const add: EncounterAction = {
        type: 'add',
        combatants: g.monsters.map((x, i) => ({ kind: 'monster', monsterId: ids[i], count: x.count, hpMode: 'average', hidden: false })),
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
  const toggleEnv = (e: string) => setEnvironments(environments.includes(e) ? environments.filter((x) => x !== e) : [...environments, e]);
  const sourceName = source === 'catalog' ? 'catálogo do 5etools' : 'bestiário';

  return (
    <>
      <div className="page-head">
        <div>
          <span className="eyebrow accent">Mestre</span>
          <h1>Gerar encontro</h1>
          <p className="muted">
            Diga quem vai lutar e o quanto deve doer; o gerador monta opções pelo{' '}
            {edition === '2014' ? 'XP ajustado do DMG 2014 (com o multiplicador pela quantidade de monstros)' : 'orçamento de XP de 2024'}.
          </p>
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
              {difficultyLevels(edition).map((d) => (
                <button key={d} className={`pill ${difficulty === d ? 'on' : ''}`} title={hint(d)} onClick={() => setDifficulty(d)}>
                  <strong>{difficultyLabel(d, edition)}</strong>
                  <span>{partyXp.thresholds ? `a partir de ${fmt(partyXp.thresholds[d])}` : `até ${fmt(budget[d])}`} XP</span>
                </button>
              ))}
            </div>
            <p className="muted small">{hint(difficulty)}</p>
          </section>

          <section className="card">
            <h2>Monstros</h2>
            {catalog && (
              <div className="pills">
                <button
                  className={`pill ${source === 'catalog' ? 'on' : ''}`}
                  onClick={() => {
                    setSource('catalog');
                    setRequired([]);
                  }}
                >
                  Catálogo do 5etools
                </button>
                <button
                  className={`pill ${source === 'bestiary' ? 'on' : ''}`}
                  onClick={() => {
                    setSource('bestiary');
                    setRequired([]);
                  }}
                >
                  Meu bestiário
                </button>
              </div>
            )}
            {source === 'bestiary' && bestiary && !bestiary.length && (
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

            {source === 'catalog' && (
              <>
                <label className="field">
                  <span className="field-label">Edição</span>
                  <select value={editionFilter} onChange={(e) => setEditionFilter(e.target.value as EditionFilter)}>
                    {EDITION_FILTERS[edition].map(([k, label, hint]) => (
                      <option key={k} value={k} title={hint}>
                        {label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="inline">
                  <input type="checkbox" checked={npcs} onChange={(e) => setNpcs(e.target.checked)} /> Incluir PdMs com nome (Strahd, Maude…)
                </label>
                <span className="field-label">Ambiente</span>
                <div className="chips">
                  {Object.entries(ENVIRONMENT_NAMES)
                    .filter(([k]) => k !== 'any')
                    .map(([k, v]) => (
                      <button key={k} type="button" className={`chip ${environments.includes(k) ? 'on' : ''}`} onClick={() => toggleEnv(k)}>
                        {v}
                      </button>
                    ))}
                </div>
              </>
            )}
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
            <input className="full" placeholder={`Buscar no ${sourceName} para incluir`} value={query} onChange={(e) => setQuery(e.target.value)} />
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
                        ND {m.cr} · {fmt(crXp(m.cr))} XP{m.source && source === 'catalog' ? ` · ${m.source}` : ''}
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
                <span className={`badge diff-${g.result.difficulty}`}>{difficultyLabel(g.result.difficulty, edition)}</span>
                <span className="muted small">
                  {fmt(g.result.xp)} de {fmt(g.target)} XP
                  {g.result.multiplier !== undefined && ` (ajustado: ${fmt(g.result.rawXp!)} × ${g.result.multiplier.toLocaleString('pt-BR')})`}
                </span>
              </div>
              <div className="budget-bar">
                <div style={{ width: `${Math.min(100, (g.result.xp / g.target) * 100)}%` }} />
              </div>
              <ul className="generated-list">
                {g.monsters.map((x) => (
                  <li key={x.monster.id}>
                    <strong className="count">{x.count}×</strong>
                    {x.monster.id.startsWith(CATALOG) ? (
                      <span className="name">
                        {x.monster.name} <span className="tag">{x.monster.source}</span>
                      </span>
                    ) : (
                      <Link to={`/monstros/${x.monster.id}`}>{x.monster.name}</Link>
                    )}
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
          {out && out.pool > 0 && <p className="muted small">{fmt(out.pool)} monstros do {sourceName} passaram nos filtros.</p>}
        </aside>
      </div>
    </>
  );
}
