import { useEffect, useRef, useState } from 'react';
import { getLocale, t } from '../lib/i18n';
import { ROLL_TYPES, rollParts, type RollRecord, type RollType } from '../lib/rollHistory';

// A conta da rolagem: "2d20 (17, ~~4~~) vantagem + 5 = 22", com o dado descartado riscado.
export function RollMath({ roll, total = false }: { roll: RollRecord; total?: boolean }) {
  const p = rollParts(roll);
  const how = roll.d20?.mode === 'advantage' ? t('vantagem') : roll.d20?.mode === 'disadvantage' ? t('desvantagem') : '';
  return (
    <span className="roll-math">
      {p.dice}
      {p.rolls.length > 0 && (
        <>
          {' ('}
          {p.rolls.map((v, i) => (
            <span key={i}>
              {i > 0 && ', '}
              {i === p.dropped ? <s title={t('descartado')}>{v}</s> : v}
            </span>
          ))}
          {')'}
        </>
      )}
      {how && ` ${how}`}
      {p.modifier && ` ${p.modifier}`}
      {total && (
        <>
          {' = '}
          <strong>{roll.total}</strong>
        </>
      )}
      {roll.outcome === 'crit' && <span className="roll-flag crit"> · {t('crítico!')}</span>}
      {roll.outcome === 'fumble' && <span className="roll-flag fumble"> · {t('falha crítica')}</span>}
    </span>
  );
}

// O rótulo dos monstros já vem com o nome ("Goblin: iniciativa"); no histórico o nome
// aparece à parte.
const labelOf = (r: RollRecord) => (r.source && r.label.startsWith(`${r.source}: `) ? r.label.slice(r.source.length + 2) : r.label);

function when(at: number): string {
  const d = new Date(at);
  const lang = getLocale() === 'en' ? 'en-US' : 'pt-BR';
  const today = new Date().toDateString() === d.toDateString();
  return today
    ? d.toLocaleTimeString(lang, { hour: '2-digit', minute: '2-digit' })
    : d.toLocaleString(lang, { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
}

// Painel com as últimas rolagens deste navegador, filtrável por tipo e por quem rolou.
// Não é modal, como o dos dados 3D, para dar para continuar rolando com ele aberto.
export function RollHistoryDialog({
  open,
  rolls,
  onClear,
  onClose,
}: {
  open: boolean;
  rolls: RollRecord[];
  onClear(): void;
  onClose(): void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [type, setType] = useState<RollType | ''>('');
  const [source, setSource] = useState('');

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.show();
    if (!open && d.open) d.close();
  }, [open]);

  const types = (Object.keys(ROLL_TYPES) as RollType[]).filter((k) => rolls.some((r) => r.type === k));
  const sources = [...new Set(rolls.map((r) => r.source).filter(Boolean))].sort((a, b) => a.localeCompare(b));
  const shown = rolls.filter((r) => (!type || r.type === type) && (!source || r.source === source));

  return (
    <dialog ref={ref} className="roll-history" aria-label={t('Histórico de rolagens')} onClose={onClose} onKeyDown={(e) => e.key === 'Escape' && onClose()}>
      <div className="row between">
        <h2>{t('Histórico de rolagens')}</h2>
        <button type="button" className="link" onClick={onClose} aria-label={t('Fechar')}>
          ✕
        </button>
      </div>

      {rolls.length > 0 && (
        <div className="roll-history-filters">
          <div className="chips" role="group" aria-label={t('Tipo de rolagem')}>
            <button type="button" className={`pill ${type === '' ? 'on' : ''}`} aria-pressed={type === ''} onClick={() => setType('')}>
              {t('Todas')}
            </button>
            {types.map((k) => (
              <button key={k} type="button" className={`pill ${type === k ? 'on' : ''}`} aria-pressed={type === k} onClick={() => setType(k)}>
                {t(ROLL_TYPES[k])}
              </button>
            ))}
          </div>
          {sources.length > 1 && (
            <select value={source} onChange={(e) => setSource(e.target.value)} aria-label={t('Quem rolou')}>
              <option value="">{t('Todos os personagens e monstros')}</option>
              {sources.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          )}
        </div>
      )}

      {shown.length ? (
        <ol className="roll-history-list">
          {shown.map((r) => (
            <li key={r.id} className={r.outcome === 'normal' ? '' : r.outcome}>
              <div className="roll-history-head">
                <span className={`roll-type ${r.type}`}>{t(ROLL_TYPES[r.type])}</span>
                <span className="grow">
                  {r.source && <strong>{r.source} · </strong>}
                  {labelOf(r)}
                </span>
                <time className="muted small" dateTime={new Date(r.at).toISOString()}>
                  {when(r.at)}
                </time>
              </div>
              <div className="roll-history-math">
                <RollMath roll={r} total />
              </div>
            </li>
          ))}
        </ol>
      ) : (
        <p className="muted small">{rolls.length ? t('Nenhuma rolagem com esse filtro.') : t('Nenhuma rolagem ainda. Clique num bônus ou num dano da ficha para rolar.')}</p>
      )}

      {rolls.length > 0 && (
        <div className="row between roll-history-foot">
          <span className="muted small">{t('Últimas {n} rolagens, salvas só neste navegador.', { n: rolls.length })}</span>
          <button
            type="button"
            className="link small"
            onClick={() => {
              if (confirm(t('Apagar o histórico de rolagens?'))) {
                setType('');
                setSource('');
                onClear();
              }
            }}
          >
            {t('Limpar')}
          </button>
        </div>
      )}
    </dialog>
  );
}
