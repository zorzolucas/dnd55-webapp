import type { Access } from '@dnd55/shared';
import type { Db } from './db';

// Dono edita tudo; mestre de uma campanha onde a ficha está também edita
// (ajustar PV, condições...); demais membros da campanha só visualizam.
export function characterAccess(db: Db, characterId: string, userId: string): Access | null {
  const row = db.prepare('SELECT owner_id FROM characters WHERE id = ?').get(characterId) as
    | { owner_id: string }
    | undefined;
  if (!row) return null;
  if (row.owner_id === userId) return 'owner';
  const roles = db
    .prepare(
      `SELECT m.role FROM campaign_characters cc
       JOIN campaign_members m ON m.campaign_id = cc.campaign_id
       WHERE cc.character_id = ? AND m.user_id = ?`,
    )
    .all(characterId, userId) as { role: string }[];
  if (roles.some((r) => r.role === 'gm')) return 'edit';
  if (roles.length) return 'view';
  return null;
}

export function campaignRole(db: Db, campaignId: string, userId: string): 'gm' | 'player' | null {
  const row = db
    .prepare('SELECT role FROM campaign_members WHERE campaign_id = ? AND user_id = ?')
    .get(campaignId, userId) as { role: 'gm' | 'player' } | undefined;
  return row?.role ?? null;
}
