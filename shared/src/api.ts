import { z } from 'zod';
import type { CharacterSheet } from './character';
import { monsterSchema, type Monster } from './monster';

// Contratos entre web e server.

export const registerSchema = z.object({
  email: z.email().max(200),
  displayName: z.string().min(1).max(60),
  password: z.string().min(8).max(200),
});
export const loginSchema = z.object({ email: z.email(), password: z.string().min(1) });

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
  data: CharacterSheet;
  updatedAt: string;
}

export const campaignCreateSchema = z.object({
  name: z.string().min(1).max(80),
  description: z.string().max(2000).default(''),
});

export interface CampaignDto {
  id: string;
  name: string;
  description: string;
  role: 'gm' | 'player';
  inviteCode?: string; // só o mestre vê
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
}
