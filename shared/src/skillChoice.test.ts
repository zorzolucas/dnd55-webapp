import { describe, expect, it } from 'vitest';
import { allocateSkills, type SkillSource } from './skillChoice';

const warlock: SkillSource = {
  id: 'class',
  label: 'Bruxo',
  fixed: [],
  choice: { count: 2, from: ['arcana', 'deception', 'history', 'insight', 'intimidation', 'stealth'] },
};
const wayfarer: SkillSource = { id: 'background', label: 'Andarilho', fixed: ['insight', 'stealth'] };
const human: SkillSource = { id: 'species', label: 'Humano', fixed: [], choice: { count: 1, from: ['insight', 'perception', 'arcana'] } };

describe('allocateSkills', () => {
  it('trava as perícias do antecedente e limita cada área', () => {
    const a = allocateSkills([warlock, wayfarer, human], {
      class: ['insight', 'arcana', 'deception', 'history'],
      species: ['arcana', 'perception'],
    });
    expect(a.owner.insight).toBe('background');
    // Intuição é do antecedente; Arcanismo ficou com a espécie (vem antes da classe).
    expect(a.sources.find((s) => s.id === 'species')!.chosen).toEqual(['arcana']);
    expect(a.sources.find((s) => s.id === 'class')!.chosen).toEqual(['deception', 'history']);
    expect(a.skills).toHaveLength(5);
    expect(a.total).toBe(5);
    expect(a.missing).toBe(0);
  });

  it('perícia fixa repetida vira escolha livre', () => {
    const elf: SkillSource = { id: 'species', label: 'Elfo', fixed: ['stealth'] };
    const a = allocateSkills([wayfarer, elf, warlock], { extra: ['stealth', 'medicine'] });
    const extra = a.sources.find((s) => s.id === 'extra')!;
    expect(extra.choice?.count).toBe(1);
    expect(extra.chosen).toEqual(['medicine']);
    expect(a.missing).toBe(2);
  });

  it('customização completa mantém o total e libera qualquer perícia', () => {
    const a = allocateSkills([warlock, wayfarer], { custom: ['medicine', 'nature', 'athletics', 'survival', 'religion'] }, true);
    expect(a.total).toBe(4);
    expect(a.skills).toEqual(['medicine', 'nature', 'athletics', 'survival']);
    expect(a.missing).toBe(0);
  });
});
