import { z } from 'zod';
import type { CharacterSheet } from './character';
import { EDITION_KEYS, type Condition, type Edition } from './data';
import type { CombatHp, Combatant, EncounterStatus, Health } from './encounter';
import { monsterSchema, type Monster, type Size } from './monster';

// Contratos entre web e server.

export const registerSchema = z.object({
  email: z.email().max(200),
  displayName: z.string().min(1).max(60),
  password: z.string().min(8).max(200),
});
export const loginSchema = z.object({ email: z.email(), password: z.string().min(1) });
export const forgotPasswordSchema = z.object({ email: z.email(), locale: z.enum(['pt', 'en']).optional() });
export const resetPasswordSchema = z.object({
  token: z.string().min(1).max(200),
  password: z.string().min(8).max(200),
});

export interface User {
  id: string;
  email: string;
  displayName: string;
}

export interface AuthResponse {
  token: string;
  user: User;
}

export type Access = 'owner' | 'edit' | 'view';

export interface CharacterSummary {
  id: string;
  name: string;
  classLabel: string;
  level: number;
  species: string;
  edition: Edition;
  ownerId: string;
  ownerName: string;
  access: Access;
  updatedAt: string;
}

export interface CharacterDto {
  id: string;
  ownerId: string;
  ownerName: string;
  version: number; // controle otimista de concorrência (mestre e jogador editando juntos)
  access: Access;
  shareToken: string | null;
  campaignIds: string[];
  gm?: boolean; // quem pede é mestre de uma campanha da ficha (libera itens mágicos no Mercado)
  data: CharacterSheet;
  updatedAt: string;
}

export const campaignCreateSchema = z.object({
  name: z.string().min(1).max(80),
  description: z.string().max(2000).default(''),
  edition: z.enum(EDITION_KEYS as [Edition, ...Edition[]]).default('55'),
});

export interface CampaignDto {
  id: string;
  name: string;
  description: string;
  edition: Edition; // fichas, monstros e regras da campanha seguem esta edição
  role: 'gm' | 'player';
  inviteCode?: string; // só o mestre vê
  discordWebhook?: string; // só o mestre vê; '' = sem Discord
  members: { userId: string; displayName: string; role: 'gm' | 'player' }[];
  characters: CharacterSummary[];
}

// Monstros: só o dono e os mestres da campanha ligada veem (statblocks são do mestre).
export interface MonsterSummary {
  id: string;
  name: string;
  size: string;
  type: string;
  cr: string;
  origin: 'custom' | 'import';
  source: string; // livro de origem na importação (ex.: XMM)
  image: string; // retrato ('' = só a inicial)
  // Para os filtros do bestiário:
  sizes: Size[];
  typeKey: string; // chave do tipo base (humanoid, dragon…), como no catálogo
  edition: Edition; // edição da mesa
  sourceEdition: 'custom' | '55' | 'pre55'; // edição do livro de origem
  legendary: boolean;
  spellcaster: boolean;
  campaignId: string | null;
  ownerName: string;
  access: Exclude<Access, 'view'>;
  updatedAt: string;
}

export interface MonsterDto {
  id: string;
  ownerId: string;
  ownerName: string;
  campaignId: string | null;
  origin: 'custom' | 'import';
  version: number;
  access: Exclude<Access, 'view'>;
  data: Monster;
  updatedAt: string;
}

export const monsterCreateSchema = z.object({
  data: monsterSchema,
  campaignId: z.string().nullable().default(null),
});

// Importação em lotes (o navegador converte o JSON do 5etools e envia aos poucos).
export const MONSTER_IMPORT_BATCH = 50;
export const monsterImportSchema = z.object({
  monsters: z.array(monsterSchema).min(1).max(MONSTER_IMPORT_BATCH),
  campaignId: z.string().nullable().default(null),
});

// Catálogo opcional do 5etools (pasta data/5etools ou FIVETOOLS_URL no servidor).
export interface CatalogSources {
  available: boolean;
  sources: { id: string; file: string }[];
  published?: Record<string, string>; // data de cada livro (pré-5.5 x 5.5)
}

// Combates (encontros) de uma campanha. O mestre controla tudo; jogadores veem
// a ordem e os próprios personagens, e só o estado geral dos monstros.
export const encounterCreateSchema = z.object({ name: z.string().min(1).max(80) });

export interface EncounterSummary {
  id: string;
  name: string;
  status: EncounterStatus;
  round: number;
  combatants: number;
  updatedAt: string;
}

export interface CombatantView {
  id: string;
  kind: Combatant['kind'];
  refId: string | null; // ficha (personagem) ou monstro; só para o mestre e o dono da ficha
  name: string;
  initiative: number | null;
  initiativeBonus: number;
  hidden: boolean;
  health: Health;
  conditions: Condition[];
  canEdit: boolean; // mestre, ou dono da ficha do personagem
  ownerName?: string; // jogador dono da ficha
  image?: string; // retrato do monstro
  level?: number; // personagens, para a dificuldade
  // Números ficam ocultos dos jogadores, exceto no personagem do próprio jogador.
  ac?: number;
  hp?: CombatHp;
  cr?: string;
  xp?: number;
  notes?: string;
  missing?: boolean; // a ficha foi excluída ou saiu da campanha
}

export interface EncounterDto {
  id: string;
  campaignId: string;
  campaignName: string;
  edition: Edition;
  name: string;
  role: 'gm' | 'player';
  status: EncounterStatus;
  round: number;
  turnId: string | null; // para jogadores, null se a vez é de um combatente oculto
  version: number;
  etag: string; // muda quando o encontro ou uma das fichas muda (para o polling)
  combatants: CombatantView[];
  log: { round: number; text: string }[];
  updatedAt: string;
}
