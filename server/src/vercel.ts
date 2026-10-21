import type { IncomingMessage, ServerResponse } from 'node:http';
import { createApp } from './app';
import { openDb } from './db';

// Entrada da função serverless na Vercel. A conexão e as migrações são feitas
// uma vez por instância e reaproveitadas entre requisições.
const appPromise = process.env.DATABASE_URL ? openDb().then(createApp) : null;

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  if (!appPromise) {
    // Sem banco hospedado o SQLite não persistiria na Vercel; avisa em vez de quebrar.
    res.writeHead(503, { 'content-type': 'application/json' });
    return void res.end(JSON.stringify({ error: 'Banco de dados não configurado (DATABASE_URL).' }));
  }
  const app = await appPromise;
  app(req as never, res as never);
}
