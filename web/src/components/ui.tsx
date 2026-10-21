import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';
import { formatModifier } from '@dnd55/shared';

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

// Rolagens de d20 feitas na ficha: só aparecem para quem rolou, nada é salvo.
interface Roll {
  id: number;
  label: string;
  die: number;
  bonus: number;
}

const DiceContext = createContext<(label: string, bonus: number) => void>(() => {});
export const useRoll = () => useContext(DiceContext);

export function DiceProvider({ children }: { children: ReactNode }) {
  const [rolls, setRolls] = useState<Roll[]>([]);
  const roll = useCallback((label: string, bonus: number) => {
    const r = { id: Date.now() + Math.random(), label, bonus, die: 1 + Math.floor(Math.random() * 20) };
    setRolls((prev) => [r, ...prev].slice(0, 4));
    setTimeout(() => setRolls((prev) => prev.filter((x) => x.id !== r.id)), 6000);
  }, []);

  return (
    <DiceContext.Provider value={roll}>
      {children}
      <div className="roll-stack" aria-live="polite">
        {rolls.map((r) => (
          <div key={r.id} className={`roll-toast ${r.die === 20 ? 'crit' : r.die === 1 ? 'fumble' : ''}`}>
            <span className="eyebrow">{r.label}</span>
            <div className="roll-line">
              <strong>{r.die + r.bonus}</strong>
              <span className="muted small">
                d20 ({r.die}) {formatModifier(r.bonus)}
                {r.die === 20 && ' · crítico!'}
                {r.die === 1 && ' · falha crítica'}
              </span>
            </div>
          </div>
        ))}
      </div>
    </DiceContext.Provider>
  );
}

// Bônus que rola um d20 ao clicar.
export function RollButton({ label, bonus, className = '' }: { label: string; bonus: number; className?: string }) {
  const roll = useRoll();
  return (
    <button type="button" className={`roll ${className}`} title={`Rolar ${label}`} onClick={() => roll(label, bonus)}>
      {formatModifier(bonus)}
    </button>
  );
}
