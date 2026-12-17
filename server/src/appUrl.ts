import type { Request } from 'express';

// Endereço do app para links que saem do site (e-mail, Discord). Em produção vem de APP_URL
// ou do domínio de produção da Vercel, nunca do cabeçalho Host (que quem faz o pedido controla).
export function appUrl(req: Request): string {
  if (process.env.APP_URL) return process.env.APP_URL.replace(/\/$/, '');
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  return req.get('origin') ?? `${req.protocol}://${req.get('host')}`;
}
