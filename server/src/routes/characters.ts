import { randomBytes } from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import {
  characterSheetSchema,
  classLabel,
  totalLevel,
  type Access,
  type CharacterDto,
  type CharacterSheet,
  type CharacterSummary,
} from '@dnd55/shared';
import { requireUser } from '../auth';
import { campaignRole, characterAccess } from '../access';
import { newId, type Db } from '../db';

interface CharacterRow {
  id: string;
  owner_id: string;
  owner_name: string;
  data: string;
  version: number;
  share_token: string | null;
  updated_at: string;
}

const SELECT = `SELECT c.id, c.owner_id, u.display_name AS owner_name, c.data, c.version, c.share_token, c.updated_at
  FROM characters c JOIN users u ON u.id = c.owner_id`;

export function toSummary(row: CharacterRow, access: Access): CharacterSummary {
  const data = JSON.parse(row.data) as CharacterSheet;
  return {
    id: row.id,
    name: data.name,
    classLabel: classLabel(data),
    level: totalLevel(data),
    species: data.species,
    ownerId: row.owner_id,
    ownerName: row.owner_name,
    access,
    updatedAt: row.updated_at,
  };
}

export function getCharacterRow(db: Db, id: string) {
  return db.prepare(`${SELECT} WHERE c.id = ?`).get(id) as CharacterRow | undefined;
}

function toDto(db: Db, row: CharacterRow, access: Access): CharacterDto {
  const campaignIds = (
    db.prepare('SELECT campaign_id FROM campaign_characters WHERE character_id = ?').all(row.id) as {
      campaign_id: string;
    }[]
  ).map((r) => r.campaign_id);
  return {
    id: row.id,
    ownerId: row.owner_id,
    ownerName: row.owner_name,
    version: row.version,
    access,
    shareToken: access === 'owner' ? row.share_token : null,
    campaignIds,
    data: JSON.parse(row.data),
    updatedAt: row.updated_at,
  };
}

const updateSchema = z.object({ version: z.number().int(), data: characterSheetSchema });

export function characterRoutes(db: Db) {
  const r = Router();

  // Link público só-leitura (sem login).
  r.get('/shared/:token', (req, res) => {
    const row = db.prepare(`${SELECT} WHERE c.share_token = ?`).get(req.params.token) as CharacterRow | undefined;
    if (!row) return void res.status(404).json({ error: 'Link inválido ou revogado.' });
    res.json({ ...toDto(db, row, 'view'), campaignIds: [] });
  });

  r.use('/characters', requireUser);

  r.get('/characters', (req, res) => {
    const uid = req.user!.id;
    const rows = db
      .prepare(
        `${SELECT} WHERE c.owner_id = ?1 OR c.id IN (
           SELECT cc.character_id FROM campaign_characters cc
           JOIN campaign_members m ON m.campaign_id = cc.campaign_id WHERE m.user_id = ?1)
         ORDER BY c.updated_at DESC`,
      )
      .all(uid) as unknown as CharacterRow[];
    res.json(rows.map((row) => toSummary(row, characterAccess(db, row.id, uid)!)));
  });

  r.post('/characters', (req, res) => {
    const data = characterSheetSchema.parse(req.body.data);
    const id = newId();
    db.prepare('INSERT INTO characters (id, owner_id, name, data) VALUES (?, ?, ?, ?)').run(
      id,
      req.user!.id,
      data.name,
      JSON.stringify(data),
    );
    res.status(201).json(toDto(db, getCharacterRow(db, id)!, 'owner'));
  });

  r.get('/characters/:id', (req, res) => {
    const access = characterAccess(db, req.params.id, req.user!.id);
    if (!access) return void res.status(404).json({ error: 'Ficha não encontrada.' });
    res.json(toDto(db, getCharacterRow(db, req.params.id)!, access));
  });

  r.put('/characters/:id', (req, res) => {
    const access = characterAccess(db, req.params.id, req.user!.id);
    if (!access) return void res.status(404).json({ error: 'Ficha não encontrada.' });
    if (access === 'view') return void res.status(403).json({ error: 'Você só pode visualizar esta ficha.' });
    const { version, data } = updateSchema.parse(req.body);
    const result = db
      .prepare(
        `UPDATE characters SET data = ?, name = ?, version = version + 1, updated_at = datetime('now')
         WHERE id = ? AND version = ?`,
      )
      .run(JSON.stringify(data), data.name, req.params.id, version);
    const row = getCharacterRow(db, req.params.id)!;
    if (result.changes === 0) {
      // Alguém salvou antes: devolve a versão atual para o cliente decidir.
      return void res.status(409).json({ error: 'A ficha foi alterada por outra pessoa.', current: toDto(db, row, access) });
    }
    res.json(toDto(db, row, access));
  });

  r.delete('/characters/:id', (req, res) => {
    const access = characterAccess(db, req.params.id, req.user!.id);
    if (access !== 'owner') return void res.status(access ? 403 : 404).json({ error: 'Só o dono pode excluir.' });
    db.prepare('DELETE FROM characters WHERE id = ?').run(req.params.id);
    res.status(204).end();
  });

  r.post('/characters/:id/share-link', (req, res) => {
    if (characterAccess(db, req.params.id, req.user!.id) !== 'owner') {
      return void res.status(403).json({ error: 'Só o dono pode compartilhar.' });
    }
    const token = randomBytes(12).toString('base64url');
    db.prepare('UPDATE characters SET share_token = ? WHERE id = ?').run(token, req.params.id);
    res.json({ shareToken: token });
  });

  r.delete('/characters/:id/share-link', (req, res) => {
    if (characterAccess(db, req.params.id, req.user!.id) !== 'owner') {
      return void res.status(403).json({ error: 'Só o dono pode compartilhar.' });
    }
    db.prepare('UPDATE characters SET share_token = NULL WHERE id = ?').run(req.params.id);
    res.status(204).end();
  });

  // Define em quais campanhas (das que o dono participa) a ficha aparece.
  r.put('/characters/:id/campaigns', (req, res) => {
    const uid = req.user!.id;
    if (characterAccess(db, req.params.id, uid) !== 'owner') {
      return void res.status(403).json({ error: 'Só o dono pode mudar as campanhas da ficha.' });
    }
    const ids = z.array(z.string()).parse(req.body.campaignIds);
    if (ids.some((cid) => !campaignRole(db, cid, uid))) {
      return void res.status(403).json({ error: 'Você não participa de uma das campanhas.' });
    }
    db.exec('BEGIN');
    db.prepare('DELETE FROM campaign_characters WHERE character_id = ?').run(req.params.id);
    const ins = db.prepare('INSERT INTO campaign_characters (campaign_id, character_id) VALUES (?, ?)');
    for (const cid of ids) ins.run(cid, req.params.id);
    db.exec('COMMIT');
    res.json({ campaignIds: ids });
  });

  return r;
}
