import Anthropic from '@anthropic-ai/sdk';
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod';
import { z } from 'zod';
import { WIKI_KINDS, type AiRecapDto } from '@dnd55/shared';
import { newId, now, type Db } from './db';

// Camada de IA (opcional). Só liga com ANTHROPIC_API_KEY no servidor; sem ela os
// botões de IA somem e o resto do app funciona igual.
// AI_MODEL troca o modelo (padrão claude-opus-5-5); AI_MONTHLY_LIMIT_USD é o teto de
// gasto por campanha no mês (padrão US$ 2), além do limite que dá para pôr no Console.

const MODEL = process.env.AI_MODEL || 'claude-opus-5-5';

// US$ por milhão de tokens (entrada, saída), tabela da API em nov/2026.
const PRICES: Record<string, [number, number]> = {
  'claude-opus-5-5': [4, 20],
  'claude-sonnet-5-5': [2, 10],
  'claude-haiku-5-5': [0.1, 0.5],
};

export const aiEnabled = () => !!process.env.ANTHROPIC_API_KEY;
export const aiMonthlyLimitUsd = () => Number(process.env.AI_MONTHLY_LIMIT_USD || 2);

let client: Anthropic | null = null;
const getClient = () => (client ??= new Anthropic());

// Custo em milionésimos de dólar (inteiro, para somar no banco sem arredondar).
export function costMicros(model: string, input: number, output: number): number {
  const [pin, pout] = PRICES[model] ?? PRICES['claude-opus-5-5'];
  return Math.round(input * pin + output * pout);
}

const monthStart = () => new Date().toISOString().slice(0, 7) + '-01';

export async function campaignAiSpentUsd(db: Db, campaignId: string): Promise<number> {
  const row = await db.get<{ total: number | string | null }>(
    'SELECT SUM(cost_micros) AS total FROM ai_usage WHERE campaign_id = ? AND created_at >= ?',
    campaignId,
    monthStart(),
  );
  return Number(row?.total ?? 0) / 1e6;
}

async function recordUsage(db: Db, userId: string, campaignId: string, feature: string, model: string, input: number, output: number) {
  const micros = costMicros(model, input, output);
  await db.run(
    `INSERT INTO ai_usage (id, user_id, campaign_id, feature, model, input_tokens, output_tokens, cost_micros, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    newId(),
    userId,
    campaignId,
    feature,
    model,
    input,
    output,
    micros,
    now(),
  );
  return micros / 1e6;
}

export class AiError extends Error {}

const RecapOutput = z.object({
  recap: z.string(),
  sugestoes: z.array(z.object({ titulo: z.string(), tipo: z.enum(WIKI_KINDS), texto: z.string() })),
});

const SYSTEM_PT = `Você ajuda o mestre de uma campanha de Dungeons & Dragons a escrever o recap de uma sessão, o texto que os jogadores leem antes da próxima.

Regras do recap:
- Português do Brasil, em prosa narrativa no passado, 3 a 6 parágrafos curtos, separados por linha em branco. Sem títulos.
- Use só o que está nas notas do mestre e no resumo automático. Não invente acontecimentos, nomes nem números.
- As notas são do mestre e podem ter segredos (planos de vilões, coisas que os personagens não descobriram, trechos marcados como segredo). Não revele nada disso: conte só o que os personagens viveram.
- Escreva o nome de pessoas, lugares, facções, itens e missões importantes entre [[colchetes duplos]], como [[Nome]], para virar link da wiki. Use exatamente o título da página quando ela já existir.
- Termine com uma frase sobre onde o grupo parou ou o que ficou pendente.

Sugestões para a wiki:
- Para cada nome importante citado no recap que ainda não tem página, sugira uma página: título (o mesmo usado nos colchetes), tipo (npc, place, faction, item, quest ou lore) e um texto curto de 1 a 3 frases só com o que os personagens sabem.
- No máximo 6 sugestões. Nenhuma para páginas que já existem.`;

const SYSTEM_EN = SYSTEM_PT.replace(
  'Português do Brasil,',
  'Write in English (the notes may be in Portuguese),',
);

export async function writeRecap(
  db: Db,
  args: {
    userId: string;
    campaignId: string;
    campaignName: string;
    session: { number: number; title: string; playedOn: string };
    gmNotes: string;
    summary: string;
    previousRecap: string;
    wikiTitles: string[];
    locale: 'pt' | 'en';
  },
): Promise<AiRecapDto> {
  const input = [
    `Campanha: ${args.campaignName}`,
    `Sessão ${args.session.number}${args.session.title ? ` — ${args.session.title}` : ''} (${args.session.playedOn})`,
    `Páginas que já existem na wiki: ${args.wikiTitles.length ? args.wikiTitles.join('; ') : '(nenhuma)'}`,
    `Recap da sessão anterior (só para contexto e continuidade):\n${args.previousRecap.slice(0, 4000) || '(nenhum)'}`,
    `Resumo automático do que o app registrou nesta sessão (combates e rolagens):\n${args.summary || '(nada registrado)'}`,
    `Notas do mestre sobre esta sessão:\n${args.gmNotes || '(sem notas)'}`,
  ].join('\n\n');

  let res;
  try {
    res = await getClient().beta.messages.parse({
      model: MODEL,
      max_tokens: 8000,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      output_config: { effort: 'medium', format: betaZodOutputFormat(RecapOutput) },
      system: args.locale === 'en' ? SYSTEM_EN : SYSTEM_PT,
      messages: [{ role: 'user', content: input }],
    });
  } catch (e) {
    if (e instanceof Anthropic.AuthenticationError) throw new AiError('Chave da API inválida no servidor.');
    if (e instanceof Anthropic.RateLimitError) throw new AiError('A IA está ocupada. Tente de novo em instantes.');
    if (e instanceof Anthropic.APIError) throw new AiError(`A IA respondeu com erro (${e.status}).`);
    throw e;
  }
  const costUsd = await recordUsage(
    db,
    args.userId,
    args.campaignId,
    'recap',
    res.model,
    res.usage.input_tokens + (res.usage.cache_read_input_tokens ?? 0) + (res.usage.cache_creation_input_tokens ?? 0),
    res.usage.output_tokens,
  );
  if (res.stop_reason === 'refusal') throw new AiError('A IA recusou escrever este recap.');
  if (!res.parsed_output) throw new AiError('A IA não devolveu um recap válido. Tente de novo.');
  const existing = new Set(args.wikiTitles.map((t) => t.toLowerCase()));
  return {
    recap: res.parsed_output.recap.trim(),
    suggestions: res.parsed_output.sugestoes
      .filter((s) => s.titulo.trim() && !existing.has(s.titulo.trim().toLowerCase()))
      .slice(0, 6)
      .map((s) => ({ title: s.titulo.trim(), kind: s.tipo, body: s.texto.trim() })),
    costUsd,
  };
}
