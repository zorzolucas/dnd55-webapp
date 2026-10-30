import { Router } from 'express';
import { z } from 'zod';
import {
  monsterCreateSchema,
  monsterImportSchema,
  isPre55,
  monsterSchema,
  monsterImage,
  monsterTypeKey,
  sizeLabel,
  type Edition,
  type Monster,
  type MonsterDto,
  type MonsterSummary,
} from '@dnd55/shared';
import { requireUser } from '../auth';
import { campaignEdition, campaignRole, monsterAccess } from '../access';
import { newId, now, type Db } from '../db';

interface MonsterRow {
  id: string;
  owner_id: string;
  owner_name: string;
  campaign_id: string | null;
  origin: 'custom' | 'import';
  data: string;
  version: number;
  updated_at: string;
}

const SELECT = `SELECT m.id, m.owner_id, u.display_name AS owner_name, m.campaign_id, m.origin, m.data, m.version, m.updated_at
  FROM monsters m JOIN users u ON u.id = m.owner_id`;

export function toMonsterSummary(row: MonsterRow, userId: string): MonsterSummary {
  const data = JSON.parse(row.data) as Monster;
  return {
    id: row.id,
    name: data.name,
    size: sizeLabel(data),
    type: data.type,
    cr: data.cr,
    origin: row.origin,
    source: data.origin.source,
    image: monsterImage(data),
    sizes: data.size,
    typeKey: monsterTypeKey(data.type),
    edition: data.edition ?? '55',
    sourceEdition: data.origin.kind === 'custom' ? 'custom' : isPre55({ source: data.origin.source }) ? 'pre55' : '55',
    legendary: data.legendaryActions.length > 0,
    spellcaster: [...data.traits, ...data.actions, ...data.bonusActions, ...data.reactions].some((e) => /spellcasting|conjura/i.test(e.name)),
    campaignId: row.campaign_id,
    ownerName: row.owner_name,
    access: row.owner_id === userId ? 'owner' : 'edit',
    updatedAt: row.updated_at,
  };
}

const toDto = (row: MonsterRow, access: 'owner' | 'edit'): MonsterDto => ({
  id: row.id,
  ownerId: row.owner_id,
  ownerName: row.owner_name,
  campaignId: row.campaign_id,
  origin: row.origin,
  version: Number(row.version),
  access,
  data: JSON.parse(row.data),
  updatedAt: row.updated_at,
});

// Monstros visíveis: os meus e os das campanhas em que sou mestre.
const VISIBLE = `(m.owner_id = ? OR m.campaign_id IN (
  SELECT campaign_id FROM campaign_members WHERE user_id = ? AND role = 'gm'))`;

export const listMonsterRows = (db: Db, userId: string, campaignId?: string) =>
  campaignId
    ? db.all<MonsterRow>(`${SELECT} WHERE ${VISIBLE} AND m.campaign_id = ? ORDER BY m.name`, userId, userId, campaignId)
    : db.all<MonsterRow>(`${SELECT} WHERE ${VISIBLE} ORDER BY m.name`, userId, userId);

const updateSchema = z.object({ version: z.number().int(), data: monsterSchema });

export function monsterRoutes(db: Db) {
  const r = Router();
  r.use(requireUser);

  const getRow = (id: string) => db.get<MonsterRow>(`${SELECT} WHERE m.id = ?`, id);

  // Só dá para ligar um monstro a uma campanha em que se é mestre e da mesma edição.
  async function checkCampaign(campaignId: string | null, userId: string, editions: Edition[]): Promise<string | null> {
    if (!campaignId) return null;
    if ((await campaignRole(db, campaignId, userId)) !== 'gm') return 'Só o mestre da campanha pode incluir monstros nela.';
    const edition = await campaignEdition(db, campaignId);
    if (editions.some((e) => e !== edition)) return 'O monstro e a campanha precisam ser da mesma edição (5.5 ou 5e 2014).';
    return null;
  }

  async function insert(t: Db, userId: string, data: Monster, origin: 'custom' | 'import', campaignId: string | null) {
    const id = newId();
    const ts = now();
    await t.run(
      `INSERT INTO monsters (id, owner_id, campaign_id, name, origin, data, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      id,
      userId,
      campaignId,
      data.name,
      origin,
      JSON.stringify(data),
      ts,
      ts,
    );
    return id;
  }

  r.get('/', async (req, res) => {
    const campaignId = typeof req.query.campaign === 'string' ? req.query.campaign : undefined;
    const rows = await listMonsterRows(db, req.user!.id, campaignId);
    res.json(rows.map((row) => toMonsterSummary(row, req.user!.id)));
  });

  r.post('/', async (req, res) => {
    const { data, campaignId } = monsterCreateSchema.parse(req.body);
    const refused = await checkCampaign(campaignId, req.user!.id, [data.edition]);
    if (refused) return void res.status(403).json({ error: refused });
    const origin = data.origin.kind === 'custom' ? 'custom' : 'import';
    const id = await insert(db, req.user!.id, data, origin, campaignId);
    res.status(201).json(toDto((await getRow(id))!, 'owner'));
  });

  r.post('/import', async (req, res) => {
    const { monsters, campaignId } = monsterImportSchema.parse(req.body);
    const refused = await checkCampaign(campaignId, req.user!.id, monsters.map((m) => m.edition));
    if (refused) return void res.status(403).json({ error: refused });
    const ids = await db.tx(async (t) => {
      const out: string[] = [];
      for (const m of monsters) out.push(await insert(t, req.user!.id, m, 'import', campaignId));
      return out;
    });
    res.status(201).json({ ids });
  });

  r.get('/:id', async (req, res) => {
    const access = await monsterAccess(db, req.params.id, req.user!.id);
    if (!access) return void res.status(404).json({ error: 'Monstro não encontrado.' });
    res.json(toDto((await getRow(req.params.id))!, access));
  });

  r.put('/:id', async (req, res) => {
    const access = await monsterAccess(db, req.params.id, req.user!.id);
    if (!access) return void res.status(404).json({ error: 'Monstro não encontrado.' });
    const { version, data } = updateSchema.parse(req.body);
    const stored = await getRow(req.params.id);
    data.edition = (JSON.parse(stored!.data) as Monster).edition ?? '55'; // a edição não muda
    const result = await db.run(
      `UPDATE monsters SET data = ?, name = ?, version = version + 1, updated_at = ?
       WHERE id = ? AND version = ?`,
      JSON.stringify(data),
      data.name,
      now(),
      req.params.id,
      version,
    );
    const dto = toDto((await getRow(req.params.id))!, access);
    if (result.changes === 0) {
      return void res.status(409).json({ error: 'O monstro foi alterado por outra pessoa.', current: dto });
    }
    res.json(dto);
  });

  r.put('/:id/campaign', async (req, res) => {
    const uid = req.user!.id;
    if ((await monsterAccess(db, req.params.id, uid)) !== 'owner') {
      return void res.status(403).json({ error: 'Só o dono pode mudar a campanha do monstro.' });
    }
    const campaignId = z.string().nullable().parse(req.body.campaignId ?? null);
    const edition = (JSON.parse((await getRow(req.params.id))!.data) as Monster).edition ?? '55';
    const refused = await checkCampaign(campaignId, uid, [edition]);
    if (refused) return void res.status(403).json({ error: refused });
    await db.run('UPDATE monsters SET campaign_id = ? WHERE id = ?', campaignId, req.params.id);
    res.json({ campaignId });
  });

  r.delete('/:id', async (req, res) => {
    const access = await monsterAccess(db, req.params.id, req.user!.id);
    if (access !== 'owner') return void res.status(access ? 403 : 404).json({ error: 'Só o dono pode excluir.' });
    await db.run('DELETE FROM monsters WHERE id = ?', req.params.id);
    res.status(204).end();
  });

  return r;
}
