import type { Ability } from './data';

// Pré-requisitos de talentos e opções de classe (Invocações, Manobras…) do 5etools,
// conferidos contra o personagem em criação. Nomes sempre em minúsculas, em inglês.

export interface CatalogRequirement {
  level?: number; // nível de personagem
  classLevel?: { name: string; level: number }; // nível na classe (conta multiclasse)
  subclass?: string;
  abilities?: Partial<Record<Ability, number>>[]; // qualquer um basta
  species?: string[];
  feats?: string[];
  features?: string[];
  optionalFeatures?: string[]; // todas
  spells?: string[];
  cantripOf?: string; // um truque dessa classe
  spellcasting?: boolean;
  armor?: string[];
}

export interface RequirementContext {
  level: number;
  classLevels: Record<string, number>;
  subclasses: string[];
  abilities?: Record<Ability, number>; // sem valores ainda: não confere atributo
  species: string;
  feats: string[];
  features: string[];
  optionalFeatures: string[];
  spells: string[];
  cantripClasses: string[];
  spellcaster: boolean;
  armor: string[];
}

function meets(r: CatalogRequirement, c: RequirementContext): boolean {
  if (r.level && c.level < r.level) return false;
  if (r.classLevel && (c.classLevels[r.classLevel.name] ?? 0) < r.classLevel.level) return false;
  if (r.subclass && !c.subclasses.some((s) => s.includes(r.subclass!) || r.subclass!.includes(s))) return false;
  if (r.abilities?.length && c.abilities && !r.abilities.some((a) => Object.entries(a).every(([k, n]) => c.abilities![k as Ability] >= (n ?? 0))))
    return false;
  if (r.species?.length && !r.species.some((s) => c.species.startsWith(s) || c.species.includes(`${s} (`))) return false;
  if (r.feats?.some((f) => !c.feats.some((x) => x.startsWith(f)))) return false;
  if (r.features?.some((f) => !c.features.includes(f))) return false;
  if (r.optionalFeatures?.some((f) => !c.optionalFeatures.includes(f))) return false;
  if (r.spells?.some((s) => !c.spells.includes(s))) return false;
  if (r.cantripOf && !c.cantripClasses.includes(r.cantripOf)) return false;
  if (r.spellcasting && !c.spellcaster) return false;
  if (r.armor?.some((a) => !c.armor.includes(a))) return false;
  return true;
}

// Sem pré-requisito, ou qualquer uma das alternativas atendida.
export function meetsRequirements(reqs: CatalogRequirement[] | undefined, c: RequirementContext): boolean {
  return !reqs?.length || reqs.some((r) => meets(r, c));
}

// Opções que não podem ser escolhidas juntas: só um Pacto (Pact of the Blade, Chain,
// Tome…) por personagem.
export function exclusiveGroup(name: string): string | undefined {
  if (/^pact of the /i.test(name)) return 'pact';
  return undefined;
}
