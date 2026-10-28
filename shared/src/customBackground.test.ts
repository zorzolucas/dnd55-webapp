import { describe, expect, it } from 'vitest';
import type { CatalogBackground } from './catalog5etools';
import { CUSTOM_BACKGROUND_GP, customBackground, isCustomBackground } from './customBackground';
import { allocate, grantSources } from './proficiencies';

const sage = {
  name: 'Sage',
  source: 'PHB',
  legacy: true,
  superseded: false,
  abilities: [],
  feat: '',
  skills: ['arcana', 'history'],
  skillText: '',
  tools: '',
  languages: '',
  grants: { fixed: [], choices: [] },
  equipment: [[{ key: '_', items: [{ name: 'Ink', quantity: 1 }], gp: 10 }]],
  traits: [{ name: 'Researcher', text: 'You know where to find information.' }],
} as unknown as CatalogBackground;

describe('antecedente personalizado', () => {
  it('5.5: atributos e talento livres, 2 perícias, 1 ferramenta e 50 PO', () => {
    const b = customBackground('55', { name: ' Caçador ' });
    expect(b.name).toBe('Caçador');
    expect(isCustomBackground(b)).toBe(true);
    expect(b.abilities).toEqual([]);
    expect(b.featRef).toBeUndefined();
    expect(b.equipment).toEqual([[{ key: '_', items: [], gp: CUSTOM_BACKGROUND_GP }]]);
    const alloc = allocate(grantSources('background', 'Antecedente', b.grants), {
      background: ['skill:arcana', 'skill:stealth'],
      'background@tool': ["tool:Thieves' Tools"],
    });
    expect(alloc.keys).toEqual(['skill:arcana', 'skill:stealth', "tool:Thieves' Tools"]);
    expect(alloc.missing).toBe(0);
  });

  it('2014: 2 perícias e 2 entre ferramentas e idiomas, sem atributos', () => {
    const b = customBackground('2014', { name: 'Exilado', base: sage });
    expect(b.legacy).toBe(true);
    expect(b.traits).toEqual(sage.traits);
    expect(b.equipment).toEqual(sage.equipment);
    const alloc = allocate(grantSources('background', 'Antecedente', b.grants), {
      background: ['skill:history', 'skill:insight'],
      'background@tool': ['lang:Elvish', "tool:Thieves' Tools"],
    });
    expect(alloc.total).toEqual({ skill: 2, tool: 2, lang: 0 });
    expect(alloc.keys).toContain('lang:Elvish');
    expect(alloc.missing).toBe(0);
  });

  it('2014: característica própria substitui a do antecedente-base', () => {
    const own = { name: 'Contatos no porto', text: 'Consegue passagem de navio.' };
    expect(customBackground('2014', { name: 'Marujo', base: sage, feature: own }).traits).toEqual([own]);
    expect(customBackground('2014', { name: 'Marujo', feature: { name: ' ', text: '' } }).traits).toEqual([]);
  });
});
