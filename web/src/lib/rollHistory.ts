// Histórico das rolagens feitas neste navegador (ficha, monstros, iniciativa do combate).
// Fica só no navegador de quem rolou, com as últimas MAX_ROLLS rolagens.

export type RollType = 'attack' | 'damage' | 'save' | 'check' | 'skill' | 'initiative' | 'hp' | 'other';
export type RollMode = 'normal' | 'advantage' | 'disadvantage';

// Nomes mostrados com t() (dicionário em web/src/i18n/en.ts).
export const ROLL_TYPES: Record<RollType, string> = {
  attack: 'Ataque',
  damage: 'Dano',
  save: 'Salvaguarda',
  check: 'Teste de atributo',
  skill: 'Perícia',
  initiative: 'Iniciativa',
  hp: 'Pontos de vida',
  other: 'Outra',
};

export interface RollRecord {
  id: number;
  at: number; // Date.now()
  type: RollType;
  source: string; // personagem ou monstro ('' = sem dono)
  label: string;
  total: number;
  outcome: 'normal' | 'crit' | 'fumble';
  // d20 com bônus: os dois dados quando há vantagem/desvantagem
  d20?: { rolls: number[]; mode: RollMode; bonus: number };
  // fórmula (dano, PV): "2d6 (6, 6) + 3", como rollDice devolve
  detail?: string;
}

export const MAX_ROLLS = 100;
const KEY = 'dnd55.rolagens';

export function loadRolls(): RollRecord[] {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    if (Array.isArray(saved)) return saved.filter((r) => r && typeof r.total === 'number' && r.type in ROLL_TYPES).slice(0, MAX_ROLLS);
  } catch {
    // sem armazenamento local ou valor estragado: começa vazio
  }
  return [];
}

export function saveRolls(rolls: RollRecord[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(rolls.slice(0, MAX_ROLLS)));
  } catch {
    // só não fica salvo
  }
}

// O d20 que vale: o maior com vantagem, o menor com desvantagem.
export function keptDie(d20: NonNullable<RollRecord['d20']>): number {
  const { rolls, mode } = d20;
  return mode === 'advantage' ? Math.max(...rolls) : mode === 'disadvantage' ? Math.min(...rolls) : rolls[0];
}

// Partes da conta "dado + modificadores = total" para mostrar. `dropped` é o índice do
// d20 descartado na vantagem/desvantagem.
export function rollParts(r: RollRecord): { dice: string; rolls: number[]; dropped: number; modifier: string } {
  if (r.d20) {
    const kept = keptDie(r.d20);
    const dropped = r.d20.rolls.length > 1 ? (r.d20.rolls.indexOf(kept) === 0 ? 1 : 0) : -1;
    return {
      dice: r.d20.rolls.length > 1 ? '2d20' : 'd20',
      rolls: r.d20.rolls,
      dropped,
      modifier: r.d20.bonus > 0 ? `+ ${r.d20.bonus}` : r.d20.bonus < 0 ? `- ${-r.d20.bonus}` : '',
    };
  }
  return { dice: r.detail ?? '', rolls: [], dropped: -1, modifier: '' };
}
