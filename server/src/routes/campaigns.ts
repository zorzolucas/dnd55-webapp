import { randomBytes } from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import { campaignCreateSchema, type CampaignDto } from '@dnd55/shared';
import { requireUser } from '../auth';
import { campaignRole, characterAccess } from '../access';
import { newId, now, type Db } from '../db';
import { getCharacterRow, toSummary } from './characters';

const inviteCode = () => randomBytes(5).toString('base64url').toUpperCase();

export function campaignRoutes(db: Db) {
  const r = Router();
  r.use(requireUser);

  async function load(id: string, userId: string): Promise<CampaignDto | null> {
    const role = await campaignRole(db, id, userId);
    if (!role) return null;
    const c = (await db.get<{
      id: string;
      name: string;
      description: string;
      edition: CampaignDto['edition'];
      invite_code: string;
      discord_webhook: string;
    }>(
      'SELECT id, name, description, edition, invite_code, discord_webhook FROM campaigns WHERE id = ?',
      id,
    ))!;
    const members = await db.all<{ user_id: string; display_name: string; role: 'gm' | 'player' }>(
      `SELECT m.user_id, u.display_name, m.role FROM campaign_members m JOIN users u ON u.id = m.user_id
       WHERE m.campaign_id = ? ORDER BY m.role, u.display_name`,
      id,
    );
    // Jogador só vê as próprias fichas; o mestre vê todas.
    const charIds = await db.all<{ character_id: string }>(
      `SELECT cc.character_id FROM campaign_characters cc JOIN characters c ON c.id = cc.character_id
       WHERE cc.campaign_id = ? AND (? = 'gm' OR c.owner_id = ?)`,
      id,
      role,
      userId,
    );
    return {
      id: c.id,
      name: c.name,
      description: c.description,
      edition: c.edition,
      role,
      inviteCode: role === 'gm' ? c.invite_code : undefined,
      discordWebhook: role === 'gm' ? c.discord_webhook : undefined,
      members: members.map((m) => ({ userId: m.user_id, displayName: m.display_name, role: m.role })),
      characters: await Promise.all(
        charIds.map(async ({ character_id }) =>
          toSummary((await getCharacterRow(db, character_id))!, (await characterAccess(db, character_id, userId))!),
        ),
      ),
    };
  }

  r.get('/', async (req, res) => {
    const ids = await db.all<{ campaign_id: string }>(
      'SELECT campaign_id FROM campaign_members WHERE user_id = ?',
      req.user!.id,
    );
    res.json(await Promise.all(ids.map(({ campaign_id }) => load(campaign_id, req.user!.id))));
  });

  r.post('/', async (req, res) => {
    const body = campaignCreateSchema.parse(req.body);
    const id = newId();
    await db.tx(async (t) => {
      await t.run(
        'INSERT INTO campaigns (id, name, description, edition, invite_code, created_at) VALUES (?, ?, ?, ?, ?, ?)',
        id,
        body.name,
        body.description,
        body.edition,
        inviteCode(),
        now(),
      );
      await t.run("INSERT INTO campaign_members (campaign_id, user_id, role) VALUES (?, ?, 'gm')", id, req.user!.id);
    });
    res.status(201).json(await load(id, req.user!.id));
  });

  r.post('/join', async (req, res) => {
    const code = z.string().min(1).parse(req.body.inviteCode).trim().toUpperCase();
    const c = await db.get<{ id: string }>('SELECT id FROM campaigns WHERE invite_code = ?', code);
    if (!c) return void res.status(404).json({ error: 'Código de convite inválido.' });
    await db.run(
      "INSERT INTO campaign_members (campaign_id, user_id, role) VALUES (?, ?, 'player') ON CONFLICT DO NOTHING",
      c.id,
      req.user!.id,
    );
    res.json(await load(c.id, req.user!.id));
  });

  r.get('/:id', async (req, res) => {
    const dto = await load(req.params.id, req.user!.id);
    if (!dto) return void res.status(404).json({ error: 'Campanha não encontrada.' });
    res.json(dto);
  });

  // Mestre remove um jogador, ou o próprio jogador sai.
  r.delete('/:id/members/:userId', async (req, res) => {
    const role = await campaignRole(db, req.params.id, req.user!.id);
    const self = req.params.userId === req.user!.id;
    if (!role || (!self && role !== 'gm')) return void res.status(403).json({ error: 'Sem permissão.' });
    if (self && role === 'gm') return void res.status(400).json({ error: 'O mestre não pode sair da própria campanha.' });
    await db.tx(async (t) => {
      await t.run(
        `DELETE FROM campaign_characters WHERE campaign_id = ?
         AND character_id IN (SELECT id FROM characters WHERE owner_id = ?)`,
        req.params.id,
        req.params.userId,
      );
      await t.run('DELETE FROM campaign_members WHERE campaign_id = ? AND user_id = ?', req.params.id, req.params.userId);
    });
    res.status(204).end();
  });

  return r;
}
