import type { CatalogBackground, CatalogTrait } from './catalog5etools';
import type { Edition } from './data';
import { ALL_SKILL_KEYS, ALL_TOOL_KEYS, ANY_LANGUAGE_KEYS } from './proficiencies';

// Antecedente personalizado, montado como um antecedente do catálogo para seguir o
// mesmo caminho na criação de ficha (proficiências, talento, equipamento e traços).
//
// - 5.5 (PHB 2024): três atributos à escolha (+2/+1 ou +1/+1/+1), um talento de origem,
//   2 perícias, 1 ferramenta e 50 PO de equipamento.
// - 5e (PHB 2014, "Customizing a Background"): 2 perícias, 2 entre ferramentas e
//   idiomas, uma característica (de outro antecedente ou criada com o mestre) e o
//   equipamento de um antecedente; sem aumento de atributo nem talento.

export const CUSTOM_BACKGROUND_SOURCE = 'Custom';
export const CUSTOM_BACKGROUND_GP = 50;

export const isCustomBackground = (b?: { source: string }) => b?.source === CUSTOM_BACKGROUND_SOURCE;

export interface CustomBackgroundInput {
  name: string;
  // 2014: antecedente de onde vêm a característica e o equipamento.
  base?: CatalogBackground;
  // 2014: característica própria (substitui a do antecedente-base).
  feature?: CatalogTrait;
}

export function customBackground(edition: Edition, input: CustomBackgroundInput): CatalogBackground {
  const is2014 = edition === '2014';
  const skills = { from: ALL_SKILL_KEYS, count: 2 };
  const feature = input.feature?.name.trim() ? input.feature : undefined;
  return {
    name: input.name.trim(),
    source: CUSTOM_BACKGROUND_SOURCE,
    legacy: is2014,
    superseded: false,
    abilities: [],
    feat: '',
    skills: [],
    skillText: '',
    tools: '',
    languages: '',
    grants: {
      fixed: [],
      choices: is2014
        ? [skills, { from: [...ALL_TOOL_KEYS, ...ANY_LANGUAGE_KEYS], count: 2 }]
        : [skills, { from: ALL_TOOL_KEYS, count: 1 }],
    },
    equipment: is2014
      ? (input.base?.equipment ?? [])
      : [[{ key: '_', items: [], gp: CUSTOM_BACKGROUND_GP }]],
    traits: is2014 ? (feature ? [feature] : (input.base?.traits ?? [])) : [],
  };
}
