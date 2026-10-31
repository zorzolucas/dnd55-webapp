import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  CONDITIONS,
  CONDITION_KEYS,
  difficultyLabel,
  difficultyLevels,
  HEALTH_LABEL,
  crToNumber,
  encounterDifficulty,
  formatModifier,
  type CampaignDto,
  type CombatantView,
  type Edition,
  type Condition,
  type EncounterAction,
  type EncounterDto,
  type MonsterDto,
  type MonsterSummary,
} from '@dnd55/shared';
import { MonsterStatblock } from '../components/MonsterStatblock';
import { Avatar, D20Icon, RollSource } from '../components/ui';
import { api } from '../lib/api';
import { roll3d, type Die } from '../lib/dice3d';
import { useFollowEdition } from '../lib/edition';
import { recordRoll, useRollCampaigns } from '../lib/rollHistory';
import { classLabelText, num, t, term, tk } from '../lib/i18n';
import { useRememberTab } from '../lib/nav';
import { downloadTokensZip } from '../lib/tokens';

const POLL_MS = 3000;

// Quem teve a iniciativa rolada pelo servidor, para mostrar os d20 em 3D a quem clicou
// e guardar no histórico de rolagens. Só dá para saber o dado de quem a pessoa pode
// editar (dos outros o bônus não vem).
function initiativeRolled(
  action: Extract<EncounterAction, { type: 'rollInitiative' }>,
  before: EncounterDto | null,
  after: EncounterDto,
): CombatantView[] {
  const had = new Map(before?.combatants.map((c) => [c.id, c.initiative]));
  return after.combatants.filter(
    (c) =>
      c.canEdit &&
      c.initiative !== null &&
      (action.scope === 'all' ||
        (action.scope === 'monsters' && c.kind !== 'character') ||
        (action.scope === 'missing' && had.get(c.id) == null) ||
        (action.scope === 'ids' && action.ids.includes(c.id))),
  );
}

const STATUS_LABEL = { preparing: tk('Em preparação'), active: tk('Em andamento'), ended: tk('Encerrado') } as const;

const nameOf = (n: string) => term(n, 'monster');
const condOf = (label: string) => ((Object.values(CONDITIONS) as string[]).includes(label) ? t(label) : label);

// O registro fica gravado em português (montado em shared/encounter.ts); na tela, os nomes
// passam pelo glossário e a frase pelo idioma da interface.
const LOG: [RegExp, (...m: string[]) => string][] = [
  [/^O combate começou\.$/, () => t('O combate começou.')],
  [/^O combate terminou\.$/, () => t('O combate terminou.')],
  [/^Rodada (\d+)\.$/, (_, n) => t('Rodada {n}.', { n })],
  [
    /^Iniciativa: (.+) (-?\d+) \(d20: (\d+)\)\.$/,
    (_, n, v, d) => t('Iniciativa: {name} {value} (d20: {die}).', { name: nameOf(n), value: v, die: d }),
  ],
  [
    /^Iniciativa: (.+)\.$/,
    (_, list) =>
      t('Iniciativa: {list}.', {
        list: list
          .split(', ')
          .map((x) => x.replace(/^(.+) (-?\d+)$/, (_m, n, v) => `${nameOf(n)} ${v}`))
          .join(', '),
      }),
  ],
  [/^(.+) entrou no combate\.$/, (_, n) => t('{name} entrou no combate.', { name: nameOf(n) })],
  [/^(.+) saiu do combate\.$/, (_, n) => t('{name} saiu do combate.', { name: nameOf(n) })],
  [/^(.+) apareceu\.$/, (_, n) => t('{name} apareceu.', { name: nameOf(n) })],
  [/^(.+): iniciativa (-?\d+)\.$/, (_, n, v) => t('{name}: iniciativa {value}.', { name: nameOf(n), value: v })],
  [/^(.+) sofreu (\d+) de dano\.$/, (_, n, a) => t('{name} sofreu {n} de dano.', { name: nameOf(n), n: a })],
  [
    /^(.+) sofreu (\d+) de dano e caiu!$/,
    (_, n, a) => t('{name} sofreu {n} de dano e caiu!', { name: nameOf(n), n: a }),
  ],
  [/^(.+) recuperou (\d+) PV\.$/, (_, n, a) => t('{name} recuperou {n} PV.', { name: nameOf(n), n: a })],
  [
    /^(.+) recebeu (\d+) PV temporários\.$/,
    (_, n, a) => t('{name} recebeu {n} PV temporários.', { name: nameOf(n), n: a }),
  ],
  [
    /^(.+) não está mais (.+)\.$/,
    (_, n, c) => t('{name} não está mais {condition}.', { name: nameOf(n), condition: condOf(c) }),
  ],
  [/^(.+): (.+)\.$/, (_, n, c) => `${nameOf(n)}: ${condOf(c)}.`],
];
function logText(text: string): string {
  for (const [re, to] of LOG) {
    const m = re.exec(text);
    if (m) return to(...m);
  }
  return text;
}

// Rastreador de iniciativa. Cada clique vira uma ação aplicada no servidor sobre
// a versão mais recente; a tela acompanha as mudanças dos outros por polling.
export function EncounterPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [dto, setDto] = useState<EncounterDto | null>(null);
  useFollowEdition(dto?.edition);
  useRollCampaigns(dto ? [dto.campaignId] : undefined);
  const [error, setError] = useState('');
  useRememberTab('campanhas', dto?.edition, !!error && !dto);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const etag = useRef('');
  const busy = useRef(0);
  const last = useRef<EncounterDto | null>(null);

  const receive = useCallback((d: EncounterDto) => {
    etag.current = d.etag;
    last.current = d;
    setDto(d);
  }, []);

  useEffect(() => {
    api<EncounterDto>('GET', `/encounters/${id}`)
      .then(receive)
      .catch((e) => setError(e.message));
  }, [id, receive]);

  useEffect(() => {
    const timer = setInterval(async () => {
      if (document.visibilityState !== 'visible' || busy.current || !etag.current) return;
      try {
        const d = await api<EncounterDto | undefined>('GET', `/encounters/${id}?etag=${encodeURIComponent(etag.current)}`);
        if (d && !busy.current) receive(d);
      } catch {
        // rede instável: tenta no próximo ciclo
      }
    }, POLL_MS);
    return () => clearInterval(timer);
  }, [id, receive]);

  const act = useCallback(
    async (action: EncounterAction) => {
      busy.current++;
      setError('');
      try {
        const before = last.current;
        const after = await api<EncounterDto>('POST', `/encounters/${id}/actions`, action);
        receive(after);
        if (action.type === 'rollInitiative') {
          const rolled = initiativeRolled(action, before, after);
          const die = (c: CombatantView) => c.initiative! - c.initiativeBonus;
          void roll3d(rolled.map((c): Die => ({ sides: 20, value: die(c) }))).then(() => {
            for (const c of rolled)
              recordRoll({
                kind: 'initiative',
                label: t('Iniciativa'),
                source: c.name,
                total: c.initiative!,
                d20: { rolls: [die(c)], bonus: c.initiativeBonus, mode: 'normal' },
                detail: '',
                outcome: die(c) === 20 ? 'crit' : die(c) === 1 ? 'fumble' : undefined,
                gmOnly: false,
              });
          });
        }
      } catch (e) {
        setError((e as Error).message);
      } finally {
        busy.current--;
      }
    },
    [id, receive],
  );

  // Quem está na vez fica visível no topo da lista ao avançar o turno.
  useEffect(() => {
    if (dto?.turnId) document.getElementById(`c-${dto.turnId}`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [dto?.turnId]);

  if (error && !dto) return <p className="error center">{error}</p>;
  if (!dto) return <p className="center muted">{t('Carregando…')}</p>;

  const gm = dto.role === 'gm';
  const selected = dto.combatants.find((c) => c.id === selectedId) ?? null;
  const current = dto.combatants.find((c) => c.id === dto.turnId);

  return (
    <>
      <div className="page-head">
        <div>
          <span className="eyebrow accent">
            {t('Combate ·')} <Link to={`/campanhas/${dto.campaignId}`}>{dto.campaignName}</Link>
          </span>
          {gm ? (
            <input
              key={dto.name}
              className="title-input"
              defaultValue={dto.name}
              aria-label={t('Nome do combate')}
              onBlur={(e) =>
                e.target.value.trim() &&
                e.target.value !== dto.name &&
                act({ type: 'rename', name: e.target.value.trim() })
              }
            />
          ) : (
            <h1>{dto.name}</h1>
          )}
        </div>
        <div className="combat-controls">
          {gm && dto.combatants.some((c) => c.kind === 'monster' && c.refId) && (
            <Link
              className="button"
              to={`/monstros/imprimir?ids=${[...new Set(dto.combatants.flatMap((c) => (c.kind === 'monster' && c.refId ? [c.refId] : [])))].join(',')}`}
              title={t('Fichas de referência rápida dos monstros deste combate')}
            >
              {t('Imprimir monstros')}
            </Link>
          )}
          {gm && <EncounterTokens name={dto.name} combatants={dto.combatants} />}
          {dto.status === 'active' && <span className="round-badge">{t('Rodada {round}', { round: dto.round })}</span>}
          {dto.status !== 'active' && <span className="badge">{t(STATUS_LABEL[dto.status])}</span>}
          {gm && dto.status !== 'ended' && (
            <span className="with-d20">
              <D20Icon />
              <select
                value=""
                onChange={(e) =>
                  e.target.value && act({ type: 'rollInitiative', scope: e.target.value as 'all' | 'monsters' | 'missing', ids: [] })
                }
                title={t('Rolar iniciativa')}
              >
                <option value="">{t('Rolar iniciativa…')}</option>
                <option value="monsters">{t('Dos monstros')}</option>
                <option value="missing">{t('De quem ainda não tem')}</option>
                <option value="all">{t('De todos')}</option>
              </select>
            </span>
          )}
          {gm && dto.status === 'preparing' && (
            <button className="primary" onClick={() => act({ type: 'start' })} disabled={!dto.combatants.length}>
              {t('Iniciar combate')}
            </button>
          )}
          {gm && dto.status === 'active' && (
            <>
              <button onClick={() => act({ type: 'prev' })} title={t('Turno anterior')}>
                ◀
              </button>
              <button className="primary" onClick={() => act({ type: 'next' })}>
                {t('Próximo turno ▶')}
              </button>
              <button onClick={() => confirm(t('Encerrar o combate?')) && act({ type: 'end' })}>{t('Encerrar')}</button>
            </>
          )}
          {gm && dto.status === 'ended' && (
            <>
              <button onClick={() => act({ type: 'reopen' })}>{t('Reabrir')}</button>
              <button
                className="danger"
                onClick={async () => {
                  if (!confirm(t('Excluir o combate {name}?', { name: dto.name }))) return;
                  await api('DELETE', `/encounters/${id}`);
                  navigate(`/campanhas/${dto.campaignId}`);
                }}
              >
                {t('Excluir')}
              </button>
            </>
          )}
        </div>
      </div>

      {error && <p className="error">{error}</p>}
      {dto.status === 'active' && (
        <div className="turn-banner">
          <span className="eyebrow">{current || gm ? t('Vez de') : t('Agora')}</span>
          <strong>{current ? nameOf(current.name) : gm ? '—' : t('Turno do mestre')}</strong>
          {current?.ownerName && <span className="muted small">{current.ownerName}</span>}
        </div>
      )}

      <div className="combat-layout">
        <section className="card">
          <div className="row between">
            <h2>{t('Ordem de iniciativa')}</h2>
            <span className="muted small">
              {t(dto.combatants.length === 1 ? '{n} combatente' : '{n} combatentes', { n: dto.combatants.length })}
            </span>
          </div>
          {dto.combatants.length ? (
            <ol className="initiative-list">
              {dto.combatants.map((c, i) => (
                <CombatantRow
                  key={c.id}
                  c={c}
                  gm={gm}
                  turn={c.id === dto.turnId}
                  selected={c.id === selectedId}
                  first={i === 0}
                  last={i === dto.combatants.length - 1}
                  onSelect={() => setSelectedId(c.id === selectedId ? null : c.id)}
                  act={act}
                />
              ))}
            </ol>
          ) : (
            <div className="empty-state">{t('Ninguém no combate ainda. Adicione personagens e monstros ao lado.')}</div>
          )}
          {!gm && (
            <p className="muted small">
              {t('Clique no seu personagem para rolar a iniciativa, aplicar dano ou cura.')}
            </p>
          )}
        </section>

        <aside className="combat-side">
          {selected && (
            // Rolagens do statblock vão para a mesa, só para o mestre.
            <RollSource campaignIds={[dto.campaignId]} gmOnly>
              <CombatantPanel key={selected.id} c={selected} gm={gm} act={act} onClose={() => setSelectedId(null)} />
            </RollSource>
          )}
          {gm && dto.status !== 'ended' && <AddPanel dto={dto} act={act} />}
          {gm && <DifficultyCard combatants={dto.combatants} edition={dto.edition} />}
          <section className="card">
            <h3>{t('Registro')}</h3>
            {dto.log.length ? (
              <ul className="combat-log">
                {[...dto.log].reverse().map((l, i) => (
                  <li key={dto.log.length - i}>
                    {l.round > 0 && <span className="tag">{t('R{round}', { round: l.round })}</span>} {logText(l.text)}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="muted small">{t('Nada aconteceu ainda.')}</p>
            )}
          </section>
        </aside>
      </div>
    </>
  );
}

type Act = (a: EncounterAction) => Promise<void>;

// Tokens dos monstros do combate num .zip (um por monstro: "Goblin 2" usa o do Goblin).
function EncounterTokens({ name, combatants }: { name: string; combatants: CombatantView[] }) {
  const [progress, setProgress] = useState<string | null>(null);
  const items = combatants.flatMap((c) =>
    c.kind === 'monster' && c.image ? [{ name: c.name.replace(/\s+#?\d+$/, ''), image: c.image }] : [],
  );
  if (!items.length) return null;
  return (
    <button
      disabled={progress !== null}
      title={t('Baixa num .zip os tokens dos monstros deste combate')}
      onClick={async () => {
        const { failed } = await downloadTokensZip(items, t('tokens {name}', { name }), (done, total) =>
          setProgress(`${done}/${total}`),
        );
        setProgress(null);
        if (failed.length) alert(t('Sem imagem disponível: {names}.', { names: failed.join(', ') }));
      }}
    >
      {progress ? t('Baixando {progress}…', { progress }) : t('Baixar tokens')}
    </button>
  );
}

function InitiativeInput({ c, act }: { c: CombatantView; act: Act }) {
  return (
    <input
      key={c.initiative ?? 'none'}
      type="number"
      className="init-input"
      defaultValue={c.initiative ?? ''}
      placeholder="—"
      aria-label={t('Iniciativa de {name}', { name: nameOf(c.name) })}
      onClick={(e) => e.stopPropagation()}
      onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
      onBlur={(e) => {
        const v = e.target.value === '' ? null : Math.max(-20, Math.min(99, Math.trunc(Number(e.target.value))));
        if (v !== c.initiative) act({ type: 'update', id: c.id, initiative: v });
      }}
    />
  );
}

function HpBar({ c }: { c: CombatantView }) {
  if (!c.hp) return <span className={`health ${c.health}`}>{t(HEALTH_LABEL[c.health])}</span>;
  const pct = c.hp.max ? Math.max(0, Math.min(100, (c.hp.current / c.hp.max) * 100)) : 0;
  return (
    <span className="hp-cell">
      <span>
        <strong>{c.hp.current}</strong>
        <span className="muted">/{c.hp.max}</span>
        {c.hp.temp > 0 && <span className="temp-hp"> +{c.hp.temp}</span>}
      </span>
      <span className={`hp-bar ${c.health}`}>
        <div style={{ width: `${pct}%` }} />
      </span>
    </span>
  );
}

function CombatantRow({
  c,
  gm,
  turn,
  selected,
  first,
  last,
  onSelect,
  act,
}: {
  c: CombatantView;
  gm: boolean;
  turn: boolean;
  selected: boolean;
  first: boolean;
  last: boolean;
  onSelect: () => void;
  act: Act;
}) {
  return (
    <li
      id={`c-${c.id}`}
      className={`combatant side-${c.kind} ${turn ? 'turn' : ''} ${selected ? 'selected' : ''} ${c.health === 'down' ? 'down' : ''} ${c.hidden ? 'hidden-c' : ''}`}
      onClick={onSelect}
    >
      <span className="init">{c.canEdit ? <InitiativeInput c={c} act={act} /> : <strong>{c.initiative ?? '—'}</strong>}</span>
      <Avatar name={c.name} image={c.image} />
      <span className="grow who">
        <strong>{nameOf(c.name)}</strong>
        <span className="tags">
          {c.kind === 'character' && <span className="tag ok">{t('aliado')}</span>}
          {c.kind === 'monster' && <span className="tag warn">{t('monstro')}</span>}
          {c.kind === 'character' && c.ownerName && <span className="tag gold">{c.ownerName}</span>}
          {c.cr && <span className="tag">{t('ND {cr}', { cr: c.cr })}</span>}
          {c.kind === 'custom' && <span className="tag">{t('avulso')}</span>}
          {c.hidden && <span className="tag">{t('oculto')}</span>}
          {c.missing && <span className="tag">{t('ficha fora da campanha')}</span>}
          {c.conditions.map((k) => (
            <span key={k} className="tag cond">
              {t(CONDITIONS[k])}
            </span>
          ))}
        </span>
      </span>
      {c.ac !== undefined && (
        <span className="ac" title={t('Classe de armadura')}>
          <span className="field-label">{t('CA')}</span>
          <strong>{c.ac}</strong>
        </span>
      )}
      <HpBar c={c} />
      {gm && (
        <span className="move" onClick={(e) => e.stopPropagation()}>
          <button
            className="ghost"
            disabled={first}
            title={t('Subir (desempate)')}
            onClick={() => act({ type: 'move', id: c.id, dir: -1 })}
          >
            ▲
          </button>
          <button
            className="ghost"
            disabled={last}
            title={t('Descer (desempate)')}
            onClick={() => act({ type: 'move', id: c.id, dir: 1 })}
          >
            ▼
          </button>
        </span>
      )}
    </li>
  );
}

const monsterCache = new Map<string, Promise<MonsterDto>>();

function CombatantPanel({ c, gm, act, onClose }: { c: CombatantView; gm: boolean; act: Act; onClose: () => void }) {
  const [amount, setAmount] = useState('');
  const [monster, setMonster] = useState<MonsterDto | null>(null);
  const ref = useRef<HTMLElement>(null);
  // No celular o painel fica abaixo da lista: rola até ele ao selecionar.
  useEffect(() => {
    if (window.matchMedia('(max-width: 900px)').matches) ref.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, []);
  useEffect(() => {
    if (!gm || c.kind !== 'monster' || !c.refId) return;
    if (!monsterCache.has(c.refId)) monsterCache.set(c.refId, api<MonsterDto>('GET', `/monsters/${c.refId}`));
    monsterCache
      .get(c.refId)!
      .then(setMonster)
      .catch(() => monsterCache.delete(c.refId!));
  }, [gm, c.kind, c.refId]);

  const hp = (mode: 'damage' | 'heal' | 'temp') => {
    const n = Math.trunc(Number(amount));
    if (!n || n < 0) return;
    act({ type: 'hp', id: c.id, mode, amount: n });
    setAmount('');
  };
  const toggle = (k: Condition) => act({ type: 'condition', id: c.id, condition: k, on: !c.conditions.includes(k) });

  return (
    <>
      <section className="card combatant-panel" ref={ref}>
        <div className="row between">
          <div className="row">
            <Avatar name={c.name} image={c.image} />
            <div>
              <h3 className="flush">{nameOf(c.name)}</h3>
              <span className="muted small">
                {c.kind === 'character'
                  ? c.ownerName
                    ? t('Personagem de {owner}', { owner: c.ownerName })
                    : t('Personagem')
                  : c.kind === 'monster'
                    ? t('Monstro')
                    : t('Avulso')}
                {c.canEdit &&
                  ` ${t('· iniciativa {initiativeBonus}', { initiativeBonus: formatModifier(c.initiativeBonus) })}`}
              </span>
            </div>
          </div>
          <button className="link" onClick={onClose}>
            {t('Fechar')}
          </button>
        </div>

        {c.hp ? (
          <>
            <div className="hp-display">
              <strong>{c.hp.current}</strong>
              <span className="muted">/ {c.hp.max}</span>
              {c.hp.temp > 0 && <span className="temp-hp">{t('+{temp} temporários', { temp: c.hp.temp })}</span>}
            </div>
            <div className={`hp-bar ${c.health}`}>
              <div style={{ width: `${c.hp.max ? Math.max(0, Math.min(100, (c.hp.current / c.hp.max) * 100)) : 0}%` }} />
            </div>
          </>
        ) : (
          <p>
            <span className={`health ${c.health}`}>{t(HEALTH_LABEL[c.health])}</span>
          </p>
        )}

        {c.canEdit && c.hp && (
          <form
            className="hp-actions"
            onSubmit={(e) => {
              e.preventDefault();
              hp('damage');
            }}
          >
            <input
              type="number"
              min={0}
              placeholder={t('Valor')}
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
            <button type="submit" className="danger">
              {t('Dano')}
            </button>
            <button type="button" className="ok" onClick={() => hp('heal')}>
              {t('Cura')}
            </button>
            <button type="button" onClick={() => hp('temp')} title={t('PV temporários')}>
              {t('Temp.')}
            </button>
          </form>
        )}

        {c.canEdit && (
          <div className="row wrap">
            <button className="with-d20" onClick={() => act({ type: 'rollInitiative', scope: 'ids', ids: [c.id] })}>
              <D20Icon />
              {t('Rolar iniciativa ({initiativeBonus})', { initiativeBonus: formatModifier(c.initiativeBonus) })}
            </button>
            {c.kind === 'character' && c.refId && (
              <Link className="button" to={`/personagens/${c.refId}`}>
                {t('Abrir ficha')}
              </Link>
            )}
          </div>
        )}

        <h3>{t('Condições')}</h3>
        <div className="chips">
          {(c.canEdit ? CONDITION_KEYS : c.conditions).map((k) => (
            <button
              key={k}
              type="button"
              className={`chip ${c.conditions.includes(k) ? 'on' : ''}`}
              disabled={!c.canEdit}
              onClick={() => toggle(k)}
            >
              {t(CONDITIONS[k])}
            </button>
          ))}
          {!c.canEdit && !c.conditions.length && <span className="muted small">{t('Nenhuma.')}</span>}
        </div>

        {gm && (
          <>
            <h3>{t('Mestre')}</h3>
            <div className="fields">
              {c.kind !== 'character' && c.hp && (
                <>
                  <label className="field">
                    <span className="field-label">{t('CA')}</span>
                    <input
                      key={c.ac}
                      type="number"
                      defaultValue={c.ac}
                      onBlur={(e) => Number(e.target.value) !== c.ac && act({ type: 'update', id: c.id, ac: Math.max(0, Math.trunc(Number(e.target.value))) })}
                    />
                  </label>
                  <label className="field">
                    <span className="field-label">{t('PV máximo')}</span>
                    <input
                      key={c.hp.max}
                      type="number"
                      defaultValue={c.hp.max}
                      onBlur={(e) =>
                        Number(e.target.value) !== c.hp!.max && act({ type: 'update', id: c.id, hpMax: Math.max(0, Math.trunc(Number(e.target.value))) })
                      }
                    />
                  </label>
                </>
              )}
            </div>
            <label className="inline">
              <input
                type="checkbox"
                checked={c.hidden}
                onChange={(e) => act({ type: 'update', id: c.id, hidden: e.target.checked })}
              />
              {t('Oculto dos jogadores')}
            </label>
            <textarea
              key={c.notes}
              rows={2}
              placeholder={t('Notas (só o mestre vê): concentração, ações lendárias usadas…')}
              defaultValue={c.notes}
              onBlur={(e) => e.target.value !== c.notes && act({ type: 'update', id: c.id, notes: e.target.value })}
            />
            <div className="row">
              <button
                className="danger"
                onClick={() =>
                  confirm(t('Tirar {name} do combate?', { name: nameOf(c.name) })) &&
                  act({ type: 'remove', id: c.id }).then(onClose)
                }
              >
                {t('Tirar do combate')}
              </button>
            </div>
          </>
        )}
      </section>
      {monster && (
        <div className="combat-statblock">
          <MonsterStatblock monster={monster.data} />
        </div>
      )}
    </>
  );
}

function AddPanel({ dto, act }: { dto: EncounterDto; act: Act }) {
  const [tab, setTab] = useState<'characters' | 'monsters' | 'custom'>('monsters');
  const [campaign, setCampaign] = useState<CampaignDto | null>(null);
  const [monsters, setMonsters] = useState<MonsterSummary[] | null>(null);
  const [query, setQuery] = useState('');
  const [monsterId, setMonsterId] = useState('');
  const [count, setCount] = useState(1);
  const [hpMode, setHpMode] = useState<'average' | 'roll'>('average');
  const [hidden, setHidden] = useState(false);
  const [custom, setCustom] = useState({ name: '', ac: 12, hp: 10, initiativeBonus: 0 });

  useEffect(() => {
    api<CampaignDto>('GET', `/campaigns/${dto.campaignId}`).then(setCampaign);
    // Só monstros da edição da campanha podem entrar.
    api<MonsterSummary[]>('GET', '/monsters').then((ms) => setMonsters(ms.filter((m) => m.edition === dto.edition)));
  }, [dto.campaignId, dto.edition]);

  const inEncounter = new Set(dto.combatants.filter((c) => c.kind === 'character').map((c) => c.refId));
  const missingChars = campaign?.characters.filter((ch) => !inEncounter.has(ch.id)) ?? [];
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (monsters ?? [])
      .filter((m) => !q || m.name.toLowerCase().includes(q) || m.type.toLowerCase().includes(q))
      // Os da campanha primeiro.
      .sort((a, b) => Number(b.campaignId === dto.campaignId) - Number(a.campaignId === dto.campaignId) || crToNumber(a.cr) - crToNumber(b.cr))
      .slice(0, 50);
  }, [monsters, query, dto.campaignId]);
  const picked = monsters?.find((m) => m.id === monsterId);

  return (
    <section className="card">
      <h3 className="flush">{t('Adicionar ao combate')}</h3>
      <div className="tabs">
        <button className={tab === 'monsters' ? 'active' : ''} onClick={() => setTab('monsters')}>
          {t('Monstros')}
        </button>
        <button className={tab === 'characters' ? 'active' : ''} onClick={() => setTab('characters')}>
          {t('Personagens')}
        </button>
        <button className={tab === 'custom' ? 'active' : ''} onClick={() => setTab('custom')}>
          {t('Avulso')}
        </button>
      </div>

      {tab === 'characters' &&
        (missingChars.length ? (
          <ul className="list">
            {missingChars.map((ch) => (
              <li key={ch.id} className="row between">
                <span>
                  <strong>{ch.name}</strong>{' '}
                  <span className="muted small">
                    {classLabelText(ch.classLabel)} · {ch.ownerName}
                  </span>
                </span>
                <button onClick={() => act({ type: 'add', combatants: [{ kind: 'character', characterId: ch.id }] })}>
                  {t('Adicionar')}
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="muted small">{t('Todas as fichas da campanha já estão no combate.')}</p>
        ))}

      {tab === 'monsters' && (
        <>
          <input
            placeholder={t('Buscar no bestiário')}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="full"
          />
          {monsters === null ? (
            <p className="muted small">{t('Carregando…')}</p>
          ) : monsters.length ? (
            <ul className="pick-list">
              {shown.map((m) => (
                <li key={m.id}>
                  <button type="button" className={m.id === monsterId ? 'on' : ''} onClick={() => setMonsterId(m.id)}>
                    <strong>{nameOf(m.name)}</strong>
                    <span className="muted small">{t('ND {cr}', { cr: m.cr })}</span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="muted small">
              {t('O bestiário está vazio.')} <Link to="/monstros">{t('Crie ou importe monstros')}</Link>.
            </p>
          )}
          {picked && (
            <form
              className="row wrap"
              onSubmit={(e) => {
                e.preventDefault();
                act({ type: 'add', combatants: [{ kind: 'monster', monsterId: picked.id, count, hpMode, hidden }] });
              }}
            >
              <label className="field">
                <span className="field-label">{t('Quantidade')}</span>
                <input
                  type="number"
                  min={1}
                  max={20}
                  value={count}
                  onChange={(e) => setCount(Math.max(1, Math.min(20, Number(e.target.value) || 1)))}
                />
              </label>
              <label className="field">
                <span className="field-label">{t('PV')}</span>
                <select value={hpMode} onChange={(e) => setHpMode(e.target.value as 'average' | 'roll')}>
                  <option value="average">{t('Média')}</option>
                  <option value="roll">{t('Rolar')}</option>
                </select>
              </label>
              <label className="inline">
                <input type="checkbox" checked={hidden} onChange={(e) => setHidden(e.target.checked)} /> {t('Oculto')}
              </label>
              <button type="submit" className="primary">
                {t('Adicionar')} {count > 1 ? `${t('{count}×', { count })} ` : ''}
                {nameOf(picked.name)}
              </button>
            </form>
          )}
        </>
      )}

      {tab === 'custom' && (
        <form
          className="fields"
          onSubmit={(e) => {
            e.preventDefault();
            if (!custom.name.trim()) return;
            act({ type: 'add', combatants: [{ kind: 'custom', ...custom, name: custom.name.trim(), hidden }] });
            setCustom({ ...custom, name: '' });
          }}
        >
          <label className="field span2">
            <span className="field-label">{t('Nome')}</span>
            <input
              value={custom.name}
              onChange={(e) => setCustom({ ...custom, name: e.target.value })}
              placeholder={t('Aliado, armadilha, NPC…')}
            />
          </label>
          <label className="field">
            <span className="field-label">{t('CA')}</span>
            <input
              type="number"
              value={custom.ac}
              onChange={(e) => setCustom({ ...custom, ac: Number(e.target.value) || 0 })}
            />
          </label>
          <label className="field">
            <span className="field-label">{t('PV')}</span>
            <input
              type="number"
              min={0}
              value={custom.hp}
              onChange={(e) => setCustom({ ...custom, hp: Math.max(0, Number(e.target.value) || 0) })}
            />
          </label>
          <label className="field">
            <span className="field-label">{t('Bônus de iniciativa')}</span>
            <input
              type="number"
              value={custom.initiativeBonus}
              onChange={(e) => setCustom({ ...custom, initiativeBonus: Number(e.target.value) || 0 })}
            />
          </label>
          <label className="inline">
            <input type="checkbox" checked={hidden} onChange={(e) => setHidden(e.target.checked)} /> {t('Oculto')}
          </label>
          <button type="submit" className="primary" disabled={!custom.name.trim()}>
            {t('Adicionar')}
          </button>
        </form>
      )}
    </section>
  );
}

function DifficultyCard({ combatants, edition }: { combatants: CombatantView[]; edition: Edition }) {
  const levels = combatants.filter((c) => c.kind === 'character' && c.level).map((c) => c.level!);
  const xp = combatants.filter((c) => c.xp).map((c) => c.xp!);
  if (!levels.length || !xp.length) return null;
  const d = encounterDifficulty(levels, xp, edition);
  const fmt = num;
  return (
    <section className="card">
      <h3 className="flush">{t('Dificuldade')}</h3>
      <p className="difficulty">
        <span className={`badge diff-${d.difficulty}`}>{t(difficultyLabel(d.difficulty, edition))}</span>{' '}
        {t('{xp} XP de monstros', { xp: fmt(d.xp) })}
        {d.multiplier !== undefined &&
          ` ${t('(ajustado: {rawXp} × {multiplier})', { rawXp: fmt(d.rawXp!), multiplier: num(d.multiplier) })}`}
      </p>
      <p className="muted small">
        {d.thresholds ? (
          <>
            {t('Limiares do grupo ({levels} personagens):', { levels: levels.length })}{' '}
            {difficultyLevels(edition)
              .map((k) => `${t(difficultyLabel(k, edition)).toLowerCase()} ${fmt(d.thresholds![k])}`)
              .join(' · ')}{' '}
            {t('XP. Fácil, média, difícil e mortal são as do DMG 2014; épica vai além.')}
          </>
        ) : (
          <>
            {t('Orçamento do grupo ({levels} personagens):', { levels: levels.length })}{' '}
            {difficultyLevels(edition)
              .map((k) => `${t(difficultyLabel(k, edition)).toLowerCase()} ${fmt(d.budget[k])}`)
              .join(' · ')}{' '}
            {t('XP. Baixa, moderada e alta são as do DMG 2024.')}
          </>
        )}
      </p>
    </section>
  );
}
