import { randomUUID } from 'node:crypto';
import { Router } from 'express';
import {
  addCombatants,
  applyEncounterAction,
  averageDice,
  characterSheetSchema,
  crXp,
  deriveMonster,
  monsterImage,
  deriveStats,
  encounterActionSchema,
  encounterCreateSchema,
  EncounterError,
  encounterStateSchema,
  healthOf,
  monsterSchema,
  newEncounterState,
  numberedNames,
  rollDice,
  syncFromSheet,
  totalLevel,
  type AddSpec,
  type CharacterSheet,
  type Combatant,
  type CombatantView,
  type Edition,
  type EncounterAction,
  type EncounterDto,
  type EncounterState,
  type EncounterSummary,
  type SheetAccess,
} from '@dnd55/shared';
import { requireUser } from '../auth';
import { campaignRole, monsterAccess } from '../access';
import { newId, now, type Db } from '../db';

interface EncounterRow {
  id: string;
  campaign_id: string;
  campaign_name: string;
  edition: Edition;
  name: string;
  status: string;
  data: string;
  version: number;
  updated_at: string;
}

const SELECT = `SELECT e.id, e.campaign_id, c.name AS campaign_name, c.edition, e.name, e.status, e.data, e.version, e.updated_at
  FROM encounters e JOIN campaigns c ON c.id = e.campaign_id`;

// Fichas da campanha: só elas podem entrar no combate e ter PV alterados por ele.
interface CampaignCharacter {
  ownerId: string;
  ownerName: string;
  version: number;
  sheet: CharacterSheet;
}

async function campaignCharacters(db: Db, campaignId: string): Promise<Map<string, CampaignCharacter>> {
  const rows = await db.all<{ id: string; owner_id: string; owner_name: string; data: string; version: number }>(
    `SELECT c.id, c.owner_id, u.display_name AS owner_name, c.data, c.version FROM characters c
     JOIN users u ON u.id = c.owner_id
     JOIN campaign_characters cc ON cc.character_id = c.id
     WHERE cc.campaign_id = ?`,
    campaignId,
  );
  return new Map(
    rows.map((r) => [
      r.id,
      { ownerId: r.owner_id, ownerName: r.owner_name, version: Number(r.version), sheet: JSON.parse(r.data) },
    ]),
  );
}

const sheetInitiative = (sheet: CharacterSheet) => deriveStats(sheet).initiative;

// Traz PV, CA, condições e iniciativa atuais das fichas para o documento.
function syncCharacters(state: EncounterState, sheet: (id: string) => CharacterSheet | undefined): EncounterState {
  return {
    ...state,
    combatants: state.combatants.map((c) => {
      const s = c.kind === 'character' && c.refId ? sheet(c.refId) : undefined;
      return s ? syncFromSheet(c, s, sheetInitiative(s)) : c;
    }),
  };
}

function toDto(
  row: EncounterRow,
  stored: EncounterState,
  chars: Map<string, CampaignCharacter>,
  role: 'gm' | 'player',
  userId: string,
): EncounterDto {
  const state = syncCharacters(stored, (id) => chars.get(id)?.sheet);
  const gm = role === 'gm';
  const visible = state.combatants.filter((c) => gm || !c.hidden);
  const combatants = visible.map((c): CombatantView => {
    const ch = c.kind === 'character' && c.refId ? chars.get(c.refId) : undefined;
    // Números (CA, PV) e o link da ficha: só o mestre e o dono do personagem.
    const numbers = gm || (!!ch && ch.ownerId === userId);
    return {
      id: c.id,
      kind: c.kind,
      refId: numbers ? c.refId : null,
      name: c.name,
      initiative: c.initiative,
      initiativeBonus: numbers ? c.initiativeBonus : 0,
      hidden: c.hidden,
      health: healthOf(c.hp),
      conditions: c.conditions,
      canEdit: gm || ch?.ownerId === userId,
      ...(ch && { ownerName: ch.ownerName, ...(numbers && { level: totalLevel(ch.sheet) }) }),
      ...(c.image && { image: c.image }),
      ...(numbers && { ac: c.ac, hp: c.hp }),
      ...(gm && { notes: c.notes, ...(c.kind === 'monster' && { cr: c.cr, xp: crXp(c.cr) }) }),
      ...(c.kind === 'character' && !ch && { missing: true }),
    };
  });
  const turnVisible = visible.some((c) => c.id === state.turnId);
  const versions = [...state.combatants]
    .filter((c) => c.kind === 'character' && c.refId)
    .map((c) => chars.get(c.refId!)?.version ?? 0);
  return {
    id: row.id,
    campaignId: row.campaign_id,
    campaignName: row.campaign_name,
    edition: row.edition,
    name: row.name,
    role,
    status: state.status,
    round: state.round,
    turnId: turnVisible ? state.turnId : null,
    version: Number(row.version),
    etag: [row.version, ...versions].join('.'),
    combatants,
    log: state.log.filter((l) => gm || !l.secret).map(({ round, text }) => ({ round, text })),
    updatedAt: row.updated_at,
  };
}

// Jogadores só mexem no próprio personagem: iniciativa, PV e condições.
function playerMayDo(action: EncounterAction, state: EncounterState, chars: Map<string, CampaignCharacter>, userId: string) {
  const own = (id: string) => {
    const c = state.combatants.find((x) => x.id === id);
    return !!c && c.kind === 'character' && !!c.refId && chars.get(c.refId)?.ownerId === userId;
  };
  switch (action.type) {
    case 'update':
      return own(action.id) && Object.keys(action).every((k) => ['type', 'id', 'initiative'].includes(k));
    case 'rollInitiative':
      return action.scope === 'ids' && action.ids.length > 0 && action.ids.every(own);
    case 'hp':
    case 'condition':
      return own(action.id);
    default:
      return false;
  }
}

class Retry extends Error {}
class Refused extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

export function encounterRoutes(db: Db) {
  const r = Router();
  r.use(['/campaigns/:campaignId/encounters', '/encounters'], requireUser);

  const getRow = (id: string) => db.get<EncounterRow>(`${SELECT} WHERE e.id = ?`, id);

  // Monta os combatentes pedidos a partir das fichas e do bestiário.
  async function build(
    specs: AddSpec[],
    state: EncounterState,
    chars: Map<string, CampaignCharacter>,
    userId: string,
    edition: Edition,
  ): Promise<Combatant[]> {
    const out: Combatant[] = [];
    const names = () => [...state.combatants, ...out].map((c) => c.name);
    const base = { initiative: null, conditions: [], notes: '', cr: '', image: '' };
    for (const spec of specs) {
      if (spec.kind === 'character') {
        const ch = chars.get(spec.characterId);
        if (!ch) throw new Refused(400, 'A ficha precisa estar na campanha para entrar no combate.');
        if ([...state.combatants, ...out].some((c) => c.kind === 'character' && c.refId === spec.characterId)) continue;
        out.push(
          syncFromSheet(
            { ...base, id: randomUUID(), kind: 'character', refId: spec.characterId, name: ch.sheet.name, initiativeBonus: 0, ac: 10, hp: ch.sheet.hp, hidden: false },
            ch.sheet,
            sheetInitiative(ch.sheet),
          ),
        );
      } else if (spec.kind === 'monster') {
        if (!(await monsterAccess(db, spec.monsterId, userId))) throw new Refused(400, 'Monstro não encontrado.');
        const row = await db.get<{ data: string }>('SELECT data FROM monsters WHERE id = ?', spec.monsterId);
        const m = monsterSchema.parse(JSON.parse(row!.data));
        if (m.edition !== edition) throw new Refused(400, `${m.name} é de outra edição (5.5 ou 5e 2014) que a campanha.`);
        const init = deriveMonster(m).initiative;
        for (const name of numberedNames(names(), m.name, spec.count)) {
          const rolled = spec.hpMode === 'roll' && m.hp.formula ? rollDice(m.hp.formula)?.total : undefined;
          const max = Math.max(1, rolled ?? (m.hp.average || averageDice(m.hp.formula) || 1));
          out.push({
            ...base,
            id: randomUUID(),
            kind: 'monster',
            refId: spec.monsterId,
            name: name.slice(0, 120),
            initiativeBonus: init,
            ac: m.ac,
            hp: { current: max, max, temp: 0 },
            hidden: spec.hidden,
            cr: m.cr,
            image: monsterImage(m),
          });
        }
      } else {
        out.push({
          ...base,
          id: randomUUID(),
          kind: 'custom',
          refId: null,
          name: spec.name,
          initiativeBonus: spec.initiativeBonus,
          ac: spec.ac,
          hp: { current: spec.hp, max: spec.hp, temp: 0 },
          hidden: spec.hidden,
        });
      }
    }
    if (state.combatants.length + out.length > 100) throw new Refused(400, 'Limite de 100 combatentes.');
    return out;
  }

  // Aplica a ação sobre a versão mais recente do encontro (e das fichas). Em
  // vez de devolver conflito, tenta de novo: várias instâncias na Vercel e
  // várias pessoas clicando ao mesmo tempo não perdem nenhuma ação.
  async function mutate(id: string, userId: string, action: EncounterAction): Promise<EncounterDto> {
    for (let attempt = 0; attempt < 6; attempt++) {
      const row = await getRow(id);
      const role = row && (await campaignRole(db, row.campaign_id, userId));
      if (!row || !role || (role === 'player' && row.status === 'preparing')) {
        throw new Refused(404, 'Combate não encontrado.');
      }
      const chars = await campaignCharacters(db, row.campaign_id);
      const changed = new Map<string, CharacterSheet>();
      const sheets: SheetAccess = {
        get: (cid) => changed.get(cid) ?? chars.get(cid)?.sheet,
        set: (cid, sheet) => void changed.set(cid, sheet),
      };
      const state = syncCharacters(encounterStateSchema.parse(JSON.parse(row.data)), sheets.get);
      if (role === 'player' && !playerMayDo(action, state, chars, userId)) {
        throw new Refused(403, 'Só o mestre pode fazer isso.');
      }
      let next: EncounterState;
      try {
        next =
          action.type === 'add'
            ? addCombatants(state, await build(action.combatants, state, chars, userId, row.edition))
            : applyEncounterAction(state, action, sheets);
      } catch (e) {
        if (e instanceof EncounterError) throw new Refused(400, e.message);
        throw e;
      }
      const name = action.type === 'rename' ? action.name : row.name;
      try {
        await db.tx(async (t) => {
          const ts = now();
          const res = await t.run(
            `UPDATE encounters SET data = ?, name = ?, status = ?, version = version + 1, updated_at = ?
             WHERE id = ? AND version = ?`,
            JSON.stringify(next),
            name,
            next.status,
            ts,
            id,
            row.version,
          );
          if (!res.changes) throw new Retry();
          for (const [cid, sheet] of changed) {
            const ok = await t.run(
              'UPDATE characters SET data = ?, version = version + 1, updated_at = ? WHERE id = ? AND version = ?',
              JSON.stringify(characterSheetSchema.parse(sheet)),
              ts,
              cid,
              chars.get(cid)!.version,
            );
            if (!ok.changes) throw new Retry();
          }
        });
      } catch (e) {
        if (e instanceof Retry) continue;
        throw e;
      }
      const saved = (await getRow(id))!;
      return toDto(saved, encounterStateSchema.parse(JSON.parse(saved.data)), await campaignCharacters(db, row.campaign_id), role, userId);
    }
    throw new Refused(409, 'Muitas alterações ao mesmo tempo. Tente de novo.');
  }

  r.get('/campaigns/:campaignId/encounters', async (req, res) => {
    const role = await campaignRole(db, req.params.campaignId, req.user!.id);
    if (!role) return void res.status(404).json({ error: 'Campanha não encontrada.' });
    const rows = await db.all<EncounterRow>(
      `${SELECT} WHERE e.campaign_id = ? ${role === 'gm' ? '' : "AND e.status = 'active'"} ORDER BY e.updated_at DESC`,
      req.params.campaignId,
    );
    res.json(
      rows.map((row): EncounterSummary => {
        const s = encounterStateSchema.parse(JSON.parse(row.data));
        return {
          id: row.id,
          name: row.name,
          status: s.status,
          round: s.round,
          combatants: s.combatants.filter((c) => role === 'gm' || !c.hidden).length,
          updatedAt: row.updated_at,
        };
      }),
    );
  });

  // Cria o combate já com as fichas da campanha (o mestre tira quem não estiver).
  r.post('/campaigns/:campaignId/encounters', async (req, res) => {
    const uid = req.user!.id;
    const { campaignId } = req.params;
    if ((await campaignRole(db, campaignId, uid)) !== 'gm') {
      return void res.status(403).json({ error: 'Só o mestre cria combates.' });
    }
    const { name } = encounterCreateSchema.parse(req.body);
    const chars = await campaignCharacters(db, campaignId);
    const empty = newEncounterState();
    const state = addCombatants(
      empty,
      await build(
        [...chars.keys()].map((characterId) => ({ kind: 'character', characterId })),
        empty,
        chars,
        uid,
        '55', // só personagens: a edição não importa
      ),
    );
    state.log = [];
    const id = newId();
    const ts = now();
    await db.run(
      `INSERT INTO encounters (id, campaign_id, name, status, data, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      id,
      campaignId,
      name,
      state.status,
      JSON.stringify(state),
      ts,
      ts,
    );
    const row = (await getRow(id))!;
    res.status(201).json(toDto(row, state, chars, 'gm', uid));
  });

  // ?etag=... responde 204 se nada mudou, para o polling sair barato.
  r.get('/encounters/:id', async (req, res) => {
    const row = await getRow(req.params.id);
    const role = row && (await campaignRole(db, row.campaign_id, req.user!.id));
    if (!row || !role || (role === 'player' && row.status === 'preparing')) {
      return void res.status(404).json({ error: 'Combate não encontrado.' });
    }
    const dto = toDto(
      row,
      encounterStateSchema.parse(JSON.parse(row.data)),
      await campaignCharacters(db, row.campaign_id),
      role,
      req.user!.id,
    );
    if (req.query.etag === dto.etag) return void res.status(204).end();
    res.json(dto);
  });

  r.post('/encounters/:id/actions', async (req, res) => {
    const action = encounterActionSchema.parse(req.body);
    try {
      res.json(await mutate(req.params.id, req.user!.id, action));
    } catch (e) {
      if (e instanceof Refused) return void res.status(e.status).json({ error: e.message });
      throw e;
    }
  });

  r.delete('/encounters/:id', async (req, res) => {
    const row = await getRow(req.params.id);
    if (!row || (await campaignRole(db, row.campaign_id, req.user!.id)) !== 'gm') {
      return void res.status(row ? 403 : 404).json({ error: 'Só o mestre exclui combates.' });
    }
    await db.run('DELETE FROM encounters WHERE id = ?', req.params.id);
    res.status(204).end();
  });

  return r;
}
