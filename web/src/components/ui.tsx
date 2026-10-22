import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { formatModifier, rollDice, rolledDice } from '@dnd55/shared';
import { roll3d } from '../lib/dice3d';
import { DiceSettingsDialog } from './DiceSettings';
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

// Rolagens feitas na ficha: só aparecem para quem rolou, nada é salvo. Com os dados
// 3D ligados, o resultado aparece quando eles param.
interface Roll {
  id: number;
  label: string;
  total: number;
  detail: string;
  kind: 'normal' | 'crit' | 'fumble';
}

interface Dice {
  d20(label: string, bonus: number): void;
  formula(label: string, formula: string): void; // dano, PV: "2d6 + 3"
  settings(): void; // abre a personalização dos dados 3D
}

const DiceContext = createContext<Dice>({ d20: () => {}, formula: () => {}, settings: () => {} });
export const useRoll = () => useContext(DiceContext).d20;
export const useRollDice = () => useContext(DiceContext).formula;

export function DiceProvider({ children }: { children: ReactNode }) {
  const [rolls, setRolls] = useState<Roll[]>([]);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const push = useCallback((r: Omit<Roll, 'id'>) => {
    const roll = { ...r, id: Date.now() + Math.random() };
    setRolls((prev) => [roll, ...prev].slice(0, 4));
    setTimeout(() => setRolls((prev) => prev.filter((x) => x.id !== roll.id)), 6000);
  }, []);
  const dice = useMemo<Dice>(
    () => ({
      d20(label, bonus) {
        const die = 1 + Math.floor(Math.random() * 20);
        void roll3d([{ sides: 20, value: die }]).then(() => push({
          label,
          total: die + bonus,
          detail: `d20 (${die}) ${formatModifier(bonus)}${die === 20 ? ` · ${t('crítico!')}` : die === 1 ? ` · ${t('falha crítica')}` : ''}`,
          kind: die === 20 ? 'crit' : die === 1 ? 'fumble' : 'normal',
        }));
      },
      formula(label, formula) {
        const r = rollDice(formula);
        if (r) void roll3d(rolledDice(r)).then(() => push({ label, total: r.total, detail: r.detail, kind: 'normal' }));
      },
      settings: () => setSettingsOpen(true),
    }),
    [push],
  );

  return (
    <DiceContext.Provider value={dice}>
      {children}
      <div className="roll-stack" aria-live="polite">
        {rolls.map((r) => (
          <div key={r.id} className={`roll-toast ${r.kind === 'normal' ? '' : r.kind}`}>
            <span className="eyebrow">{r.label}</span>
            <div className="roll-line">
              <strong>{r.total}</strong>
              <span className="muted small">{r.detail}</span>
            </div>
            <button type="button" className="link small dice-3d-toggle" onClick={dice.settings}>
              Personalizar dados
            </button>
          </div>
        ))}
      </div>
      <DiceSettingsDialog open={settingsOpen} onClose={() => setSettingsOpen(false)} />
    </DiceContext.Provider>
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

// Bônus que rola um d20 ao clicar.
export function RollButton({ label, bonus, className = '' }: { label: string; bonus: number; className?: string }) {
  const roll = useRoll();
  return (
    <button
      type="button"
      className={`roll ${className}`}
      title={t('Rolar {label}', { label })}
      onClick={() => roll(label, bonus)}
    >
      {formatModifier(bonus)}
    </button>
  );
}

// Fórmula de dados que rola ao clicar (dano, PV).
export function DiceButton({ label, formula, className = '' }: { label: string; formula: string; className?: string }) {
  const roll = useRollDice();
  return (
    <button
      type="button"
      className={`roll dice ${className}`}
      title={t('Rolar {formula}', { formula })}
      onClick={() => roll(label, formula)}
    >
      {formula}
    </button>
  );
}
