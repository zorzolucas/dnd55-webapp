import { useEffect, useLayoutEffect, useRef, useState, type MouseEvent, type PointerEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { ABILITY_NAMES, formatModifier, sumParts, type BonusPart } from '@dnd55/shared';
import { t, term } from '../lib/i18n';

// De onde vem um valor da ficha (CA, ataque, salvaguarda...): um balão com as parcelas.
// No computador abre ao passar o mouse (ou com o foco do teclado); no celular, segurando
// o dedo no valor. Num botão de rolar, o toque curto continua rolando o d20.

export interface Breakdown {
  title: string;
  parts: BonusPart[];
  plain?: boolean; // valor absoluto (CA, CD, passiva), não modificador
  unit?: (n: number) => string; // deslocamento em pés
  total?: string; // texto do total no lugar da soma (fórmula do dano)
  note?: string; // desvantagem, dica de rolagem
}

function partLabel(p: BonusPart): string {
  const item = term(p.name, 'item');
  switch (p.kind) {
    case 'base':
      return t('Base');
    case 'ability':
      return p.max !== undefined
        ? t('{ability} (máx. {n})', { ability: t(ABILITY_NAMES[p.ability!]), n: p.max })
        : t(ABILITY_NAMES[p.ability!]);
    case 'proficiency':
      return t('Proficiência');
    case 'expertise':
      return t('Especialização (proficiência ×2)');
    case 'armor':
    case 'shield':
    case 'item':
      return item;
    case 'shieldIgnored':
      return t('{name} (sem treinamento)', { name: item });
    case 'magic':
      return t('Bônus mágico: {name}', { name: item });
    case 'feature':
      return term(p.name);
    case 'manual':
      return t('Outros bônus');
    case 'typed':
      return t('Digitada à mão');
    case 'exhaustion':
      return t('Exaustão');
    case 'heavyArmor':
      return t('Armadura pesada sem a Força pedida');
    case 'dice':
      return t('Dado');
  }
}

function partValue(p: BonusPart, i: number, b: Breakdown): string {
  if (p.kind === 'dice') return p.dice ?? '';
  const n = b.unit ? b.unit(Math.abs(p.n)) : String(Math.abs(p.n));
  // O primeiro item de um valor absoluto (10 da CA, 8 da CD, armadura) vai sem sinal.
  if (b.plain && i === 0) return b.unit ? b.unit(p.n) : String(p.n);
  return `${p.n < 0 ? '−' : '+'}${n}`;
}

function totalText(b: Breakdown): string {
  if (b.total) return b.total;
  const sum = sumParts(b.parts);
  if (b.unit) return b.unit(sum);
  return b.plain ? String(sum) : formatModifier(sum);
}

const LONG_PRESS_MS = 450;

// Liga o balão a um elemento. `tap`: no celular, o toque curto também abre (valores que não rolam).
export function useBreakdown(info: Breakdown | undefined, tap = false) {
  const [open, setOpen] = useState(false);
  const anchor = useRef<HTMLElement | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const pressed = useRef(false); // o toque longo abriu o balão: o clique que vem depois não rola
  const pointer = useRef(''); // mouse, touch ou pen: o último que apertou

  const clear = () => window.clearTimeout(timer.current);
  useEffect(() => clear, []);
  useEffect(() => {
    if (!open) return;
    const close = (e: Event) => {
      if (e.type === 'scroll' || !anchor.current?.contains(e.target as Node)) setOpen(false);
    };
    const key = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('pointerdown', close, true);
    window.addEventListener('scroll', close, true);
    window.addEventListener('keydown', key);
    return () => {
      window.removeEventListener('pointerdown', close, true);
      window.removeEventListener('scroll', close, true);
      window.removeEventListener('keydown', key);
    };
  }, [open]);

  if (!info || !info.parts.length) return { props: {}, popover: null };

  const props = {
    ref: (el: HTMLElement | null) => {
      anchor.current = el;
    },
    onPointerEnter: (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      clear();
      timer.current = window.setTimeout(() => setOpen(true), 250);
    },
    onPointerLeave: (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      clear();
      setOpen(false);
    },
    onPointerDown: (e: PointerEvent) => {
      pressed.current = false;
      pointer.current = e.pointerType;
      if (e.pointerType === 'mouse') return;
      clear();
      timer.current = window.setTimeout(() => {
        pressed.current = true;
        setOpen(true);
      }, LONG_PRESS_MS);
    },
    onPointerUp: clear,
    onPointerCancel: clear,
    // Android abre o menu do navegador no toque longo.
    onContextMenu: (e: MouseEvent) => {
      if (pointer.current && pointer.current !== 'mouse') e.preventDefault();
    },
    onClickCapture: (e: MouseEvent) => {
      if (pressed.current) {
        pressed.current = false;
        e.preventDefault();
        e.stopPropagation();
      } else if (tap && pointer.current !== 'mouse') setOpen((o) => !o);
    },
    onFocus: (e: { target: HTMLElement }) => e.target.matches(':focus-visible') && setOpen(true),
    onBlur: () => setOpen(false),
  };
  return { props, popover: open && anchor.current ? <Popover info={info} anchor={anchor.current} /> : null };
}

function Popover({ info, anchor }: { info: Breakdown; anchor: HTMLElement }) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const a = anchor.getBoundingClientRect();
    const w = el.offsetWidth;
    const h = el.offsetHeight;
    const left = Math.max(8, Math.min(window.innerWidth - w - 8, a.left + a.width / 2 - w / 2));
    const below = a.bottom + 6;
    const top = below + h > window.innerHeight - 8 && a.top - h - 6 > 8 ? a.top - h - 6 : below;
    setPos({ left, top });
  }, [anchor]);
  return createPortal(
    <div
      ref={ref}
      className="bonus-pop"
      role="tooltip"
      style={pos ? { left: pos.left, top: pos.top } : { left: 0, top: 0, visibility: 'hidden' }}
    >
      <div className="bonus-pop-title">{info.title}</div>
      <ul>
        {info.parts.map((p, i) => (
          <li key={i} className={p.n < 0 ? 'neg' : p.kind === 'shieldIgnored' ? 'muted' : ''}>
            <span>{partLabel(p)}</span>
            <span className="n">{partValue(p, i, info)}</span>
          </li>
        ))}
      </ul>
      <div className="bonus-pop-total">
        <span>{t('Total')}</span>
        <span className="n">{totalText(info)}</span>
      </div>
      {info.note && <div className="bonus-pop-note">{info.note}</div>}
    </div>,
    document.body,
  );
}

// Valor que não rola (CA, CD, passiva, deslocamento) com o balão.
export function BonusTip({ info, children, className = '' }: { info: Breakdown; children: ReactNode; className?: string }) {
  const { props, popover } = useBreakdown(info, true);
  return (
    <span className={`bonus-tip ${className}`} tabIndex={0} {...props}>
      {children}
      {popover}
    </span>
  );
}
