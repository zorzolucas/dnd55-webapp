import { z } from 'zod';
import type { EncounterState } from './encounter';
import type { RollRecord } from './rolls';

// Diário da campanha (uma entrada por sessão jogada) e wiki (páginas ligadas por [[Nome]]).
// O mestre escreve; os jogadores leem o recap publicado e as páginas visíveis.

// ---- Sessões ----

export const sessionCreateSchema = z.object({
  title: z.string().max(120).default(''),
  playedOn: z.iso.date(), // AAAA-MM-DD
});

export const sessionUpdateSchema = z.object({
  title: z.string().max(120),
  playedOn: z.iso.date(),
  gmNotes: z.string().max(20000), // só o mestre vê
  recap: z.string().max(20000), // o que os jogadores leem depois de publicado
  published: z.boolean(),
  version: z.number().int(),
});
export type SessionUpdate = z.infer<typeof sessionUpdateSchema>;

// Resumo automático: o que o app registrou entre a sessão anterior e esta.
export interface SessionSummaryEncounter {
  name: string;
  status: EncounterState['status'];
  rounds: number;
  downed: string[]; // quem caiu (0 PV)
  events: string[]; // registro do combate, sem iniciativa e sem combatentes ocultos
}

export interface SessionSummaryRoll {
  source: string;
  label: string;
  total: number;
  outcome: 'crit' | 'fumble';
  userName: string;
}

export interface SessionSummary {
  from: string; // ISO; '' = desde o começo da campanha
  until: string; // ISO
  encounters: SessionSummaryEncounter[];
  rolls: SessionSummaryRoll[]; // 20 e 1 naturais
}

export const emptySessionSummary = (): SessionSummary => ({ from: '', until: '', encounters: [], rolls: [] });

export interface SessionSummaryItem {
  id: string;
  number: number;
  title: string;
  playedOn: string;
  published: boolean;
  recap: string; // vazio para jogadores enquanto não publicado
  updatedAt: string;
}

export interface SessionDto extends SessionSummaryItem {
  campaignId: string;
  campaignName: string;
  role: 'gm' | 'player';
  version: number;
  gmNotes?: string; // só o mestre
  summary?: SessionSummary; // só o mestre
  discord?: 'sent' | 'failed'; // na resposta de publicar, quando a campanha tem webhook
  hasDiscord?: boolean; // só o mestre: a campanha publica no Discord
}

const EVENTS_PER_ENCOUNTER = 15;
const SKIP_EVENT = /^(Iniciativa|Rodada \d+\.|O combate começou\.|.+ entrou no combate\.|.+: iniciativa -?\d+\.)/;

// Junta os combates e as rolagens do intervalo num resumo para o mestre.
export function buildSessionSummary(
  input: {
    encounters: { name: string; state: EncounterState }[];
    rolls: (Pick<RollRecord, 'source' | 'label' | 'total' | 'outcome'> & { userName?: string })[];
  },
  from: string,
  until: string,
): SessionSummary {
  const encounters = input.encounters
    .filter((e) => e.state.status !== 'preparing')
    .map(({ name, state }) => {
      const visible = state.log.filter((l) => !l.secret);
      const downed = [
        ...new Set(visible.flatMap((l) => (l.text.endsWith(' e caiu!') ? [l.text.replace(/ sofreu .*$/, '')] : []))),
      ];
      return {
        name,
        status: state.status,
        rounds: state.round,
        downed,
        events: visible
          .map((l) => l.text)
          .filter((t) => !SKIP_EVENT.test(t))
          .slice(-EVENTS_PER_ENCOUNTER),
      };
    });
  const rolls = input.rolls.flatMap((r) =>
    r.outcome ? [{ source: r.source, label: r.label, total: r.total, outcome: r.outcome, userName: r.userName ?? '' }] : [],
  );
  return { from, until, encounters, rolls };
}

// Texto simples do resumo, para mostrar e para mandar à IA.
export function summaryText(s: SessionSummary): string {
  const lines: string[] = [];
  for (const e of s.encounters) {
    lines.push(`Combate "${e.name}" (${e.rounds} rodada${e.rounds === 1 ? '' : 's'}${e.status === 'active' ? ', em andamento' : ''})`);
    if (e.downed.length) lines.push(`  Caíram: ${e.downed.join(', ')}`);
    for (const ev of e.events) lines.push(`  - ${ev}`);
  }
  if (s.rolls.length) {
    lines.push('Rolagens marcantes:');
    for (const r of s.rolls)
      lines.push(`  - ${r.source || r.userName}: ${r.label} = ${r.total} (${r.outcome === 'crit' ? '20 natural' : '1 natural'})`);
  }
  return lines.join('\n');
}

// ---- Wiki ----

export const WIKI_KINDS = ['npc', 'place', 'faction', 'item', 'quest', 'lore'] as const;
export type WikiKind = (typeof WIKI_KINDS)[number];

export const wikiPageInputSchema = z.object({
  title: z.string().trim().min(1).max(120),
  kind: z.enum(WIKI_KINDS).default('lore'),
  body: z.string().max(50000).default(''),
  gmSecret: z.string().max(20000).default(''), // só o mestre vê
  gmOnly: z.boolean().default(false), // página inteira escondida dos jogadores
});
export const wikiPageUpdateSchema = wikiPageInputSchema.extend({ version: z.number().int() });
export type WikiPageInput = z.infer<typeof wikiPageInputSchema>;

export interface WikiPageSummary {
  slug: string;
  title: string;
  kind: WikiKind;
  gmOnly: boolean;
  updatedAt: string;
}

export interface WikiPageDto extends WikiPageSummary {
  id: string;
  campaignId: string;
  campaignName: string;
  role: 'gm' | 'player';
  version: number;
  body: string;
  gmSecret?: string; // só o mestre
  // Quem aponta para esta página: outras páginas e recaps publicados.
  backlinks: { kind: 'page' | 'session'; title: string; slug?: string; sessionId?: string }[];
}

export interface WikiIndexDto {
  campaignId: string;
  campaignName: string;
  role: 'gm' | 'player';
  pages: WikiPageSummary[];
}

// "Sala do Trono de Ébano" → "sala-do-trono-de-ebano". O mesmo nome sempre dá o mesmo endereço.
export function wikiSlug(title: string): string {
  return (
    title
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 80) || 'pagina'
  );
}

// Nomes citados com [[Nome]] ou [[Nome|texto]], sem repetir.
export function wikiLinks(text: string): string[] {
  const out = new Map<string, string>();
  for (const m of text.matchAll(/\[\[([^\]|]+)(?:\|[^\]]*)?\]\]/g)) {
    const name = m[1].trim();
    if (name) out.set(wikiSlug(name), name);
  }
  return [...out.values()];
}

// ---- Texto da wiki e do recap ----
// Markdown pequeno: parágrafos, "- " em lista, "## " título, **negrito**, *itálico* e [[links]].

export type WikiInline =
  | { kind: 'text'; text: string }
  | { kind: 'bold'; text: string }
  | { kind: 'italic'; text: string }
  | { kind: 'link'; text: string; slug: string; title: string };

export type WikiBlock =
  | { kind: 'heading'; inline: WikiInline[] }
  | { kind: 'paragraph'; inline: WikiInline[] }
  | { kind: 'list'; items: WikiInline[][] };

export function parseWikiInline(text: string): WikiInline[] {
  const out: WikiInline[] = [];
  const re = /\[\[([^\]|]+)(?:\|([^\]]*))?\]\]|\*\*([^*]+)\*\*|\*([^*]+)\*/g;
  let last = 0;
  for (const m of text.matchAll(re)) {
    if (m.index > last) out.push({ kind: 'text', text: text.slice(last, m.index) });
    if (m[1] !== undefined) {
      const title = m[1].trim();
      out.push({ kind: 'link', text: (m[2] ?? '').trim() || title, slug: wikiSlug(title), title });
    } else if (m[3] !== undefined) out.push({ kind: 'bold', text: m[3] });
    else out.push({ kind: 'italic', text: m[4] });
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push({ kind: 'text', text: text.slice(last) });
  return out;
}

export function parseWikiText(text: string): WikiBlock[] {
  const blocks: WikiBlock[] = [];
  for (const chunk of text.replace(/\r\n/g, '\n').split(/\n\s*\n/)) {
    const lines = chunk.split('\n').filter((l) => l.trim());
    let para: string[] = [];
    const flush = () => {
      if (para.length) blocks.push({ kind: 'paragraph', inline: parseWikiInline(para.join(' ')) });
      para = [];
    };
    for (const line of lines) {
      const t = line.trim();
      if (/^#{1,3} /.test(t)) {
        flush();
        blocks.push({ kind: 'heading', inline: parseWikiInline(t.replace(/^#+ /, '')) });
      } else if (/^[-*] /.test(t)) {
        flush();
        const prev = blocks[blocks.length - 1];
        const item = parseWikiInline(t.slice(2));
        if (prev?.kind === 'list') prev.items.push(item);
        else blocks.push({ kind: 'list', items: [item] });
      } else para.push(t);
    }
    flush();
  }
  return blocks;
}

// ---- IA ----

export interface AiStatusDto {
  enabled: boolean; // há chave da API no servidor
  usedUsd: number; // gasto da campanha no mês
  limitUsd: number; // limite mensal por campanha
}

export interface AiRecapDto {
  recap: string;
  suggestions: { title: string; kind: WikiKind; body: string }[]; // páginas novas para a wiki
  costUsd: number;
}

// ---- Discord ----

// Só webhooks do Discord (o servidor faz POST nesse endereço; nada de URL livre).
export const DISCORD_WEBHOOK_RE = /^https:\/\/(?:(?:ptb|canary)\.)?discord(?:app)?\.com\/api\/webhooks\/\d+\/[\w-]+$/;
export const discordWebhookSchema = z.object({
  webhookUrl: z.union([z.literal(''), z.string().trim().regex(DISCORD_WEBHOOK_RE)]),
});

const DISCORD_EMBED_MAX = 4000; // o Discord aceita 4096 na descrição de um embed

// Recap no Markdown do Discord: [[Nome|texto]] vira link para a wiki (ou só o texto) e o
// texto é cortado em pedaços que cabem num embed, sem partir parágrafos quando dá.
export function recapForDiscord(text: string, wikiBase?: string): string[] {
  const md = text
    .replace(/\r\n/g, '\n')
    .replace(/\[\[([^\]|]+)(?:\|([^\]]*))?\]\]/g, (_m, name: string, label?: string) => {
      const shown = (label ?? '').trim() || name.trim();
      return wikiBase ? `[${shown}](${wikiBase}/${wikiSlug(name)})` : shown;
    })
    .trim();
  const chunks: string[] = [];
  let cur = '';
  for (const para of md.split(/\n\s*\n/)) {
    const pieces = para.length > DISCORD_EMBED_MAX ? para.match(new RegExp(`[\\s\\S]{1,${DISCORD_EMBED_MAX}}`, 'g'))! : [para];
    for (const p of pieces) {
      if (cur && cur.length + 2 + p.length > DISCORD_EMBED_MAX) {
        chunks.push(cur);
        cur = '';
      }
      cur = cur ? `${cur}\n\n${p}` : p;
    }
  }
  if (cur) chunks.push(cur);
  return chunks;
}
