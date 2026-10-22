import type DiceBox from '@3d-dice/dice-box-threejs';

// Dados 3D por cima da tela. Quem sorteia continua sendo o app (ou o servidor, na
// iniciativa): os dados só caem já marcados com o resultado. A biblioteca (three.js)
// é carregada na primeira rolagem. Ligar/desligar fica salvo no navegador.

export interface Die {
  sides: number;
  value: number;
}

const KEY = 'dnd55.dados3d';
const SHAPES = [4, 6, 8, 10, 12, 20];
const SHOW_MS = 1800; // tempo que os dados ficam parados na tela
const MAX_WAIT_MS = 6000;

export function dice3dEnabled(): boolean {
  try {
    const v = localStorage.getItem(KEY);
    if (v) return v === '1';
  } catch {
    // sem armazenamento local: vale o padrão
  }
  return !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}

export function setDice3dEnabled(on: boolean) {
  try {
    localStorage.setItem(KEY, on ? '1' : '0');
  } catch {
    // só não fica salvo
  }
  if (!on) hide(true);
}

let layer: HTMLDivElement | null = null;
let box: Promise<DiceBox | null> | null = null;
let color = '';
let hideTimer = 0;
let finishPrevious: (() => void) | null = null;

function accent() {
  return getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#e5641c';
}

const colorset = (background: string) =>
  ({ name: `dnd55-${background}`, foreground: '#ffffff', background, outline: '#1a1410', texture: 'none', material: 'plastic' }) as const;

function load(): Promise<DiceBox | null> {
  box ??= (async () => {
    layer = document.createElement('div');
    layer.id = 'dice-3d';
    layer.className = 'dice-3d';
    layer.setAttribute('aria-hidden', 'true');
    document.body.appendChild(layer);
    color = accent();
    const { default: Box } = await import('@3d-dice/dice-box-threejs');
    const b = new Box('#dice-3d', { sounds: false, shadows: true, baseScale: 100, strength: 1.3, theme_customColorset: colorset(color) });
    await b.initialize();
    return b;
  })().catch(() => {
    // sem WebGL ou erro ao carregar: segue só com o resultado em texto
    layer?.remove();
    layer = null;
    return null;
  });
  return box;
}

function hide(now = false) {
  clearTimeout(hideTimer);
  if (!layer) return;
  layer.classList.remove('show');
  if (now) void box?.then((b) => b?.clearDice());
}

// Joga os dados e resolve quando param (ou na hora, se o 3D estiver desligado,
// não houver dado conhecido ou outra rolagem tomar o lugar desta).
export async function roll3d(dice: Die[]): Promise<void> {
  finishPrevious?.();
  const shown = dice.filter((d) => SHAPES.includes(d.sides) && d.value >= 1 && d.value <= d.sides);
  if (!shown.length || !dice3dEnabled()) return;
  const b = await load();
  if (!b || !layer) return;

  if (accent() !== color) {
    color = accent();
    await b.updateConfig({ theme_customColorset: colorset(color) });
  }
  // A biblioteca junta dados iguais num grupo só, então os resultados vão na ordem dos grupos.
  const sides = [...new Set(shown.map((d) => d.sides))];
  const groups = sides.map((s) => shown.filter((d) => d.sides === s));
  const notation = `${groups.map((g) => `${g.length}d${g[0].sides}`).join('+')}@${groups.flat().map((d) => d.value).join(',')}`;

  clearTimeout(hideTimer);
  layer.classList.add('show');
  await new Promise<void>((resolve) => {
    const done = () => {
      clearTimeout(limit);
      if (finishPrevious === done) finishPrevious = null;
      resolve();
    };
    const settle = () => {
      if (finishPrevious !== done) return; // outra rolagem já tomou a tela
      hideTimer = window.setTimeout(() => hide(), SHOW_MS);
      done();
    };
    const limit = setTimeout(settle, MAX_WAIT_MS);
    finishPrevious = done;
    b.roll(notation).then(settle, settle);
  });
}
