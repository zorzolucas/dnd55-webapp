import { Router } from 'express';
import { z } from 'zod';
import { CAMPAIGN_ROLL_LIMIT, rollRecordSchema, type CampaignRollsDto, type RollEntry } from '@dnd55/shared';
import { requireUser } from '../auth';
import { campaignRole } from '../access';
import { newId, now, type Db } from '../db';

interface RollRow {
  id: string;
  user_id: string;
  display_name: string;
  data: string;
  created_at: string;
}

const toEntry = (r: RollRow): RollEntry => ({
  ...rollRecordSchema.parse(JSON.parse(r.data)),
  id: r.id,
  at: r.created_at,
  userId: r.user_id,
  userName: r.display_name,
});

// Histórico de rolagens da mesa (/api/campaigns/:id/rolls). Qualquer membro rola e vê;
// rolagens só para o mestre (monstros no combate) ficam escondidas dos outros jogadores.
export function rollRoutes(db: Db) {
  const r = Router();
  r.use(requireUser);

  // ?since=ISO devolve só as mais novas (polling da janela de histórico).
  r.get('/:id/rolls', async (req, res) => {
    const uid = req.user!.id;
    const role = await campaignRole(db, req.params.id, uid);
    if (!role) return void res.status(404).json({ error: 'Campanha não encontrada.' });
    const since = z.string().max(40).optional().parse(req.query.since) ?? '';
    const c = (await db.get<{ name: string }>('SELECT name FROM campaigns WHERE id = ?', req.params.id))!;
    const rows = await db.all<RollRow>(
      `SELECT r.id, r.user_id, u.display_name, r.data, r.created_at FROM campaign_rolls r
       JOIN users u ON u.id = r.user_id
       WHERE r.campaign_id = ? AND r.created_at > ? AND (r.gm_only = 0 OR r.user_id = ? OR ? = 'gm')
       ORDER BY r.created_at DESC, r.id DESC LIMIT 50`,
      req.params.id,
      since,
      uid,
      role,
    );
    const dto: CampaignRollsDto = { campaignId: req.params.id, campaignName: c.name, role, rolls: rows.reverse().map(toEntry) };
    res.json(dto);
  });

  r.post('/:id/rolls', async (req, res) => {
    const uid = req.user!.id;
    if (!(await campaignRole(db, req.params.id, uid))) return void res.status(404).json({ error: 'Campanha não encontrada.' });
    const record = rollRecordSchema.parse(req.body);
    const id = newId();
    const at = now();
    await db.tx(async (t) => {
      await t.run(
        'INSERT INTO campaign_rolls (id, campaign_id, user_id, gm_only, data, created_at) VALUES (?, ?, ?, ?, ?, ?)',
        id,
        req.params.id,
        uid,
        record.gmOnly ? 1 : 0,
        JSON.stringify(record),
        at,
      );
      await t.run(
        `DELETE FROM campaign_rolls WHERE campaign_id = ? AND id NOT IN (
           SELECT id FROM campaign_rolls WHERE campaign_id = ? ORDER BY created_at DESC LIMIT ${CAMPAIGN_ROLL_LIMIT})`,
        req.params.id,
        req.params.id,
      );
    });
    const user = (await db.get<{ display_name: string }>('SELECT display_name FROM users WHERE id = ?', uid))!;
    res.status(201).json(toEntry({ id, user_id: uid, display_name: user.display_name, data: JSON.stringify(record), created_at: at }));
  });

  return r;
}
