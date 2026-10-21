import { randomBytes } from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import { campaignCreateSchema, type CampaignDto } from '@dnd55/shared';
import { requireUser } from '../auth';
import { campaignRole, characterAccess } from '../access';
import { newId, type Db } from '../db';
import { getCharacterRow, toSummary } from './characters';

const inviteCode = () => randomBytes(5).toString('base64url').toUpperCase();

export function campaignRoutes(db: Db) {
  const r = Router();
  r.use(requireUser);

  function load(id: string, userId: string): CampaignDto | null {
    const role = campaignRole(db, id, userId);
    if (!role) return null;
    const c = db.prepare('SELECT id, name, description, invite_code FROM campaigns WHERE id = ?').get(id) as {
      id: string;
      name: string;
      description: string;
      invite_code: string;
    };
    const members = (
      db
        .prepare(
          `SELECT m.user_id, u.display_name, m.role FROM campaign_members m JOIN users u ON u.id = m.user_id
           WHERE m.campaign_id = ? ORDER BY m.role, u.display_name`,
        )
        .all(id) as { user_id: string; display_name: string; role: 'gm' | 'player' }[]
    ).map((m) => ({ userId: m.user_id, displayName: m.display_name, role: m.role }));
    const charIds = db.prepare('SELECT character_id FROM campaign_characters WHERE campaign_id = ?').all(id) as {
      character_id: string;
    }[];
    return {
      id: c.id,
      name: c.name,
      description: c.description,
      role,
      inviteCode: role === 'gm' ? c.invite_code : undefined,
      members,
      characters: charIds.map(({ character_id }) =>
        toSummary(getCharacterRow(db, character_id)!, characterAccess(db, character_id, userId)!),
      ),
    };
  }

  r.get('/', (req, res) => {
    const ids = db.prepare('SELECT campaign_id FROM campaign_members WHERE user_id = ?').all(req.user!.id) as {
      campaign_id: string;
    }[];
    res.json(ids.map(({ campaign_id }) => load(campaign_id, req.user!.id)));
  });

  r.post('/', (req, res) => {
    const body = campaignCreateSchema.parse(req.body);
    const id = newId();
    db.exec('BEGIN');
    db.prepare('INSERT INTO campaigns (id, name, description, invite_code) VALUES (?, ?, ?, ?)').run(
      id,
      body.name,
      body.description,
      inviteCode(),
    );
    db.prepare("INSERT INTO campaign_members (campaign_id, user_id, role) VALUES (?, ?, 'gm')").run(id, req.user!.id);
    db.exec('COMMIT');
    res.status(201).json(load(id, req.user!.id));
  });

  r.post('/join', (req, res) => {
    const code = z.string().min(1).parse(req.body.inviteCode).trim().toUpperCase();
    const c = db.prepare('SELECT id FROM campaigns WHERE invite_code = ?').get(code) as { id: string } | undefined;
    if (!c) return void res.status(404).json({ error: 'Código de convite inválido.' });
    db.prepare("INSERT OR IGNORE INTO campaign_members (campaign_id, user_id, role) VALUES (?, ?, 'player')").run(
      c.id,
      req.user!.id,
    );
    res.json(load(c.id, req.user!.id));
  });

  r.get('/:id', (req, res) => {
    const dto = load(req.params.id, req.user!.id);
    if (!dto) return void res.status(404).json({ error: 'Campanha não encontrada.' });
    res.json(dto);
  });

  // Mestre remove um jogador, ou o próprio jogador sai.
  r.delete('/:id/members/:userId', (req, res) => {
    const role = campaignRole(db, req.params.id, req.user!.id);
    const self = req.params.userId === req.user!.id;
    if (!role || (!self && role !== 'gm')) return void res.status(403).json({ error: 'Sem permissão.' });
    if (self && role === 'gm') return void res.status(400).json({ error: 'O mestre não pode sair da própria campanha.' });
    db.exec('BEGIN');
    db.prepare(
      `DELETE FROM campaign_characters WHERE campaign_id = ?
       AND character_id IN (SELECT id FROM characters WHERE owner_id = ?)`,
    ).run(req.params.id, req.params.userId);
    db.prepare('DELETE FROM campaign_members WHERE campaign_id = ? AND user_id = ?').run(req.params.id, req.params.userId);
    db.exec('COMMIT');
    res.status(204).end();
  });

  return r;
}
