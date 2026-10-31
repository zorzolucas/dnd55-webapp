import { describe, expect, it } from 'vitest';
import { newCharacterSheet } from './character';
import { applyLevelGate, canLevelUp } from './levelUp';

const at = (level: number, levelUps = 0) => {
  const s = structuredClone(newCharacterSheet('Thorin', 'fighter'));
  s.classes[0].level = level;
  s.levelUps = levelUps;
  return s;
};
const player = { gm: false, inCampaign: true };
const gm = { gm: true, inCampaign: true };

describe('subir de nível liberado pelo mestre', () => {
  it('jogador em campanha só sobe o que o mestre liberou, e gasta a liberação', () => {
    expect(canLevelUp(at(3), player)).toBe(false);
    expect(applyLevelGate(at(3), at(4), player)).toBeNull();
    expect(applyLevelGate(at(3, 1), at(4), player)?.levelUps).toBe(0);
    expect(applyLevelGate(at(3, 1), at(5), player)).toBeNull();
    expect(applyLevelGate(at(3, 2), at(5), player)?.levelUps).toBe(0);
  });

  it('jogador não mexe na liberação; outras edições passam', () => {
    expect(applyLevelGate(at(3), at(3, 5), player)?.levelUps).toBe(0);
    expect(applyLevelGate(at(3, 1), at(3, 0), player)?.levelUps).toBe(1);
    expect(applyLevelGate(at(3), at(2), player)?.classes[0].level).toBe(2);
  });

  it('mestre libera e sobe à vontade; sem campanha o dono sobe sozinho', () => {
    expect(applyLevelGate(at(3), at(3, 1), gm)?.levelUps).toBe(1);
    expect(applyLevelGate(at(3), at(4), gm)?.levelUps).toBe(0);
    expect(applyLevelGate(at(3, 2), at(4, 2), gm)?.levelUps).toBe(1);
    const solo = { gm: false, inCampaign: false };
    expect(canLevelUp(at(3), solo)).toBe(true);
    expect(applyLevelGate(at(3), at(4), solo)).not.toBeNull();
  });
});
