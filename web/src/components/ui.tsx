import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { formatModifier, rollDice, rolledDice, type RollKind, type RollRecord } from '@dnd55/shared';
import { roll3d } from '../lib/dice3d';
import { recordRoll, rollBreakdown, useRollCampaigns } from '../lib/rollHistory';
import { DiceSettingsDialog } from './DiceSettings';
import { RollHistory } from './RollHistory';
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
  d20(label: string, bonus: number, forced: RollMode, meta: RollMeta): void;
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
    setRolls((prev) => [roll, ...prev].slice(0, 4));
    setTimeout(() => setRolls((prev) => prev.filter((x) => x.id !== roll.id)), 6000);
  }, []);
  const dice = useMemo<Dice>(
    () => ({
      d20(label, bonus, forced, meta) {
        const how = combine(mode, forced);
        setMode('normal');
        const d = () => 1 + Math.floor(Math.random() * 20);
        const pair = how === 'normal' ? [d()] : [d(), d()];
        const die = how === 'advantage' ? Math.max(...pair) : how === 'disadvantage' ? Math.min(...pair) : pair[0];
        void roll3d(pair.map((value) => ({ sides: 20, value }))).then(() =>
          show(
            {
              kind: meta.kind,
              label,
              source: meta.source ?? '',
              total: die + bonus,
              d20: { rolls: pair, bonus, mode: how },
              detail: '',
              outcome: die === 20 ? 'crit' : die === 1 ? 'fumble' : undefined,
              gmOnly: !!meta.gmOnly,
            },
            meta.campaignIds,
          ),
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

// Botão do topo que abre a personalização dos dados.
export function DiceSettingsButton() {
  const { settings } = useContext(DiceContext);
  return (
    <button type="button" className="link dice-settings-button" title={t('Personalizar dados 3D')} aria-label={t('Personalizar dados 3D')} onClick={settings}>
      🎲
    </button>
  );
}

// Ícone de d20 (hexágono com a face triangular), em currentColor: marca o que rola um teste.
export function D20Icon({ className = '' }: { className?: string }) {
  return (
    <svg className={`d20-icon ${className}`} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path
        d="M12 1.5 21.5 7v10L12 22.5 2.5 17V7Z M12 6.5 17.5 16h-11Z M12 1.5v5 M2.5 7l4 9 M21.5 7l-4 9 M2.5 17 6.5 16 M21.5 17 17.5 16 M6.5 16 12 22.5 17.5 16 M2.5 7 12 6.5 21.5 7"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
    </svg>
  );
}

// Rolagens com a origem do contexto, para quem rola fora dos botões (conjurar uma magia
// depois de escolher o espaço).
export function useRoller() {
  const dice = useContext(DiceContext);
  const source = useContext(RollSourceContext);
  return {
    d20: (label: string, bonus: number, forced: RollMode, kind: RollKind) => dice.d20(label, bonus, forced, { ...source, kind }),
    formula: (label: string, formula: string, kind: RollKind) => dice.formula(label, formula, { ...source, kind }),
  };
}

// Bônus que rola um d20 ao clicar. `disadvantage`: a regra impõe desvantagem (o motivo vai na dica).
export function RollButton({
  label,
  bonus,
  className = '',
  disadvantage,
  kind,
  onClick,
}: {
  label: string;
  bonus: number;
  className?: string;
  disadvantage?: string;
  kind: RollKind;
  onClick?: () => void; // troca a rolagem direta (pedir o espaço de magia antes)
}) {
  const roll = useContext(DiceContext).d20;
  const source = useContext(RollSourceContext);
  return (
    <button
      type="button"
      className={`roll ${className} ${disadvantage ? 'dis' : ''}`}
      title={t('Rolar {label}', { label }) + (disadvantage ? ` · ${t('desvantagem')}: ${disadvantage}` : '')}
      onClick={onClick ?? (() => roll(label, bonus, disadvantage ? 'disadvantage' : 'normal', { ...source, kind }))}
    >
      <D20Icon />
      {formatModifier(bonus)}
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
  onClick,
}: {
  label: string;
  formula: string;
  className?: string;
  text?: ReactNode;
  title?: string;
  kind?: RollKind;
  crit?: boolean;
  onClick?: () => void;
}) {
  const roll = useContext(DiceContext).formula;
  const source = useContext(RollSourceContext);
  return (
    <button
      type="button"
      className={`roll dice ${className}`}
      title={title ?? t('Rolar {formula}', { formula })}
      onClick={onClick ?? (() => roll(label, formula, { ...source, kind, crit }))}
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
