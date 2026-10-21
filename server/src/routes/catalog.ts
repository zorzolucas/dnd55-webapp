import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { Router } from 'express';
import type { CatalogSources } from '@dnd55/shared';
import { requireUser } from '../auth';

// Catálogo opcional de monstros do 5etools, separado dos dados do SRD. Vem de
// uma de duas fontes, e some do app se nenhuma estiver configurada:
// - pasta local data/5etools/bestiary (baixada por `npm run dados:5etools`, fora do git);
// - FIVETOOLS_URL: endereço da pasta data de um espelho do 5etools, lido sob demanda.
// O servidor só entrega os arquivos; a conversão roda no navegador (import5etools).

// O server roda a partir de server/ (npm run dev/start -w server).
const LOCAL_DIR = process.env.FIVETOOLS_DIR ?? resolve(process.cwd(), '../data/5etools');

async function readSource(path: string): Promise<string> {
  const url = process.env.FIVETOOLS_URL;
  if (url) {
    const res = await fetch(`${url.replace(/\/$/, '')}/${path}`);
    if (!res.ok) throw new Error(`5etools respondeu ${res.status}`);
    return res.text();
  }
  return readFile(`${LOCAL_DIR}/${path}`, 'utf8');
}

// Arquivos lidos ficam em memória enquanto a instância vive.
const cache = new Map<string, Promise<string>>();
function cached(path: string) {
  if (!cache.has(path)) {
    const p = readSource(path);
    cache.set(path, p);
    p.catch(() => cache.delete(path));
  }
  return cache.get(path)!;
}

async function index(): Promise<Record<string, string> | null> {
  try {
    return JSON.parse(await cached('bestiary/index.json'));
  } catch {
    return null;
  }
}

export function catalogRoutes() {
  const r = Router();
  r.use(requireUser);

  r.get('/monsters', async (_req, res) => {
    const idx = await index();
    const body: CatalogSources = {
      available: !!idx,
      sources: Object.entries(idx ?? {}).map(([id, file]) => ({ id, file })),
    };
    res.json(body);
  });

  // Devolve o bestiário de um livro (JSON do 5etools, sem conversão).
  r.get('/monsters/:source', async (req, res) => {
    const file = (await index())?.[req.params.source];
    if (!file || !/^[\w.-]+\.json$/.test(file)) return void res.status(404).json({ error: 'Livro não encontrado.' });
    try {
      res.type('json').send(await cached(`bestiary/${file}`));
    } catch {
      res.status(502).json({ error: 'Não foi possível ler este livro do 5etools.' });
    }
  });

  return r;
}
