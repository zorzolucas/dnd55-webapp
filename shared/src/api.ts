import { z } from 'zod';
import type { CharacterSheet } from './character';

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
