import { Router } from 'express';
import { mapCreateSchema, mapDocSchema, mapUpdateSchema, type MapDto, type MapSummary } from '@dnd55/shared';
import { requireUser } from '../auth';
import { campaignRole } from '../access';
import { newId, now, type Db } from '../db';

interface MapRow {
  id: string;
  owner_id: string;
  campaign_id: string | null;
  campaign_name: string | null;
  name: string;
  data: string;
  version: number;
  updated_at: string;
}

const SELECT = `SELECT m.*, c.name AS campaign_name FROM maps m LEFT JOIN campaigns c ON c.id = m.campaign_id`;

const toSummary = (r: MapRow): MapSummary => ({
  id: r.id,
  name: r.name,
  kind: mapDocSchema.parse(JSON.parse(r.data)).kind,
  campaignId: r.campaign_id,
  campaignName: r.campaign_name,
  updatedAt: r.updated_at,
});

const toDto = (r: MapRow): MapDto => ({
  ...toSummary(r),
  ownerId: r.owner_id,
  version: Number(r.version),
  data: mapDocSchema.parse(JSON.parse(r.data)),
});

// Mapas (/api/maps): ferramenta do mestre, como o bestiário. O dono edita tudo; se o mapa
// estiver numa campanha, os mestres dela também. Jogadores não veem.
export function mapRoutes(db: Db) {
  const r = Router();
  r.use(requireUser);

  const isGm = async (campaignId: string | null, userId: string) =>
    !!campaignId && (await campaignRole(db, campaignId, userId)) === 'gm';

  async function load(id: string, userId: string) {
    const row = await db.get<MapRow>(`${SELECT} WHERE m.id = ?`, id);
    if (!row) return null;
    return row.owner_id === userId || (await isGm(row.campaign_id, userId)) ? row : null;
  }

  r.get('/', async (req, res) => {
    const rows = await db.all<MapRow>(
      `${SELECT} WHERE m.owner_id = ? OR m.campaign_id IN (
         SELECT campaign_id FROM campaign_members WHERE user_id = ? AND role = 'gm')
       ORDER BY m.updated_at DESC`,
      req.user!.id,
      req.user!.id,
    );
    res.json(rows.map(toSummary));
  });

  r.post('/', async (req, res) => {
    const body = mapCreateSchema.parse(req.body);
    if (body.campaignId && !(await isGm(body.campaignId, req.user!.id)))
      return void res.status(403).json({ error: 'Só o mestre da campanha liga mapas a ela.' });
    const id = newId();
    const at = now();
    await db.run(
      'INSERT INTO maps (id, owner_id, campaign_id, name, data, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
      id,
      req.user!.id,
      body.campaignId,
      body.name,
      JSON.stringify(body.data),
      at,
      at,
    );
    res.status(201).json(toDto((await load(id, req.user!.id))!));
  });

  r.get('/:id', async (req, res) => {
    const row = await load(req.params.id, req.user!.id);
    if (!row) return void res.status(404).json({ error: 'Mapa não encontrado.' });
    res.json(toDto(row));
  });

  r.put('/:id', async (req, res) => {
    const row = await load(req.params.id, req.user!.id);
    if (!row) return void res.status(404).json({ error: 'Mapa não encontrado.' });
    const body = mapUpdateSchema.parse(req.body);
    if (body.campaignId && body.campaignId !== row.campaign_id && !(await isGm(body.campaignId, req.user!.id)))
      return void res.status(403).json({ error: 'Só o mestre da campanha liga mapas a ela.' });
    const { changes } = await db.run(
      `UPDATE maps SET name = ?, campaign_id = ?, data = ?, version = version + 1, updated_at = ?
       WHERE id = ? AND version = ?`,
      body.name,
      body.campaignId,
      JSON.stringify(body.data),
      now(),
      row.id,
      body.version,
    );
    const current = toDto((await db.get<MapRow>(`${SELECT} WHERE m.id = ?`, row.id))!);
    if (!changes) return void res.status(409).json({ error: 'O mapa foi alterado em outro lugar.', current });
    res.json(current);
  });

  r.delete('/:id', async (req, res) => {
    const row = await load(req.params.id, req.user!.id);
    if (!row) return void res.status(404).json({ error: 'Mapa não encontrado.' });
    if (row.owner_id !== req.user!.id) return void res.status(403).json({ error: 'Só quem criou o mapa pode excluir.' });
    await db.run('DELETE FROM maps WHERE id = ?', row.id);
    res.status(204).end();
  });

  return r;
}
