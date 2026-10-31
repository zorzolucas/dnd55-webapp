import type { CharacterSheet } from './character';
import { totalLevel } from './rules';

// Subir de nível é liberado pelo mestre: numa ficha que está em campanha, quem não é
// mestre dela só ganha os níveis que o mestre liberou (levelUps), e não mexe na
// liberação. O mestre sobe ou libera à vontade. Sem campanha não há mestre, e o dono
// sobe sozinho. Cada nível ganho gasta uma liberação.

export interface LevelGate {
  gm: boolean; // quem salva é mestre de uma campanha da ficha
  inCampaign: boolean;
}

export function canLevelUp(sheet: Pick<CharacterSheet, 'levelUps'>, gate: LevelGate): boolean {
  return gate.gm || !gate.inCampaign || sheet.levelUps > 0;
}

// Ficha a gravar, ou null se o jogador tentou subir mais níveis do que o liberado.
export function applyLevelGate(old: CharacterSheet, next: CharacterSheet, gate: LevelGate): CharacterSheet | null {
  const free = gate.gm || !gate.inCampaign;
  const released = free ? next.levelUps : old.levelUps;
  const gained = totalLevel(next) - totalLevel(old);
  if (!free && gained > released) return null;
  return { ...next, levelUps: Math.max(0, released - Math.max(0, gained)) };
}
