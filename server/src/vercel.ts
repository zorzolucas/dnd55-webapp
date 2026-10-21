import type { IncomingMessage, ServerResponse } from 'node:http';
import { createApp } from './app';
import { openDb } from './db';

// Entrada da função serverless na Vercel. A conexão e as migrações são feitas
// uma vez por instância e reaproveitadas entre requisições.
const appPromise = openDb().then(createApp);

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  const app = await appPromise;
  app(req as never, res as never);
}
