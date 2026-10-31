import { z } from 'zod';
import { ABILITIES, CLASS_IDS, CONDITION_KEYS, EDITION_KEYS, SKILL_KEYS, type Edition } from './data';

// Ficha de personagem armazenada como documento JSON versionado (schemaVersion).
// Só guardamos o que o jogador decide; valores derivados (modificadores,
// bônus de proficiência, CD de magia...) são calculados em rules.ts.

const abilityScores = z.object(
  Object.fromEntries(ABILITIES.map((a) => [a, z.number().int().min(1).max(30)])) as Record<
    (typeof ABILITIES)[number],
    z.ZodNumber
  >,
);

export const proficiencyLevel = z.enum(['none', 'proficient', 'expertise']);
export type ProficiencyLevel = z.infer<typeof proficiencyLevel>;

export const classEntrySchema = z.object({
  classId: z.enum(CLASS_IDS as [string, ...string[]]),
  subclass: z.string().max(80).default(''),
  level: z.number().int().min(1).max(20),
  // Opção de magias da subclasse (Afinidade da Alma Divina, tipo de Gênio, terreno).
  spellOption: z.string().max(80).optional(),
});
export type ClassEntry = z.infer<typeof classEntrySchema>;

export const attackSchema = z.object({
  id: z.string(),
  itemId: z.string().optional(), // arma do inventário que gerou o ataque

  name: z.string().max(80),
  ability: z.enum(ABILITIES),
  proficient: z.boolean().default(true),
  bonus: z.number().int().default(0), // bônus mágico, etc.
  // true: o +N da arma vem do item ligado (não está em bonus) e só conta com ela equipada.
  itemBonus: z.boolean().optional(),
  damage: z.string().max(40).default(''), // ex.: "1d8"
  damageType: z.string().max(30).default(''),
  mastery: z.string().max(30).default(''), // Weapon Mastery 2024 (Cleave, Vex...)
  notes: z.string().max(200).default(''),
});
export type Attack = z.infer<typeof attackSchema>;

// Dados de armadura e arma do item (do catálogo do 5etools; itens antigos ou digitados
// usam a tabela do livro pelo nome, em equipment.ts).
export const itemArmorSchema = z.object({
  kind: z.enum(['light', 'medium', 'heavy', 'shield']),
  ac: z.number().int().min(0).max(30), // escudo: bônus (+2)
  strength: z.number().int().min(0).max(30).optional(), // FOR mínima (armadura pesada)
  stealth: z.boolean().optional(), // desvantagem em Furtividade
  bonus: z.number().int().min(0).max(5).optional(), // armadura +1, +2...
});
export type ItemArmor = z.infer<typeof itemArmorSchema>;

export const itemWeaponSchema = z.object({
  damage: z.string().max(40),
  damageType: z.string().max(30).default(''),
  versatile: z.string().max(40).optional(), // dano com duas mãos
  ranged: z.boolean().default(false),
  finesse: z.boolean().default(false),
  category: z.string().max(20).default(''), // simple, martial
  mastery: z.string().max(30).default(''),
  properties: z.array(z.string().max(40)).max(12).default([]),
  bonus: z.number().int().min(0).max(5).optional(), // arma +1, +2...
});
export type ItemWeapon = z.infer<typeof itemWeaponSchema>;

// Bônus que um item dá enquanto equipado (e sintonizado, se pedir): Anel de Proteção,
// Pedra da Boa Sorte, Amuleto da Saúde, Varinha do Mago de Guerra... Vêm do catálogo do
// 5etools; itens digitados usam a tabela de equipment.ts pelo nome.
const smallBonus = z.number().int().min(-5).max(10).optional();
export const itemBonusesSchema = z.object({
  ac: smallBonus,
  save: smallBonus, // todas as salvaguardas
  check: smallBonus, // testes de atributo (perícias e iniciativa também)
  proficiency: smallBonus,
  spellAttack: smallBonus,
  spellDc: smallBonus,
  weaponAttack: smallBonus, // ataques com arma
  weaponDamage: smallBonus,
  rangedOnly: z.boolean().optional(), // ataque e dano só com armas à distância (Braceletes de Arquearia)
  unarmored: z.boolean().optional(), // CA só sem armadura nem escudo (Braceletes de Defesa)
  abilitySet: z.partialRecord(z.enum(ABILITIES), z.number().int().min(1).max(30)).optional(), // "sua CON é 19"
  abilityAdd: z.partialRecord(z.enum(ABILITIES), z.number().int().min(-5).max(10)).optional(), // +2, até 20
});
export type ItemBonuses = z.infer<typeof itemBonusesSchema>;

export const itemSchema = z.object({
  id: z.string(),
  name: z.string().max(80),
  quantity: z.number().int().min(0).default(1),
  weight: z.number().min(0).default(0),
  equipped: z.boolean().default(false),
  attuned: z.boolean().default(false),
  notes: z.string().max(500).default(''),
  armor: itemArmorSchema.optional(),
  weapon: itemWeaponSchema.optional(),
  bonuses: itemBonusesSchema.optional(),
  attunement: z.boolean().optional(), // requer sintonização (sem isso, os bônus não contam)
});
export type InventoryItem = z.infer<typeof itemSchema>;

export const featureSchema = z.object({
  id: z.string(),
  name: z.string().max(80),
  source: z.string().max(60).default(''), // classe, espécie, talento de origem...
  description: z.string().max(20000).default(''),
  // Lista de usáveis: true mostra, false esconde; sem valor, decide pelo texto.
  usable: z.boolean().optional(),
  uses: z.object({ max: z.number().int().min(0).max(99), used: z.number().int().min(0).max(99) }).optional(),
  attackId: z.string().optional(), // arma vinculada (Pacto da Lâmina, Guerreiro Maldito)
});

export const spellSchema = z.object({
  id: z.string(),
  name: z.string().max(80),
  level: z.number().int().min(0).max(9),
  prepared: z.boolean().default(false),
  notes: z.string().max(500).default(''),
  // Detalhes opcionais, preenchidos quando a magia vem do catálogo do 5etools.
  source: z.string().max(20).optional(),
  school: z.string().max(30).optional(),
  castingTime: z.string().max(300).optional(),
  range: z.string().max(120).optional(),
  components: z.string().max(300).optional(),
  duration: z.string().max(120).optional(),
  description: z.string().max(12000).optional(),
  // Ataque e dano (do catálogo; sem eles, lidos do texto em equipment.ts).
  attack: z.enum(['melee', 'ranged']).optional(),
  save: z.enum(ABILITIES).optional(),
  damage: z.string().max(40).optional(), // no círculo da magia (truques: no 1º nível)
  damageType: z.string().max(30).optional(),
  upcast: z.string().max(20).optional(), // dados a mais por círculo acima
});
export type Spell = z.infer<typeof spellSchema>;

// Escolhas do assistente de criação, para reabrir a ficha nele depois (edição guiada).
// state é o estado do assistente (só a interface lê); generated guarda o que ele pôs na
// ficha, para a edição trocar só isso e manter o que o jogador acrescentou depois.
const ids = z.array(z.string()).max(2000).default([]);
export const creationSchema = z.object({
  v: z.literal(1),
  state: z.record(z.string(), z.unknown()),
  generated: z
    .object({ features: ids, spells: ids, attacks: ids, items: ids, gp: z.number().int().min(0).default(0) })
    .default({ features: [], spells: [], attacks: [], items: [], gp: 0 }),
});
export type CreationRecord = z.infer<typeof creationSchema>;

const slot = z.object({ max: z.number().int().min(0), used: z.number().int().min(0) });

export const characterSheetSchema = z.object({
  schemaVersion: z.literal(1),
  // Edição de regras da ficha (fichas antigas são 5.5). Só entra em campanhas da mesma edição.
  edition: z.enum(EDITION_KEYS as [Edition, ...Edition[]]).default('55'),
  name: z.string().min(1).max(80),
  playerName: z.string().max(80).default(''),
  species: z.string().max(60).default(''),
  background: z.string().max(60).default(''),
  backgroundDescription: z.string().max(4000).default(''), // antecedente personalizado ou anotações
  alignment: z.string().max(40).default(''),
  size: z.enum(['Tiny', 'Small', 'Medium', 'Large']).default('Medium'),
  xp: z.number().int().min(0).default(0),
  classes: z.array(classEntrySchema).min(1).max(12),
  abilities: abilityScores,
  // Como os valores foram gerados (passos 1, 15-17 do fluxo de criação).
  abilityCreation: z
    .object({
      method: z.enum(['standardArray', 'pointBuy', 'roll', 'manual']),
      base: abilityScores,
      // Bônus do antecedente (2024) ou da raça (2014, que pode ser negativo: Kobold −2 FOR).
      backgroundBonus: z.partialRecord(z.enum(ABILITIES), z.number().int().min(-2).max(2)).default({}),
    })
    .optional(),
  // Sobrescrita opcional das salvaguardas; por padrão vêm da primeira classe.
  saveProficiencies: z.array(z.enum(ABILITIES)).optional(),
  skills: z.partialRecord(z.enum(SKILL_KEYS as [string, ...string[]]), proficiencyLevel).default({}),
  armorClass: z.number().int().min(0).max(40).default(10),
  // auto: CA pelo equipamento (armorClass guarda o valor calculado); manual: o que o jogador digitou.
  acMode: z.enum(['auto', 'manual']).default('manual'),
  acBonus: z.number().int().min(-10).max(20).default(0), // anel de proteção etc. (só no automático)
  speed: z.number().int().min(0).default(30),
  initiativeBonus: z.number().int().default(0), // ex.: talento Alerta
  hp: z.object({
    max: z.number().int().min(1),
    current: z.number().int(),
    temp: z.number().int().min(0).default(0),
  }),
  hitDiceUsed: z.number().int().min(0).default(0),
  deathSaves: z
    .object({ successes: z.number().int().min(0).max(3), failures: z.number().int().min(0).max(3) })
    .default({ successes: 0, failures: 0 }),
  exhaustion: z.number().int().min(0).max(6).default(0),
  conditions: z.array(z.enum(CONDITION_KEYS as [string, ...string[]])).default([]),
  heroicInspiration: z.boolean().default(false),
  languages: z.string().max(500).default(''),
  toolProficiencies: z.string().max(500).default(''),
  weaponProficiencies: z.string().max(500).default(''),
  armorTraining: z
    .object({ light: z.boolean(), medium: z.boolean(), heavy: z.boolean(), shields: z.boolean() })
    .default({ light: false, medium: false, heavy: false, shields: false }),
  originFeat: z.string().max(80).default(''),
  trinket: z.string().max(200).default(''),
  weaponMasteries: z.array(z.string().max(40)).default([]),
  attacks: z.array(attackSchema).default([]),
  features: z.array(featureSchema).default([]), // traços, características e talentos
  spellcasting: z
    .object({
      ability: z.enum(ABILITIES).optional(), // sobrescreve a da classe
      slots: z.array(slot).length(9).default(Array.from({ length: 9 }, () => ({ max: 0, used: 0 }))),
      spells: z.array(spellSchema).default([]),
    })
    .default({ slots: Array.from({ length: 9 }, () => ({ max: 0, used: 0 })), spells: [] }),
  inventory: z.array(itemSchema).default([]),
  currency: z
    .object({
      cp: z.number().int().min(0),
      sp: z.number().int().min(0),
      ep: z.number().int().min(0),
      gp: z.number().int().min(0),
      pp: z.number().int().min(0),
    })
    .default({ cp: 0, sp: 0, ep: 0, gp: 0, pp: 0 }),
  appearance: z.string().max(2000).default(''),
  backstory: z.string().max(10000).default(''),
  notes: z.string().max(10000).default(''),
  creation: creationSchema.optional(),
  // Níveis que o mestre liberou e o jogador ainda não subiu (fichas em campanha).
  levelUps: z.number().int().min(0).max(19).default(0),
});

export type CharacterSheet = z.infer<typeof characterSheetSchema>;

export function newCharacterSheet(name: string, classId = 'fighter', edition: Edition = '55'): CharacterSheet {
  return characterSheetSchema.parse({
    schemaVersion: 1,
    edition,
    name,
    classes: [{ classId, level: 1 }],
    abilities: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 },
    hp: { max: 10, current: 10 },
    acMode: 'auto',
  });
}
