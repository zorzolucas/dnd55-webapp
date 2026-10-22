import type { Access, Edition } from '@dnd55/shared';
import type { Db } from './db';

// Dono edita tudo; mestre de uma campanha onde a ficha está também edita
// (ajustar PV, condições...); demais membros da campanha só visualizam.
export async function characterAccess(db: Db, characterId: string, userId: string): Promise<Access | null> {
  const row = await db.get<{ owner_id: string }>('SELECT owner_id FROM characters WHERE id = ?', characterId);
  if (!row) return null;
  if (row.owner_id === userId) return 'owner';
  const roles = await db.all<{ role: string }>(
    `SELECT m.role FROM campaign_characters cc
     JOIN campaign_members m ON m.campaign_id = cc.campaign_id
     WHERE cc.character_id = ? AND m.user_id = ?`,
    characterId,
    userId,
  );
  if (roles.some((r) => r.role === 'gm')) return 'edit';
  if (roles.length) return 'view';
  return null;
}

// Mestre de alguma campanha onde a ficha está (mesmo sendo o dono dela).
export async function isCharacterGm(db: Db, characterId: string, userId: string): Promise<boolean> {
  const row = await db.get(
    `SELECT 1 FROM campaign_characters cc
     JOIN campaign_members m ON m.campaign_id = cc.campaign_id
     WHERE cc.character_id = ? AND m.user_id = ? AND m.role = 'gm'`,
    characterId,
    userId,
  );
  return !!row;
}

export async function campaignEdition(db: Db, campaignId: string): Promise<Edition | null> {
  const row = await db.get<{ edition: Edition }>('SELECT edition FROM campaigns WHERE id = ?', campaignId);
  return row?.edition ?? null;
}

export async function campaignRole(db: Db, campaignId: string, userId: string): Promise<'gm' | 'player' | null> {
  const row = await db.get<{ role: 'gm' | 'player' }>(
    'SELECT role FROM campaign_members WHERE campaign_id = ? AND user_id = ?',
    campaignId,
    userId,
  );
  return row?.role ?? null;
}

// Monstros são do mestre: o dono edita tudo; se estiver numa campanha, os
// mestres dela também editam (para usar no combate). Jogadores não veem.
export async function monsterAccess(db: Db, monsterId: string, userId: string): Promise<'owner' | 'edit' | null> {
  const row = await db.get<{ owner_id: string; campaign_id: string | null }>(
    'SELECT owner_id, campaign_id FROM monsters WHERE id = ?',
    monsterId,
  );
  if (!row) return null;
  if (row.owner_id === userId) return 'owner';
  if (row.campaign_id && (await campaignRole(db, row.campaign_id, userId)) === 'gm') return 'edit';
  return null;
}
