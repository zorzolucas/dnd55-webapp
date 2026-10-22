// Dados de regras do D&D 5.5e (Player's Handbook 2024 / SRD 5.2).
// Só o que é necessário para calcular a ficha; textos de regras ficam de fora.

// Edições do app. Cada campanha, ficha e monstro é de uma delas; regras e catálogo seguem a edição.
export type Edition = '55' | '2014';
export const EDITIONS: Record<Edition, { name: string; short: string; rules: string }> = {
  '55': { name: 'D&D 5.5 (2024)', short: '5.5', rules: 'Regras 2024: PHB/DMG/MM 2024, Ravenloft, Forgotten Realms, Eberron e Arcana Unleashed' },
  '2014': { name: 'D&D 5e (2014)', short: '5e', rules: 'Regras 2014: PHB/DMG/MM 2014 e todo o material anterior às regras 2024' },
};
export const EDITION_KEYS = Object.keys(EDITIONS) as Edition[];

export const ABILITIES = ['str', 'dex', 'con', 'int', 'wis', 'cha'] as const;
export type Ability = (typeof ABILITIES)[number];

export const ABILITY_NAMES: Record<Ability, string> = {
  str: 'Força',
  dex: 'Destreza',
  con: 'Constituição',
  int: 'Inteligência',
  wis: 'Sabedoria',
  cha: 'Carisma',
};

export const ABILITY_ABBR: Record<Ability, string> = {
  str: 'FOR',
  dex: 'DES',
  con: 'CON',
  int: 'INT',
  wis: 'SAB',
  cha: 'CAR',
};

export const SKILLS = {
  acrobatics: { name: 'Acrobacia', ability: 'dex' },
  animalHandling: { name: 'Adestrar Animais', ability: 'wis' },
  arcana: { name: 'Arcanismo', ability: 'int' },
  athletics: { name: 'Atletismo', ability: 'str' },
  deception: { name: 'Enganação', ability: 'cha' },
  history: { name: 'História', ability: 'int' },
  insight: { name: 'Intuição', ability: 'wis' },
  intimidation: { name: 'Intimidação', ability: 'cha' },
  investigation: { name: 'Investigação', ability: 'int' },
  medicine: { name: 'Medicina', ability: 'wis' },
  nature: { name: 'Natureza', ability: 'int' },
  perception: { name: 'Percepção', ability: 'wis' },
  performance: { name: 'Atuação', ability: 'cha' },
  persuasion: { name: 'Persuasão', ability: 'cha' },
  religion: { name: 'Religião', ability: 'int' },
  sleightOfHand: { name: 'Prestidigitação', ability: 'dex' },
  stealth: { name: 'Furtividade', ability: 'dex' },
  survival: { name: 'Sobrevivência', ability: 'wis' },
} as const satisfies Record<string, { name: string; ability: Ability }>;
export type Skill = keyof typeof SKILLS;
export const SKILL_KEYS = Object.keys(SKILLS) as Skill[];

export interface ClassInfo {
  name: string;
  hitDie: 6 | 8 | 10 | 12;
  saves: [Ability, Ability];
  spellcasting?: Ability;
}

export const CLASSES = {
  barbarian: { name: 'Bárbaro', hitDie: 12, saves: ['str', 'con'] },
  bard: { name: 'Bardo', hitDie: 8, saves: ['dex', 'cha'], spellcasting: 'cha' },
  cleric: { name: 'Clérigo', hitDie: 8, saves: ['wis', 'cha'], spellcasting: 'wis' },
  druid: { name: 'Druida', hitDie: 8, saves: ['int', 'wis'], spellcasting: 'wis' },
  fighter: { name: 'Guerreiro', hitDie: 10, saves: ['str', 'con'] },
  monk: { name: 'Monge', hitDie: 8, saves: ['str', 'dex'] },
  paladin: { name: 'Paladino', hitDie: 10, saves: ['wis', 'cha'], spellcasting: 'cha' },
  ranger: { name: 'Patrulheiro', hitDie: 10, saves: ['str', 'dex'], spellcasting: 'wis' },
  rogue: { name: 'Ladino', hitDie: 8, saves: ['dex', 'int'] },
  sorcerer: { name: 'Feiticeiro', hitDie: 6, saves: ['con', 'cha'], spellcasting: 'cha' },
  warlock: { name: 'Bruxo', hitDie: 8, saves: ['wis', 'cha'], spellcasting: 'cha' },
  wizard: { name: 'Mago', hitDie: 6, saves: ['int', 'wis'], spellcasting: 'int' },
  // Fora do SRD (Eberron); aparece com o catálogo do 5etools.
  artificer: { name: 'Artífice', hitDie: 8, saves: ['con', 'int'], spellcasting: 'int' },
} as const satisfies Record<string, ClassInfo>;
export type ClassId = keyof typeof CLASSES;
export const CLASS_IDS = Object.keys(CLASSES) as ClassId[];

// Espécies do PHB 2024 (a ficha aceita texto livre também).
export const SPECIES = [
  'Aasimar',
  'Anão',
  'Draconato',
  'Elfo',
  'Gnomo',
  'Golias',
  'Halfling',
  'Humano',
  'Orc',
  'Tiefling',
];

// Raças e antecedentes do PHB 2014, para quando não há o catálogo do 5etools.
export const SPECIES_2014 = ['Anão', 'Draconato', 'Elfo', 'Gnomo', 'Halfling', 'Humano', 'Meio-Elfo', 'Meio-Orc', 'Tiefling'];
export const BACKGROUNDS_2014 = [
  'Acólito',
  'Artesão de Guilda',
  'Artista',
  'Charlatão',
  'Criminoso',
  'Eremita',
  'Forasteiro',
  'Herói do Povo',
  'Marinheiro',
  'Nobre',
  'Órfão',
  'Sábio',
  'Soldado',
];

// Antecedentes do PHB 2024 (a ficha aceita texto livre também).
export const BACKGROUNDS = [
  'Acólito',
  'Artesão',
  'Charlatão',
  'Criminoso',
  'Animador',
  'Fazendeiro',
  'Guarda',
  'Guia',
  'Eremita',
  'Mercador',
  'Nobre',
  'Sábio',
  'Marinheiro',
  'Escriba',
  'Soldado',
  'Andarilho',
];

// Condições 2024. Exaustão é tratada à parte (níveis 1-6).
export const CONDITIONS = {
  blinded: 'Cego',
  charmed: 'Enfeitiçado',
  deafened: 'Surdo',
  frightened: 'Amedrontado',
  grappled: 'Agarrado',
  incapacitated: 'Incapacitado',
  invisible: 'Invisível',
  paralyzed: 'Paralisado',
  petrified: 'Petrificado',
  poisoned: 'Envenenado',
  prone: 'Caído',
  restrained: 'Contido',
  stunned: 'Atordoado',
  unconscious: 'Inconsciente',
} as const;
export type Condition = keyof typeof CONDITIONS;
export const CONDITION_KEYS = Object.keys(CONDITIONS) as Condition[];
