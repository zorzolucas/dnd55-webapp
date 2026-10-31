import { randomBytes } from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import {
  applyLevelGate,
  characterSheetSchema,
  classLabel,
  totalLevel,
  type Access,
  type CharacterDto,
  type CharacterSheet,
  type CharacterSummary,
} from '@dnd55/shared';
import { requireUser } from '../auth';
import { campaignEdition, campaignRole, characterAccess, isCharacterGm } from '../access';
import { newId, now, type Db } from '../db';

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
    edition: data.edition ?? '55',
    ownerId: row.owner_id,
    ownerName: row.owner_name,
    access,
    updatedAt: row.updated_at,
  };
}

export const getCharacterRow = (db: Db, id: string) => db.get<CharacterRow>(`${SELECT} WHERE c.id = ?`, id);

async function toDto(db: Db, row: CharacterRow, access: Access): Promise<CharacterDto> {
  const campaigns = await db.all<{ campaign_id: string }>(
    'SELECT campaign_id FROM campaign_characters WHERE character_id = ?',
    row.id,
  );
  return {
    id: row.id,
    ownerId: row.owner_id,
    ownerName: row.owner_name,
    version: Number(row.version),
    access,
    shareToken: access === 'owner' ? row.share_token : null,
    campaignIds: campaigns.map((r) => r.campaign_id),
    data: JSON.parse(row.data),
    updatedAt: row.updated_at,
  };
}

const updateSchema = z.object({ version: z.number().int(), data: characterSheetSchema });

export function characterRoutes(db: Db) {
  const r = Router();

  // Link público só-leitura (sem login).
  r.get('/shared/:token', async (req, res) => {
    const row = await db.get<CharacterRow>(`${SELECT} WHERE c.share_token = ?`, req.params.token);
    if (!row) return void res.status(404).json({ error: 'Link inválido ou revogado.' });
    res.json({ ...(await toDto(db, row, 'view')), campaignIds: [] });
  });

  r.use('/characters', requireUser);

  r.get('/characters', async (req, res) => {
    const uid = req.user!.id;
    const rows = await db.all<CharacterRow>(
      `${SELECT} WHERE c.owner_id = ? OR c.id IN (
         SELECT cc.character_id FROM campaign_characters cc
         JOIN campaign_members m ON m.campaign_id = cc.campaign_id WHERE m.user_id = ? AND m.role = 'gm')
       ORDER BY c.updated_at DESC`,
      uid,
      uid,
    );
    res.json(await Promise.all(rows.map(async (row) => toSummary(row, (await characterAccess(db, row.id, uid))!))));
  });

  r.post('/characters', async (req, res) => {
    const data = characterSheetSchema.parse(req.body.data);
    const id = newId();
    const ts = now();
    await db.run(
      'INSERT INTO characters (id, owner_id, name, data, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)',
      id,
      req.user!.id,
      data.name,
      JSON.stringify(data),
      ts,
      ts,
    );
    res.status(201).json(await toDto(db, (await getCharacterRow(db, id))!, 'owner'));
  });

  r.get('/characters/:id', async (req, res) => {
    const access = await characterAccess(db, req.params.id, req.user!.id);
    if (!access) return void res.status(404).json({ error: 'Ficha não encontrada.' });
    const dto = await toDto(db, (await getCharacterRow(db, req.params.id))!, access);
    res.json({ ...dto, gm: await isCharacterGm(db, req.params.id, req.user!.id) });
  });

  r.put('/characters/:id', async (req, res) => {
    const access = await characterAccess(db, req.params.id, req.user!.id);
    if (!access) return void res.status(404).json({ error: 'Ficha não encontrada.' });
    if (access === 'view') return void res.status(403).json({ error: 'Você só pode visualizar esta ficha.' });
    const parsed = updateSchema.parse(req.body);
    const { version } = parsed;
    // A edição é escolhida na criação e não muda (as campanhas da ficha dependem dela).
    const stored = await getCharacterRow(db, req.params.id);
    const old = characterSheetSchema.parse(JSON.parse(stored!.data));
    parsed.data.edition = old.edition ?? '55';
    // Subir de nível numa ficha de campanha precisa da liberação do mestre.
    const gm = await isCharacterGm(db, req.params.id, req.user!.id);
    const inCampaign = !!(await db.get('SELECT 1 FROM campaign_characters WHERE character_id = ?', req.params.id));
    const data = applyLevelGate(old, parsed.data, { gm, inCampaign });
    if (!data) return void res.status(403).json({ error: 'O mestre precisa liberar o próximo nível.' });
    const result = await db.run(
      `UPDATE characters SET data = ?, name = ?, version = version + 1, updated_at = ?
       WHERE id = ? AND version = ?`,
      JSON.stringify(data),
      data.name,
      now(),
      req.params.id,
      version,
    );
    const dto = await toDto(db, (await getCharacterRow(db, req.params.id))!, access);
    if (result.changes === 0) {
      // Alguém salvou antes: devolve a versão atual para o cliente decidir.
      return void res.status(409).json({ error: 'A ficha foi alterada por outra pessoa.', current: { ...dto, gm } });
    }
    res.json({ ...dto, gm });
  });

  r.delete('/characters/:id', async (req, res) => {
    const access = await characterAccess(db, req.params.id, req.user!.id);
    if (access !== 'owner') return void res.status(access ? 403 : 404).json({ error: 'Só o dono pode excluir.' });
    await db.run('DELETE FROM characters WHERE id = ?', req.params.id);
    res.status(204).end();
  });

  r.post('/characters/:id/share-link', async (req, res) => {
    if ((await characterAccess(db, req.params.id, req.user!.id)) !== 'owner') {
      return void res.status(403).json({ error: 'Só o dono pode compartilhar.' });
    }
    const token = randomBytes(12).toString('base64url');
    await db.run('UPDATE characters SET share_token = ? WHERE id = ?', token, req.params.id);
    res.json({ shareToken: token });
  });

  r.delete('/characters/:id/share-link', async (req, res) => {
    if ((await characterAccess(db, req.params.id, req.user!.id)) !== 'owner') {
      return void res.status(403).json({ error: 'Só o dono pode compartilhar.' });
    }
    await db.run('UPDATE characters SET share_token = NULL WHERE id = ?', req.params.id);
    res.status(204).end();
  });

  // Define em quais campanhas (das que o dono participa) a ficha aparece.
  r.put('/characters/:id/campaigns', async (req, res) => {
    const uid = req.user!.id;
    if ((await characterAccess(db, req.params.id, uid)) !== 'owner') {
      return void res.status(403).json({ error: 'Só o dono pode mudar as campanhas da ficha.' });
    }
    const ids = [...new Set(z.array(z.string()).parse(req.body.campaignIds))];
    const edition = (JSON.parse((await getCharacterRow(db, req.params.id))!.data) as CharacterSheet).edition ?? '55';
    for (const cid of ids) {
      if (!(await campaignRole(db, cid, uid))) {
        return void res.status(403).json({ error: 'Você não participa de uma das campanhas.' });
      }
      if ((await campaignEdition(db, cid)) !== edition) {
        return void res.status(400).json({ error: 'A ficha e a campanha precisam ser da mesma edição (5.5 ou 5e 2014).' });
      }
    }
    await db.tx(async (t) => {
      await t.run('DELETE FROM campaign_characters WHERE character_id = ?', req.params.id);
      for (const cid of ids) {
        await t.run('INSERT INTO campaign_characters (campaign_id, character_id) VALUES (?, ?)', cid, req.params.id);
      }
    });
    res.json({ campaignIds: ids });
  });

  return r;
}
