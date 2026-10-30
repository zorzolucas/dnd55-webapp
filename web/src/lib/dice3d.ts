import type DiceBox from '@3d-dice/dice-box-threejs';

// Dados 3D por cima da tela. Quem sorteia continua sendo o app (ou o servidor, na
// iniciativa): os dados só caem já marcados com o resultado. A biblioteca (three.js)
// é carregada na primeira rolagem. As preferências ficam salvas no navegador.

export interface Die {
  sides: number;
  value: number;
}

export interface DiceSettings {
  enabled: boolean;
  color: string; // '' = cor de destaque da edição
  label: string;
  texture: string;
  material: 'plastic' | 'metal' | 'wood' | 'glass' | 'none';
  size: number; // 1 = tamanho normal
  strength: number; // força do arremesso
  sound: boolean;
  volume: number; // 0 a 100
  holdMs: number; // tempo que os dados ficam parados na tela
}

// Nomes mostrados com t() (dicionário em web/src/i18n/en.ts).
export const DICE_TEXTURES: Record<string, string> = {
  none: 'Liso',
  marble: 'Mármore',
  wood: 'Madeira',
  metal: 'Aço',
  stainedglass: 'Vitral',
  fire: 'Fogo',
  ice: 'Gelo',
  water: 'Água',
  cloudy_2: 'Nuvens',
  stars: 'Estrelas',
  astral: 'Mar astral',
  glitter: 'Purpurina',
  dragon: 'Escamas de dragão',
  lizard: 'Lagarto',
  skulls: 'Caveiras',
  paper: 'Papel',
};

export const DICE_MATERIALS: Record<DiceSettings['material'], string> = {
  plastic: 'Plástico',
  glass: 'Vidro',
  metal: 'Metal',
  wood: 'Madeira',
  none: 'Fosco',
};

export const DEFAULT_DICE: DiceSettings = {
  enabled: true,
  color: '',
  label: '#ffffff',
  texture: 'none',
  material: 'plastic',
  size: 1,
  strength: 1.3,
  sound: false,
  volume: 60,
  holdMs: 1800,
};

const KEY = 'dnd55.dados3d';
const ASSETS = '/dados/';
const SHAPES = [4, 6, 8, 10, 12, 20];
const MAX_WAIT_MS = 6000;
const THROW_SPEED = 2.3; // em meias-diagonais da tela, com força 1 (a mediana do sorteio original)
const THROW_JITTER = 0.08; // variação de ±8% entre um arremesso e outro

// A biblioteca sorteia um ponto qualquer da tela e joga os dados com velocidade
// proporcional à distância até ele: dava de quase parado a 8 vezes mais forte, e quase
// sempre para o mesmo lado. Aqui a direção é livre e a velocidade só varia um pouco.
export function throwVector(halfWidth: number, halfHeight: number, strength: number, random = Math.random) {
  const angle = random() * Math.PI * 2;
  const reach = Math.hypot(halfWidth, halfHeight);
  const speed = THROW_SPEED * reach * strength * (1 + (random() * 2 - 1) * THROW_JITTER);
  // A biblioteca usa a velocidade como (alvo / distância) * força.
  return { target: { x: Math.cos(angle) * reach, y: Math.sin(angle) * reach }, speed, distance: reach };
}

interface ThrowInternals {
  display: { currentWidth: number; currentHeight: number };
  strength: number;
  getNotationVectors(notation: string, target: { x: number; y: number }, speed: number, distance: number): unknown;
  startClickThrow(notation: string): unknown;
}

// Troca o lançamento sorteado da biblioteca pelo nosso (vale para roll e add).
function steadyThrow(b: DiceBox) {
  const inner = b as unknown as ThrowInternals;
  inner.startClickThrow = (notation) => {
    const { target, speed, distance } = throwVector(inner.display.currentWidth, inner.display.currentHeight, inner.strength);
    return inner.getNotationVectors(notation, target, speed, distance);
  };
}

export function getDiceSettings(): DiceSettings {
  const base = { ...DEFAULT_DICE, enabled: !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches };
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    if (saved && typeof saved === 'object') return { ...base, ...saved };
  } catch {
    // sem armazenamento local ou valor estragado: vale o padrão
  }
  return base;
}

export function saveDiceSettings(s: DiceSettings) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    // só não fica salvo
  }
  if (!s.enabled) hide(true);
}

let layer: HTMLDivElement | null = null;
let box: Promise<DiceBox | null> | null = null;
let builtWith = ''; // preferências + cor usadas na caixa atual
let hideTimer = 0;
let finishPrevious: (() => void) | null = null;

function accent() {
  return getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#e5641c';
}

// Tamanho, som e tema são lidos quando a caixa é criada; se mudarem, ela é recriada.
function load(s: DiceSettings): Promise<DiceBox | null> {
  const background = s.color || accent();
  const key = JSON.stringify({ ...s, color: background, holdMs: 0, enabled: true });
  if (box && key === builtWith) return box;
  void box?.then((old) => {
    const r = (old as unknown as { renderer?: { dispose(): void; forceContextLoss(): void } } | null)?.renderer;
    r?.dispose();
    r?.forceContextLoss();
  });
  layer?.replaceChildren();
  builtWith = key;
  box = (async () => {
    if (!layer) {
      layer = document.createElement('div');
      layer.id = 'dice-3d';
      layer.className = 'dice-3d';
      layer.setAttribute('aria-hidden', 'true');
      document.body.appendChild(layer);
    }
    const { default: Box } = await import('@3d-dice/dice-box-threejs');
    const b = new Box('#dice-3d', {
      assetPath: ASSETS,
      sounds: s.sound,
      volume: s.volume,
      shadows: true,
      baseScale: Math.round(100 * s.size),
      strength: s.strength,
      theme_customColorset: {
        name: `dnd55-${Date.now()}`,
        foreground: s.label,
        background,
        outline: s.label === '#ffffff' ? '#1a1410' : 'none',
        texture: s.texture,
        material: s.material,
      },
    });
    await b.initialize();
    steadyThrow(b);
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
export async function roll3d(dice: Die[], settings = getDiceSettings()): Promise<void> {
  finishPrevious?.();
  const shown = dice.filter((d) => SHAPES.includes(d.sides) && d.value >= 1 && d.value <= d.sides);
  if (!shown.length || !settings.enabled) return;
  const b = await load(settings);
  if (!b || !layer) return;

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
      hideTimer = window.setTimeout(() => hide(), settings.holdMs);
      done();
    };
    const limit = setTimeout(settle, MAX_WAIT_MS);
    finishPrevious = done;
    b.roll(notation).then(settle, settle);
  });
}
