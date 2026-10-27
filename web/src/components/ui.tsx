import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { formatModifier, rollDice, rolledDice } from '@dnd55/shared';
import { roll3d } from '../lib/dice3d';
import { keptDie, loadRolls, MAX_ROLLS, saveRolls, type RollMode, type RollRecord, type RollType } from '../lib/rollHistory';
import { DiceSettingsDialog } from './DiceSettings';
import { RollHistoryDialog, RollMath } from './RollHistory';
import { t } from '../lib/i18n';

export function SectionHead({
  icon,
  title,
  hint,
  children,
}: {
  icon: string;
  title: string;
  hint?: string;
  children?: ReactNode;
}) {
  return (
    <div className="section-head">
      <span className="icon-tile">{icon}</span>
      <div className="grow">
        <h2>{title}</h2>
        {hint && <p>{hint}</p>}
      </div>
      {children}
    </div>
  );
}

export function Tile({ label, value, icon }: { label: string; value: ReactNode; icon?: string }) {
  return (
    <div className="stat-tile">
      {icon && <span className="i">{icon}</span>}
      <span className="v">{value}</span>
      <span className="l">{label}</span>
    </div>
  );
}

export function Avatar({ name, large = false }: { name: string; large?: boolean }) {
  return <span className={`avatar ${large ? 'large' : ''}`}>{name.trim()[0]?.toUpperCase() ?? '?'}</span>;
}

// Rolagens feitas na ficha e nos monstros: aparecem para quem rolou e entram no histórico
// (salvo só no navegador). Com os dados 3D ligados, o resultado aparece quando eles param.
// Vantagem/desvantagem: a escolhida no seletor vale para a próxima rolagem de d20 e
// se soma à que a regra impõe (armadura sem treinamento…); uma de cada se anulam.
export type { RollMode, RollType };

interface RollOptions {
  type?: RollType;
  source?: string; // personagem ou monstro que rolou
  forced?: RollMode;
}

interface Dice {
  d20(label: string, bonus: number, opts?: RollOptions): void;
  formula(label: string, formula: string, opts?: RollOptions): void; // dano, PV: "2d6 + 3"
  record(r: Omit<RollRecord, 'id' | 'at'>): void; // rolagem feita fora daqui (iniciativa no servidor)
  settings(): void; // abre a personalização dos dados 3D
  history(): void; // abre o histórico de rolagens
  mode: RollMode;
  setMode(m: RollMode): void;
}

const noop = () => {};
const DiceContext = createContext<Dice>({ d20: noop, formula: noop, record: noop, settings: noop, history: noop, mode: 'normal', setMode: noop });
export const useRoll = () => useContext(DiceContext).d20;
export const useRollDice = () => useContext(DiceContext).formula;
export const useRecordRoll = () => useContext(DiceContext).record;
export const useRollHistory = () => useContext(DiceContext).history;

// Quem está rolando (nome do personagem ou monstro), para o histórico.
const RollSourceContext = createContext('');
export function RollSource({ name, children }: { name: string; children: ReactNode }) {
  return <RollSourceContext.Provider value={name}>{children}</RollSourceContext.Provider>;
}

function combine(a: RollMode, b: RollMode): RollMode {
  const adv = a === 'advantage' || b === 'advantage';
  const dis = a === 'disadvantage' || b === 'disadvantage';
  return adv === dis ? 'normal' : adv ? 'advantage' : 'disadvantage';
}

export function DiceProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<RollRecord[]>([]);
  const [history, setHistory] = useState<RollRecord[]>(loadRolls);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [mode, setMode] = useState<RollMode>('normal');
  const remember = useCallback((r: Omit<RollRecord, 'id' | 'at'>) => {
    const roll = { ...r, id: Date.now() + Math.random(), at: Date.now() };
    setHistory((prev) => {
      const next = [roll, ...prev].slice(0, MAX_ROLLS);
      saveRolls(next);
      return next;
    });
    return roll;
  }, []);
  const push = useCallback(
    (r: Omit<RollRecord, 'id' | 'at'>) => {
      const roll = remember(r);
      setToasts((prev) => [roll, ...prev].slice(0, 4));
      setTimeout(() => setToasts((prev) => prev.filter((x) => x.id !== roll.id)), 6000);
    },
    [remember],
  );
  const clear = useCallback(() => {
    setHistory([]);
    saveRolls([]);
  }, []);
  const dice = useMemo<Dice>(
    () => ({
      d20(label, bonus, { forced = 'normal', type = 'other', source = '' } = {}) {
        const how = combine(mode, forced);
        setMode('normal');
        const d = () => 1 + Math.floor(Math.random() * 20);
        const rolls = how === 'normal' ? [d()] : [d(), d()];
        const d20 = { rolls, mode: how, bonus };
        const die = keptDie(d20);
        void roll3d(rolls.map((value) => ({ sides: 20, value }))).then(() =>
          push({ type, source, label, d20, total: die + bonus, outcome: die === 20 ? 'crit' : die === 1 ? 'fumble' : 'normal' }),
        );
      },
      formula(label, formula, { type = 'other', source = '' } = {}) {
        const r = rollDice(formula);
        if (r) void roll3d(rolledDice(r)).then(() => push({ type, source, label, detail: r.detail, total: r.total, outcome: 'normal' }));
      },
      record: (r) => void remember(r),
      settings: () => setSettingsOpen(true),
      history: () => setHistoryOpen(true),
      mode,
      setMode,
    }),
    [push, remember, mode],
  );

  return (
    <DiceContext.Provider value={dice}>
      {children}
      <div className="roll-stack" aria-live="polite">
        {toasts.map((r) => (
          <div key={r.id} className={`roll-toast ${r.outcome === 'normal' ? '' : r.outcome}`}>
            <span className="eyebrow">{r.label}</span>
            <div className="roll-line">
              <strong>{r.total}</strong>
              <span className="muted small">
                <RollMath roll={r} />
              </span>
            </div>
            <span className="roll-toast-links">
              <button type="button" className="link small" onClick={dice.history}>
                {t('Histórico')}
              </button>
              <button type="button" className="link small" onClick={dice.settings}>
                {t('Personalizar dados')}
              </button>
            </span>
          </div>
        ))}
      </div>
      <DiceSettingsDialog open={settingsOpen} onClose={() => setSettingsOpen(false)} />
      <RollHistoryDialog open={historyOpen} rolls={history} onClear={clear} onClose={() => setHistoryOpen(false)} />
    </DiceContext.Provider>
  );
}

// Botão do topo que abre o histórico de rolagens.
export function RollHistoryButton() {
  const { history } = useContext(DiceContext);
  return (
    <button type="button" className="link dice-settings-button" title={t('Histórico de rolagens')} aria-label={t('Histórico de rolagens')} onClick={history}>
      📜
    </button>
  );
}

// Botão do topo que abre a personalização dos dados.
export function DiceSettingsButton() {
  const { settings } = useContext(DiceContext);
  return (
    <button type="button" className="link dice-settings-button" title={t('Personalizar dados 3D')} aria-label={t('Personalizar dados 3D')} onClick={settings}>
      🎲
    </button>
  );
}

// Bônus que rola um d20 ao clicar. `disadvantage`: a regra impõe desvantagem (o motivo vai na dica).
export function RollButton({
  label,
  bonus,
  type,
  className = '',
  disadvantage,
}: {
  label: string;
  bonus: number;
  type: RollType;
  className?: string;
  disadvantage?: string;
}) {
  const roll = useRoll();
  const source = useContext(RollSourceContext);
  return (
    <button
      type="button"
      className={`roll ${className} ${disadvantage ? 'dis' : ''}`}
      title={t('Rolar {label}', { label }) + (disadvantage ? ` · ${t('desvantagem')}: ${disadvantage}` : '')}
      onClick={() => roll(label, bonus, { type, source, forced: disadvantage ? 'disadvantage' : 'normal' })}
    >
      {formatModifier(bonus)}
    </button>
  );
}

// Fórmula de dados que rola ao clicar (dano, PV). `text` troca o que aparece no botão.
export function DiceButton({
  label,
  formula,
  type,
  className = '',
  text,
  title,
}: {
  label: string;
  formula: string;
  type: RollType;
  className?: string;
  text?: ReactNode;
  title?: string;
}) {
  const roll = useRollDice();
  const source = useContext(RollSourceContext);
  return (
    <button
      type="button"
      className={`roll dice ${className}`}
      title={title ?? t('Rolar {formula}', { formula })}
      onClick={() => roll(label, formula, { type, source })}
    >
      {text ?? formula}
    </button>
  );
}

// Seletor de vantagem/desvantagem para a próxima rolagem de d20.
export function RollModeToggle() {
  const { mode, setMode } = useContext(DiceContext);
  const options: [RollMode, string][] = [
    ['normal', t('Normal')],
    ['advantage', t('Vantagem')],
    ['disadvantage', t('Desvantagem')],
  ];
  return (
    <div className="roll-mode" role="group" aria-label={t('Próxima rolagem')}>
      <span className="muted small">{t('Próxima rolagem:')}</span>
      {options.map(([m, label]) => (
        <button key={m} type="button" className={`pill ${mode === m ? 'on' : ''}`} aria-pressed={mode === m} onClick={() => setMode(m)}>
          {label}
        </button>
      ))}
    </div>
  );
}
