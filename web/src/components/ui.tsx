import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { formatModifier, rollDice, rolledDice, type RollKind, type RollRecord } from '@dnd55/shared';
import { roll3d } from '../lib/dice3d';
import { recordRoll, rollBreakdown, useRollCampaigns } from '../lib/rollHistory';
import { DiceSettingsDialog } from './DiceSettings';
import { RollHistory } from './RollHistory';
import { t } from '../lib/i18n';
import { useBreakdown, type Breakdown } from './BonusBreakdown';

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

// Inicial do nome ou, com image, o retrato (token do 5etools…); se a imagem não
// carregar, volta para a inicial.
export function Avatar({ name, image, large = false }: { name: string; image?: string; large?: boolean }) {
  const [failed, setFailed] = useState<string | null>(null);
  const cls = `avatar ${large ? 'large' : ''}`;
  if (image && failed !== image)
    return (
      <span className={`${cls} has-image`}>
        <img src={image} alt="" loading="lazy" decoding="async" onError={() => setFailed(image)} />
      </span>
    );
  return <span className={cls}>{name.trim()[0]?.toUpperCase() ?? '?'}</span>;
}

// Rolagens feitas na ficha: o resultado aparece num aviso para quem rolou (com os dados
// 3D ligados, quando eles param) e vai para o histórico de rolagens (lib/rollHistory).
interface Roll {
  id: number;
  label: string;
  total: number;
  detail: string;
  kind: 'normal' | 'crit' | 'fumble';
}

// Vantagem/desvantagem: a escolhida no seletor vale para a próxima rolagem de d20 e
// se soma à que a regra impõe (armadura sem treinamento…); uma de cada se anulam.
export type RollMode = 'normal' | 'advantage' | 'disadvantage';

// Quem rola (personagem ou monstro) e para quais campanhas a rolagem vai. Aninhável:
// o combate diz a campanha e o statblock diz o nome do monstro.
interface RollSourceInfo {
  source?: string;
  campaignIds?: string[];
  gmOnly?: boolean;
}
const RollSourceContext = createContext<RollSourceInfo>({});

export function RollSource({ children, ...info }: RollSourceInfo & { children: ReactNode }) {
  const parent = useContext(RollSourceContext);
  const merged = { ...parent, ...Object.fromEntries(Object.entries(info).filter(([, v]) => v !== undefined)) };
  useRollCampaigns(info.campaignIds);
  return <RollSourceContext.Provider value={merged}>{children}</RollSourceContext.Provider>;
}

interface RollMeta extends RollSourceInfo {
  kind: RollKind;
  crit?: boolean; // dano de crítico
}

interface Dice {
  d20(label: string, bonus: number, forced: RollMode, meta: RollMeta, count?: number): void; // count: um d20 por raio
  formula(label: string, formula: string, meta: RollMeta): void; // dano, PV: "2d6 + 3"
  settings(): void; // abre a personalização dos dados 3D
  mode: RollMode;
  setMode(m: RollMode): void;
}

const DiceContext = createContext<Dice>({ d20: () => {}, formula: () => {}, settings: () => {}, mode: 'normal', setMode: () => {} });

function combine(a: RollMode, b: RollMode): RollMode {
  const adv = a === 'advantage' || b === 'advantage';
  const dis = a === 'disadvantage' || b === 'disadvantage';
  return adv === dis ? 'normal' : adv ? 'advantage' : 'disadvantage';
}

const outcomeText = (o: RollRecord['outcome']) => (o === 'crit' ? ` · ${t('crítico!')}` : o === 'fumble' ? ` · ${t('falha crítica')}` : '');

export function DiceProvider({ children }: { children: ReactNode }) {
  const [rolls, setRolls] = useState<Roll[]>([]);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [mode, setMode] = useState<RollMode>('normal');
  const [historyOpen, setHistoryOpen] = useState(false);
  const show = useCallback((rec: RollRecord, campaignIds?: string[]) => {
    recordRoll(rec, campaignIds);
    const roll: Roll = {
      id: Date.now() + Math.random(),
      label: rec.label,
      total: rec.total,
      detail: rollBreakdown(rec) + (rec.d20 ? outcomeText(rec.outcome) : ''),
      kind: rec.d20 && rec.outcome ? rec.outcome : 'normal',
    };
    setRolls((prev) => [roll, ...prev].slice(0, 6));
    setTimeout(() => setRolls((prev) => prev.filter((x) => x.id !== roll.id)), 6000);
  }, []);
  const dice = useMemo<Dice>(
    () => ({
      d20(label, bonus, forced, meta, count = 1) {
        const how = combine(mode, forced);
        setMode('normal');
        const d = () => 1 + Math.floor(Math.random() * 20);
        // Vários raios (Raio Ardente, Rajada Mística): um ataque para cada, rolados juntos.
        const pairs = Array.from({ length: Math.max(1, count) }, () => (how === 'normal' ? [d()] : [d(), d()]));
        void roll3d(pairs.flat().map((value) => ({ sides: 20, value }))).then(() =>
          pairs.forEach((pair, i) => {
            const die = how === 'advantage' ? Math.max(...pair) : how === 'disadvantage' ? Math.min(...pair) : pair[0];
            show(
              {
                kind: meta.kind,
                label: pairs.length > 1 ? `${label} (${t('raio {i} de {n}', { i: i + 1, n: pairs.length })})` : label,
                source: meta.source ?? '',
                total: die + bonus,
                d20: { rolls: pair, bonus, mode: how },
                detail: '',
                outcome: die === 20 ? 'crit' : die === 1 ? 'fumble' : undefined,
                gmOnly: !!meta.gmOnly,
              },
              meta.campaignIds,
            );
          }),
        );
      },
      formula(label, formula, meta) {
        const r = rollDice(formula);
        if (r)
          void roll3d(rolledDice(r)).then(() =>
            show(
              {
                kind: meta.kind,
                label,
                source: meta.source ?? '',
                total: r.total,
                detail: r.detail,
                outcome: meta.crit ? 'crit' : undefined,
                gmOnly: !!meta.gmOnly,
              },
              meta.campaignIds,
            ),
          );
      },
      settings: () => setSettingsOpen(true),
      mode,
      setMode,
    }),
    [show, mode],
  );

  return (
    <DiceContext.Provider value={dice}>
      {children}
      {/* Com o histórico aberto, a rolagem aparece nele em vez do aviso. */}
      {!historyOpen && (
        <div className="roll-stack" aria-live="polite">
          {rolls.map((r) => (
            <div key={r.id} className={`roll-toast ${r.kind === 'normal' ? '' : r.kind}`}>
              <span className="eyebrow">{r.label}</span>
              <div className="roll-line">
                <strong>{r.total}</strong>
                <span className="muted small">{r.detail}</span>
              </div>
              <button type="button" className="link small dice-3d-toggle" onClick={dice.settings}>
                {t('Personalizar dados')}
              </button>
            </div>
          ))}
        </div>
      )}
      <RollHistory onOpenChange={setHistoryOpen} />
      <DiceSettingsDialog open={settingsOpen} onClose={() => setSettingsOpen(false)} />
    </DiceContext.Provider>
  );
}

// Barra fixa no rodapé da página: publica a altura dela em --dock-h para o histórico de rolagens e os avisos subirem por cima.
export function useBottomDock() {
  const [el, setEl] = useState<HTMLElement | null>(null);
  useEffect(() => {
    if (!el) return;
    const root = document.documentElement;
    const update = () => root.style.setProperty('--dock-h', `${el.offsetHeight}px`);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => {
      observer.disconnect();
      root.style.removeProperty('--dock-h');
    };
  }, [el]);
  return setEl;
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

// Ícones de dados (contorno em currentColor): o d20 marca o que rola um teste; os outros
// aparecem nas rolagens de dano e cura, com o dado da fórmula.
const DIE_PATHS: Record<number, string> = {
  4: 'M12 2.5 22 20.5H2Z M12 2.5v11.5 M2 20.5 12 14 22 20.5',
  6: 'M12 2.5 21 7.5v9L12 21.5 3 16.5v-9Z M3 7.5 12 12.5 21 7.5 M12 12.5v9',
  8: 'M12 2 21.5 12 12 22 2.5 12Z M12 2 6.5 15h11Z M2.5 12 6.5 15 M21.5 12 17.5 15 M6.5 15 12 22 17.5 15',
  10: 'M12 2 21.5 9.5V13L12 22 2.5 13V9.5Z M12 2 7 12.5 12 15.5 17 12.5Z M2.5 13 7 12.5 M21.5 13 17 12.5 M12 15.5V22',
  12: 'M12 2 17.88 3.91 21.51 8.91v6.18L17.88 20.09 12 22 6.12 20.09 2.49 15.09V8.91L6.12 3.91Z M12 6.5 17.23 10.3 15.23 16.45H8.77L6.77 10.3Z M12 6.5V2 M17.23 10.3 21.51 8.91 M15.23 16.45 17.88 20.09 M8.77 16.45 6.12 20.09 M6.77 10.3 2.49 8.91',
  20: 'M12 1.5 21.5 7v10L12 22.5 2.5 17V7Z M12 6.5 17.5 16h-11Z M12 1.5v5 M2.5 7l4 9 M21.5 7l-4 9 M2.5 17 6.5 16 M21.5 17 17.5 16 M6.5 16 12 22.5 17.5 16 M2.5 7 12 6.5 21.5 7',
};

export function DieIcon({ sides, className = '' }: { sides: number; className?: string }) {
  const d = DIE_PATHS[sides];
  if (!d) return null;
  return (
    <svg className={`die-icon d${sides}-icon ${className}`} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d={d} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}

export function D20Icon({ className = '' }: { className?: string }) {
  return <DieIcon sides={20} className={className} />;
}

// Dado da fórmula que dá o ícone: o primeiro com desenho ("2d6 + 1d4" → d6; d100 usa o d10).
export function formulaDie(formula: string): number | null {
  for (const m of formula.matchAll(/\d*d(\d+)/gi)) {
    const sides = Number(m[1]) === 100 ? 10 : Number(m[1]);
    if (DIE_PATHS[sides]) return sides;
  }
  return null;
}

// Rolagens com a origem do contexto, para quem rola fora dos botões (conjurar uma magia).
export function useRoller() {
  const dice = useContext(DiceContext);
  const source = useContext(RollSourceContext);
  return {
    d20: (label: string, bonus: number, forced: RollMode, kind: RollKind, count = 1) =>
      dice.d20(label, bonus, forced, { ...source, kind }, count),
    formula: (label: string, formula: string, kind: RollKind) => dice.formula(label, formula, { ...source, kind }),
  };
}

// Bônus que rola um d20 ao clicar. `disadvantage`: a regra impõe desvantagem (o motivo vai na dica).
// `breakdown`: de onde vem o bônus, num balão (mouse por cima ou toque longo).
export function RollButton({
  label,
  bonus,
  className = '',
  disadvantage,
  kind,
  breakdown,
  count = 1,
}: {
  label: string;
  bonus: number;
  className?: string;
  disadvantage?: string;
  kind: RollKind;
  breakdown?: Omit<Breakdown, 'title'> & { title?: string };
  count?: number; // raios: rola um ataque para cada
}) {
  const roll = useContext(DiceContext).d20;
  const source = useContext(RollSourceContext);
  const title = t('Rolar {label}', { label }) + (disadvantage ? ` · ${t('desvantagem')}: ${disadvantage}` : '');
  const info = breakdown && {
    title: label,
    note: disadvantage && `${t('Desvantagem')}: ${disadvantage}`,
    ...breakdown,
  };
  const { props, popover } = useBreakdown(info);
  return (
    <button
      type="button"
      className={`roll ${className} ${disadvantage ? 'dis' : ''}`}
      title={info ? undefined : title}
      aria-label={info ? `${title} (${formatModifier(bonus)})` : undefined}
      onClick={() => roll(label, bonus, disadvantage ? 'disadvantage' : 'normal', { ...source, kind }, count)}
      {...props}
    >
      <D20Icon />
      {formatModifier(bonus)}
      {count > 1 && <span className="roll-count">×{count}</span>}
      {popover}
    </button>
  );
}

// Fórmula de dados que rola ao clicar (dano por padrão; PV com kind='hp'). `text` troca o que aparece no botão.
export function DiceButton({
  label,
  formula,
  className = '',
  text,
  title,
  kind = 'damage',
  crit,
  breakdown,
}: {
  label: string;
  formula: string;
  className?: string;
  text?: ReactNode;
  title?: string;
  kind?: RollKind;
  crit?: boolean;
  breakdown?: Breakdown;
}) {
  const roll = useContext(DiceContext).formula;
  const source = useContext(RollSourceContext);
  const sides = text ? null : formulaDie(formula);
  const { props, popover } = useBreakdown(breakdown);
  const tip = title ?? t('Rolar {formula}', { formula });
  return (
    <button
      type="button"
      className={`roll dice ${sides ? 'with-die' : ''} ${className}`}
      title={breakdown ? undefined : tip}
      aria-label={breakdown ? tip : undefined}
      onClick={() => roll(label, formula, { ...source, kind, crit })}
      {...props}
    >
      {sides && <DieIcon sides={sides} />}
      {text ?? formula}
      {popover}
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
