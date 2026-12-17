import { Router, type Request } from 'express';
import { z } from 'zod';
import {
  buildSessionSummary,
  discordWebhookSchema,
  encounterStateSchema,
  rollRecordSchema,
  sessionCreateSchema,
  sessionUpdateSchema,
  summaryText,
  wikiLinks,
  wikiPageInputSchema,
  wikiPageUpdateSchema,
  wikiSlug,
  type AiStatusDto,
  type SessionDto,
  type SessionSummary,
  type SessionSummaryItem,
  type WikiIndexDto,
  type WikiKind,
  type WikiPageDto,
  type WikiPageSummary,
} from '@dnd55/shared';
import { requireUser } from '../auth';
import { campaignRole } from '../access';
import { AiError, aiEnabled, aiMonthlyLimitUsd, campaignAiSpentUsd, writeRecap } from '../ai';
import { appUrl } from '../appUrl';
import { postRecapToDiscord, testDiscordWebhook } from '../discord';
import { newId, now, type Db } from '../db';

interface SessionRow {
  id: string;
  campaign_id: string;
  number: number;
  title: string;
  played_on: string;
  gm_notes: string;
  recap: string;
  summary: string;
  published: number;
  version: number;
  created_at: string;
  updated_at: string;
}

interface PageRow {
  id: string;
  campaign_id: string;
  slug: string;
  title: string;
  kind: WikiKind;
  body: string;
  gm_secret: string;
  gm_only: number;
  version: number;
  updated_at: string;
}

const toItem = (r: SessionRow, role: 'gm' | 'player'): SessionSummaryItem => ({
  id: r.id,
  number: Number(r.number),
  title: r.title,
  playedOn: r.played_on,
  published: !!Number(r.published),
  recap: role === 'gm' || Number(r.published) ? r.recap : '',
  updatedAt: r.updated_at,
});

const toPageSummary = (r: PageRow): WikiPageSummary => ({
  slug: r.slug,
  title: r.title,
  kind: r.kind,
  gmOnly: !!Number(r.gm_only),
  updatedAt: r.updated_at,
});

// Diário (/api/campaigns/:id/sessions) e wiki (/api/campaigns/:id/wiki) da campanha.
// O mestre escreve tudo; jogadores leem os recaps publicados e as páginas que não são só do mestre.
export function journalRoutes(db: Db) {
  const r = Router();
  r.use(requireUser);

  async function campaign(id: string, userId: string) {
    const role = await campaignRole(db, id, userId);
    if (!role) return null;
    const c = (await db.get<{ name: string; discord_webhook: string }>(
      'SELECT name, discord_webhook FROM campaigns WHERE id = ?',
      id,
    ))!;
    return { role, name: c.name, webhook: c.discord_webhook };
  }

  // Publica o recap no Discord da campanha (se houver webhook).
  async function toDiscord(req: Request, c: { name: string; webhook: string }, row: SessionRow): Promise<boolean> {
    const base = `${appUrl(req)}/campanhas/${row.campaign_id}`;
    const n = Number(row.number);
    return postRecapToDiscord(c.webhook, {
      campaignName: c.name,
      title: row.title ? `Sessão ${n}: ${row.title}` : `Sessão ${n}`,
      playedOn: row.played_on,
      recap: row.recap,
      sessionUrl: `${base}/diario/${row.id}`,
      wikiBase: `${base}/wiki`,
    });
  }

  // Combates e rolagens marcantes desde o resumo da sessão anterior.
  async function summarize(campaignId: string, number: number): Promise<SessionSummary> {
    const prev = await db.get<{ summary: string }>(
      'SELECT summary FROM campaign_sessions WHERE campaign_id = ? AND number < ? ORDER BY number DESC LIMIT 1',
      campaignId,
      number,
    );
    const from = prev ? (JSON.parse(prev.summary) as SessionSummary).until : '';
    const until = now();
    const encounters = await db.all<{ name: string; data: string }>(
      `SELECT name, data FROM encounters WHERE campaign_id = ? AND updated_at > ? AND updated_at <= ?
       ORDER BY created_at`,
      campaignId,
      from,
      until,
    );
    const rolls = await db.all<{ data: string; display_name: string }>(
      `SELECT r.data, u.display_name FROM campaign_rolls r JOIN users u ON u.id = r.user_id
       WHERE r.campaign_id = ? AND r.gm_only = 0 AND r.created_at > ? AND r.created_at <= ? ORDER BY r.created_at`,
      campaignId,
      from,
      until,
    );
    return buildSessionSummary(
      {
        encounters: encounters.map((e) => ({ name: e.name, state: encounterStateSchema.parse(JSON.parse(e.data)) })),
        rolls: rolls.map((x) => ({ ...rollRecordSchema.parse(JSON.parse(x.data)), userName: x.display_name })),
      },
      from,
      until,
    );
  }

  async function sessionDto(row: SessionRow, role: 'gm' | 'player', campaignName: string, webhook = ''): Promise<SessionDto> {
    return {
      ...toItem(row, role),
      campaignId: row.campaign_id,
      campaignName,
      role,
      version: Number(row.version),
      ...(role === 'gm'
        ? { gmNotes: row.gm_notes, summary: JSON.parse(row.summary) as SessionSummary, hasDiscord: !!webhook }
        : {}),
    };
  }

  const getSession = (campaignId: string, sid: string) =>
    db.get<SessionRow>('SELECT * FROM campaign_sessions WHERE id = ? AND campaign_id = ?', sid, campaignId);

  // ---- Sessões ----

  r.get('/:id/sessions', async (req, res) => {
    const c = await campaign(req.params.id, req.user!.id);
    if (!c) return void res.status(404).json({ error: 'Campanha não encontrada.' });
    const rows = await db.all<SessionRow>(
      `SELECT * FROM campaign_sessions WHERE campaign_id = ? AND (? = 'gm' OR published = 1) ORDER BY number DESC`,
      req.params.id,
      c.role,
    );
    res.json(rows.map((row) => toItem(row, c.role)));
  });

  r.post('/:id/sessions', async (req, res) => {
    const c = await campaign(req.params.id, req.user!.id);
    if (!c) return void res.status(404).json({ error: 'Campanha não encontrada.' });
    if (c.role !== 'gm') return void res.status(403).json({ error: 'Só o mestre escreve o diário.' });
    const body = sessionCreateSchema.parse(req.body);
    const last = await db.get<{ n: number | null }>(
      'SELECT MAX(number) AS n FROM campaign_sessions WHERE campaign_id = ?',
      req.params.id,
    );
    const number = Number(last?.n ?? 0) + 1;
    const id = newId();
    const at = now();
    await db.run(
      `INSERT INTO campaign_sessions (id, campaign_id, number, title, played_on, summary, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      id,
      req.params.id,
      number,
      body.title,
      body.playedOn,
      JSON.stringify(await summarize(req.params.id, number)),
      at,
      at,
    );
    res.status(201).json(await sessionDto((await getSession(req.params.id, id))!, 'gm', c.name, c.webhook));
  });

  r.get('/:id/sessions/:sid', async (req, res) => {
    const c = await campaign(req.params.id, req.user!.id);
    const row = c && (await getSession(req.params.id, req.params.sid));
    if (!c || !row || (c.role !== 'gm' && !Number(row.published)))
      return void res.status(404).json({ error: 'Sessão não encontrada.' });
    res.json(await sessionDto(row, c.role, c.name, c.webhook));
  });

  r.put('/:id/sessions/:sid', async (req, res) => {
    const c = await campaign(req.params.id, req.user!.id);
    const row = c && (await getSession(req.params.id, req.params.sid));
    if (!c || !row) return void res.status(404).json({ error: 'Sessão não encontrada.' });
    if (c.role !== 'gm') return void res.status(403).json({ error: 'Só o mestre escreve o diário.' });
    const body = sessionUpdateSchema.parse(req.body);
    const { changes } = await db.run(
      `UPDATE campaign_sessions SET title = ?, played_on = ?, gm_notes = ?, recap = ?, published = ?,
       version = version + 1, updated_at = ? WHERE id = ? AND version = ?`,
      body.title,
      body.playedOn,
      body.gmNotes,
      body.recap,
      body.published ? 1 : 0,
      now(),
      row.id,
      body.version,
    );
    const fresh = (await getSession(req.params.id, row.id))!;
    const current = await sessionDto(fresh, 'gm', c.name, c.webhook);
    if (!changes) return void res.status(409).json({ error: 'A sessão foi alterada em outro lugar.', current });
    // Acabou de publicar: avisa o canal do Discord.
    if (body.published && !Number(row.published) && c.webhook && fresh.recap.trim())
      current.discord = (await toDiscord(req, c, fresh)) ? 'sent' : 'failed';
    res.json(current);
  });

  // Reenvia um recap publicado ao Discord.
  r.post('/:id/sessions/:sid/discord', async (req, res) => {
    const c = await campaign(req.params.id, req.user!.id);
    const row = c && (await getSession(req.params.id, req.params.sid));
    if (!c || !row) return void res.status(404).json({ error: 'Sessão não encontrada.' });
    if (c.role !== 'gm') return void res.status(403).json({ error: 'Só o mestre escreve o diário.' });
    if (!c.webhook) return void res.status(400).json({ error: 'A campanha não tem webhook do Discord.' });
    if (!Number(row.published) || !row.recap.trim())
      return void res.status(400).json({ error: 'Publique o recap antes de enviar ao Discord.' });
    if (!(await toDiscord(req, c, row))) return void res.status(502).json({ error: 'O Discord recusou a mensagem.' });
    res.status(204).end();
  });

  // ---- Discord ----

  r.put('/:id/discord', async (req, res) => {
    const c = await campaign(req.params.id, req.user!.id);
    if (!c) return void res.status(404).json({ error: 'Campanha não encontrada.' });
    if (c.role !== 'gm') return void res.status(403).json({ error: 'Só o mestre muda o Discord da campanha.' });
    const parsed = discordWebhookSchema.safeParse(req.body);
    if (!parsed.success)
      return void res.status(400).json({ error: 'Cole o endereço do webhook do Discord (https://discord.com/api/webhooks/…).' });
    await db.run('UPDATE campaigns SET discord_webhook = ? WHERE id = ?', parsed.data.webhookUrl, req.params.id);
    res.json({ webhookUrl: parsed.data.webhookUrl });
  });

  r.post('/:id/discord/test', async (req, res) => {
    const c = await campaign(req.params.id, req.user!.id);
    if (!c) return void res.status(404).json({ error: 'Campanha não encontrada.' });
    if (c.role !== 'gm') return void res.status(403).json({ error: 'Só o mestre muda o Discord da campanha.' });
    if (!c.webhook) return void res.status(400).json({ error: 'A campanha não tem webhook do Discord.' });
    if (!(await testDiscordWebhook(c.webhook, c.name))) return void res.status(502).json({ error: 'O Discord recusou a mensagem.' });
    res.status(204).end();
  });

  // Refaz o resumo automático (o mestre pode criar a entrada antes de jogar).
  r.post('/:id/sessions/:sid/summary', async (req, res) => {
    const c = await campaign(req.params.id, req.user!.id);
    const row = c && (await getSession(req.params.id, req.params.sid));
    if (!c || !row) return void res.status(404).json({ error: 'Sessão não encontrada.' });
    if (c.role !== 'gm') return void res.status(403).json({ error: 'Só o mestre escreve o diário.' });
    const summary = await summarize(req.params.id, Number(row.number));
    await db.run('UPDATE campaign_sessions SET summary = ? WHERE id = ?', JSON.stringify(summary), row.id);
    res.json(summary);
  });

  r.delete('/:id/sessions/:sid', async (req, res) => {
    const c = await campaign(req.params.id, req.user!.id);
    if (!c) return void res.status(404).json({ error: 'Campanha não encontrada.' });
    if (c.role !== 'gm') return void res.status(403).json({ error: 'Só o mestre escreve o diário.' });
    await db.run('DELETE FROM campaign_sessions WHERE id = ? AND campaign_id = ?', req.params.sid, req.params.id);
    res.status(204).end();
  });

  // ---- IA ----

  r.get('/:id/ai', async (req, res) => {
    const c = await campaign(req.params.id, req.user!.id);
    if (!c) return void res.status(404).json({ error: 'Campanha não encontrada.' });
    const dto: AiStatusDto = {
      enabled: aiEnabled() && c.role === 'gm',
      usedUsd: c.role === 'gm' ? await campaignAiSpentUsd(db, req.params.id) : 0,
      limitUsd: aiMonthlyLimitUsd(),
    };
    res.json(dto);
  });

  // Rascunho do recap em prosa a partir das notas e do resumo. Não grava: o mestre revisa e salva.
  r.post('/:id/sessions/:sid/ai-recap', async (req, res) => {
    const c = await campaign(req.params.id, req.user!.id);
    const row = c && (await getSession(req.params.id, req.params.sid));
    if (!c || !row) return void res.status(404).json({ error: 'Sessão não encontrada.' });
    if (c.role !== 'gm') return void res.status(403).json({ error: 'Só o mestre escreve o diário.' });
    if (!aiEnabled()) return void res.status(503).json({ error: 'A IA não está configurada no servidor.' });
    if ((await campaignAiSpentUsd(db, req.params.id)) >= aiMonthlyLimitUsd())
      return void res.status(429).json({ error: 'A campanha atingiu o limite mensal de uso da IA.' });
    const { gmNotes, locale } = z
      .object({ gmNotes: z.string().max(20000).optional(), locale: z.enum(['pt', 'en']).default('pt') })
      .parse(req.body ?? {});
    const prev = await db.get<{ recap: string }>(
      'SELECT recap FROM campaign_sessions WHERE campaign_id = ? AND number < ? ORDER BY number DESC LIMIT 1',
      req.params.id,
      row.number,
    );
    const titles = await db.all<{ title: string }>('SELECT title FROM wiki_pages WHERE campaign_id = ? ORDER BY title', req.params.id);
    try {
      res.json(
        await writeRecap(db, {
          userId: req.user!.id,
          campaignId: req.params.id,
          campaignName: c.name,
          session: { number: Number(row.number), title: row.title, playedOn: row.played_on },
          gmNotes: gmNotes ?? row.gm_notes,
          summary: summaryText(JSON.parse(row.summary) as SessionSummary),
          previousRecap: prev?.recap ?? '',
          wikiTitles: titles.map((t) => t.title),
          locale,
        }),
      );
    } catch (e) {
      if (e instanceof AiError) return void res.status(502).json({ error: e.message });
      throw e;
    }
  });

  // ---- Wiki ----

  const visiblePages = (campaignId: string, role: 'gm' | 'player') =>
    db.all<PageRow>(
      `SELECT * FROM wiki_pages WHERE campaign_id = ? AND (? = 'gm' OR gm_only = 0) ORDER BY title`,
      campaignId,
      role,
    );

  r.get('/:id/wiki', async (req, res) => {
    const c = await campaign(req.params.id, req.user!.id);
    if (!c) return void res.status(404).json({ error: 'Campanha não encontrada.' });
    const dto: WikiIndexDto = {
      campaignId: req.params.id,
      campaignName: c.name,
      role: c.role,
      pages: (await visiblePages(req.params.id, c.role)).map(toPageSummary),
    };
    res.json(dto);
  });

  async function pageDto(row: PageRow, role: 'gm' | 'player', campaignName: string): Promise<WikiPageDto> {
    const links = (text: string) => wikiLinks(text).some((name) => wikiSlug(name) === row.slug);
    const pages = (await visiblePages(row.campaign_id, role)).filter((p) => p.id !== row.id && links(p.body));
    const sessions = await db.all<{ id: string; number: number; title: string; recap: string }>(
      `SELECT id, number, title, recap FROM campaign_sessions WHERE campaign_id = ? AND (? = 'gm' OR published = 1)
       ORDER BY number`,
      row.campaign_id,
      role,
    );
    return {
      ...toPageSummary(row),
      id: row.id,
      campaignId: row.campaign_id,
      campaignName,
      role,
      version: Number(row.version),
      body: row.body,
      ...(role === 'gm' ? { gmSecret: row.gm_secret } : {}),
      backlinks: [
        ...pages.map((p) => ({ kind: 'page' as const, title: p.title, slug: p.slug })),
        ...sessions
          .filter((s) => links(s.recap))
          .map((s) => ({ kind: 'session' as const, title: s.title ? `${s.number}. ${s.title}` : String(s.number), sessionId: s.id })),
      ],
    };
  }

  const getPage = (campaignId: string, slug: string) =>
    db.get<PageRow>('SELECT * FROM wiki_pages WHERE campaign_id = ? AND slug = ?', campaignId, slug);

  r.get('/:id/wiki/:slug', async (req, res) => {
    const c = await campaign(req.params.id, req.user!.id);
    const row = c && (await getPage(req.params.id, req.params.slug));
    if (!c || !row || (c.role !== 'gm' && Number(row.gm_only))) return void res.status(404).json({ error: 'Página não encontrada.' });
    res.json(await pageDto(row, c.role, c.name));
  });

  r.post('/:id/wiki', async (req, res) => {
    const c = await campaign(req.params.id, req.user!.id);
    if (!c) return void res.status(404).json({ error: 'Campanha não encontrada.' });
    if (c.role !== 'gm') return void res.status(403).json({ error: 'Só o mestre edita a wiki.' });
    const body = wikiPageInputSchema.parse(req.body);
    const slug = wikiSlug(body.title);
    if (await getPage(req.params.id, slug)) return void res.status(409).json({ error: 'Já existe uma página com esse nome.', slug });
    const at = now();
    await db.run(
      `INSERT INTO wiki_pages (id, campaign_id, slug, title, kind, body, gm_secret, gm_only, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      newId(),
      req.params.id,
      slug,
      body.title,
      body.kind,
      body.body,
      body.gmSecret,
      body.gmOnly ? 1 : 0,
      at,
      at,
    );
    res.status(201).json(await pageDto((await getPage(req.params.id, slug))!, 'gm', c.name));
  });

  // Renomear muda o endereço (slug); os links [[Nome antigo]] das outras páginas ficam sem destino.
  r.put('/:id/wiki/:slug', async (req, res) => {
    const c = await campaign(req.params.id, req.user!.id);
    const row = c && (await getPage(req.params.id, req.params.slug));
    if (!c || !row) return void res.status(404).json({ error: 'Página não encontrada.' });
    if (c.role !== 'gm') return void res.status(403).json({ error: 'Só o mestre edita a wiki.' });
    const body = wikiPageUpdateSchema.parse(req.body);
    const slug = wikiSlug(body.title);
    if (slug !== row.slug && (await getPage(req.params.id, slug)))
      return void res.status(409).json({ error: 'Já existe uma página com esse nome.', slug });
    const { changes } = await db.run(
      `UPDATE wiki_pages SET slug = ?, title = ?, kind = ?, body = ?, gm_secret = ?, gm_only = ?,
       version = version + 1, updated_at = ? WHERE id = ? AND version = ?`,
      slug,
      body.title,
      body.kind,
      body.body,
      body.gmSecret,
      body.gmOnly ? 1 : 0,
      now(),
      row.id,
      body.version,
    );
    const fresh = (await db.get<PageRow>('SELECT * FROM wiki_pages WHERE id = ?', row.id))!;
    const current = await pageDto(fresh, 'gm', c.name);
    if (!changes) return void res.status(409).json({ error: 'A página foi alterada em outro lugar.', current });
    res.json(current);
  });

  r.delete('/:id/wiki/:slug', async (req, res) => {
    const c = await campaign(req.params.id, req.user!.id);
    if (!c) return void res.status(404).json({ error: 'Campanha não encontrada.' });
    if (c.role !== 'gm') return void res.status(403).json({ error: 'Só o mestre edita a wiki.' });
    await db.run('DELETE FROM wiki_pages WHERE campaign_id = ? AND slug = ?', req.params.id, req.params.slug);
    res.status(204).end();
  });

  return r;
}
