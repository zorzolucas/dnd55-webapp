import { z } from 'zod';

// Histórico de rolagens. Cada rolagem guarda o tipo, o que foi rolado e os dados
// separados dos modificadores, para a tela montar "d20 (14) + 5 = 19" no idioma de
// quem lê. Fica no navegador de quem rolou e, se a ficha está numa campanha, também
// no histórico da mesa (o mestre vê as rolagens dos jogadores).

export const ROLL_KINDS = ['attack', 'damage', 'check', 'save', 'skill', 'initiative', 'hp', 'other'] as const;
export type RollKind = (typeof ROLL_KINDS)[number];

export const ROLL_KIND_NAMES: Record<RollKind, string> = {
  attack: 'Ataque',
  damage: 'Dano',
  check: 'Teste',
  save: 'Salvaguarda',
  skill: 'Perícia',
  initiative: 'Iniciativa',
  hp: 'Pontos de vida',
  other: 'Rolagem',
};

export const rollRecordSchema = z.object({
  kind: z.enum(ROLL_KINDS),
  label: z.string().max(160),
  source: z.string().max(120).default(''), // personagem ou monstro que rolou
  total: z.number().int(),
  // Rolagem de d20: um dado, ou dois com vantagem/desvantagem (vale o maior/menor).
  d20: z
    .object({
      rolls: z.array(z.number().int().min(1).max(20)).min(1).max(2),
      bonus: z.number().int(),
      mode: z.enum(['normal', 'advantage', 'disadvantage']),
    })
    .optional(),
  // Fórmula livre (dano, PV): "2d6 (3, 5) + 3", como rollDice devolve.
  detail: z.string().max(400).default(''),
  outcome: z.enum(['crit', 'fumble']).optional(),
  gmOnly: z.boolean().default(false), // na mesa: só o mestre (e quem rolou) vê
});
export type RollRecord = z.infer<typeof rollRecordSchema>;
export type RollRecordInput = z.input<typeof rollRecordSchema>;

export interface RollEntry extends RollRecord {
  id: string;
  at: string; // ISO
  userId?: string; // na mesa: quem rolou
  userName?: string;
}

export interface CampaignRollsDto {
  campaignId: string;
  campaignName: string;
  role: 'gm' | 'player';
  rolls: RollEntry[]; // mais antigas primeiro
}

// Quantas rolagens a mesa guarda (as mais antigas saem).
export const CAMPAIGN_ROLL_LIMIT = 200;
