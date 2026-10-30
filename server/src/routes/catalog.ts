import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { Router, type Response } from 'express';
import {
  buildCharacterCatalog,
  buildItemCatalog,
  buildMonsterCatalog,
  buildSpellCatalog,
  publishedDates,
  type CatalogItem,
  type CatalogSources,
  type CatalogSpell,
  type CharacterCatalog,
  type CharacterCatalogBuild,
  type DescriptionsPt,
  type MonsterCatalogBuild,
  type MonsterCatalogIndex,
} from '@dnd55/shared';
import { z } from 'zod';
import { requireUser } from '../auth';

// Catálogos opcionais do 5etools (monstros e criação de personagem), separados
// dos dados do SRD. Vêm de
// uma de duas fontes, e some do app se nenhuma estiver configurada:
// - pasta local data/5etools/bestiary (baixada por `npm run dados:5etools`, fora do git);
// - FIVETOOLS_URL: endereço da pasta data de um espelho do 5etools, lido sob demanda.
// Monstros: o servidor só entrega os arquivos e a conversão roda no navegador
// (import5etools). Personagem: o servidor monta um catálogo compacto
// (catalog5etools) uma vez por instância, porque os arquivos somam ~10 MB.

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

const readJson = async (path: string) => JSON.parse(await readSource(path));

// Cada catálogo é montado uma vez; se falhar, a próxima requisição tenta de novo.
function memo<T>(load: () => Promise<T>) {
  let p: Promise<T> | null = null;
  return () => {
    if (!p) {
      p = load();
      p.catch(() => (p = null));
    }
    return p;
  };
}

const meta = memo(async () => ({ books: await readJson('books.json'), adventures: await readJson('adventures.json') }));

const characterBuild = memo<CharacterCatalogBuild>(async () => {
  const index: Record<string, string> = await readJson('class/index.json');
  const [classFiles, races, backgrounds, feats, optionalFeatures, items, itemsBase, m] = await Promise.all([
    Promise.all(Object.values(index).map((f) => readJson(`class/${f}`))),
    readJson('races.json'),
    readJson('backgrounds.json'),
    readJson('feats.json'),
    readJson('optionalfeatures.json'),
    readJson('items.json'),
    readJson('items-base.json'),
    meta(),
  ]);
  return buildCharacterCatalog({ classFiles, races, backgrounds, feats, optionalFeatures, items, itemsBase, ...m });
});

const spellCatalog = memo<CatalogSpell[]>(async () => {
  const index: Record<string, string> = await readJson('spells/index.json');
  const [spellFiles, sources, m] = await Promise.all([
    Promise.all(Object.values(index).map((f) => readJson(`spells/${f}`))),
    readJson('spells/sources.json'),
    meta(),
  ]);
  return buildSpellCatalog({ spellFiles, sources, ...m });
});

const itemCatalog = memo<CatalogItem[]>(async () => {
  const [items, itemsBase, magicVariants, m] = await Promise.all([
    readJson('items.json'),
    readJson('items-base.json'),
    // Armas e armaduras +1, +2, +3; pastas baixadas antes não têm o arquivo.
    readJson('magicvariants.json').catch(() => null),
    meta(),
  ]);
  return buildItemCatalog({ items, itemsBase, magicVariants, ...m });
});

// Todos os monstros (~4.500, ~12 MB de bestiários), com _copy resolvido entre livros.
const monsterBuild = memo<MonsterCatalogBuild>(async () => {
  const idx = await index();
  if (!idx) throw new Error('Sem bestiários do 5etools.');
  const [bestiaryFiles, m] = await Promise.all([
    Promise.all(Object.values(idx).map((f) => cached(`bestiary/${f}`).then((t) => JSON.parse(t)))),
    meta().catch(() => null),
  ]);
  const dates = m ? publishedDates(m.books, m.adventures) : { published: {}, names: {} };
  return buildMonsterCatalog({ bestiaryFiles, published: dates.published, books: dates.names });
});

// Descrições traduzidas por `npm run traducoes:descricoes` (fora do git, como o 5etools):
// data/traducoes/descricoes-pt.json (ou DESCRICOES_PT_FILE) ou DESCRICOES_PT_URL. Sem nenhum dos dois, as
// descrições ficam em inglês.
const descriptionsPt = memo<Map<string, string>>(async () => {
  const url = process.env.DESCRICOES_PT_URL;
  let raw: string;
  if (url) {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`descrições respondeu ${res.status}`);
    raw = await res.text();
  } else {
    const file = process.env.DESCRICOES_PT_FILE ?? resolve(process.cwd(), '../data/traducoes/descricoes-pt.json');
    raw = await readFile(file, 'utf8'); // sem arquivo: tenta de novo na próxima vez
  }
  return new Map(Object.entries(JSON.parse(raw) as DescriptionsPt));
});

const MAX_ENTRIES = 200;
const MAX_DESCRIPTION_KEYS = 2000;

const EMPTY: CharacterCatalog = {
  available: false,
  books: {},
  classes: [],
  species: [],
  backgrounds: [],
  feats: [],
  optionalFeatures: [],
};

export function catalogRoutes() {
  const r = Router();
  r.use(requireUser);

  r.get('/monsters', async (_req, res) => {
    const idx = await index();
    const body: CatalogSources = {
      available: !!idx,
      sources: Object.entries(idx ?? {}).map(([id, file]) => ({ id, file })),
      published: await meta()
        .then((m) => publishedDates(m.books, m.adventures).published)
        .catch(() => undefined),
    };
    res.json(body);
  });

  // Índice de todos os monstros, para o catálogo navegável.
  r.get('/monsters-index', async (_req, res) => {
    try {
      res.set('cache-control', 'private, max-age=3600').json((await monsterBuild()).index);
    } catch {
      res.json({ available: false, monsters: [], books: {}, published: {} } satisfies MonsterCatalogIndex);
    }
  });

  // Fichas completas (JSON do 5etools com _copy resolvido) de até 200 monstros.
  r.post('/monsters-entries', async (req, res) => {
    const keys = z.array(z.string().max(300)).min(1).max(MAX_ENTRIES).parse(req.body?.keys);
    try {
      const { raw } = await monsterBuild();
      res.json(keys.map((k) => raw.get(k)).filter(Boolean));
    } catch {
      res.status(502).json({ error: 'Não foi possível ler os monstros do 5etools.' });
    }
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

  // Criação de personagem. Os dados mudam pouco: o navegador guarda por 1 hora.
  const browserCache = (res: Response) => res.set('cache-control', 'private, max-age=3600');

  r.get('/character', async (_req, res) => {
    try {
      browserCache(res).json((await characterBuild()).catalog);
    } catch {
      res.json(EMPTY);
    }
  });

  r.get('/character/class/:source/:name', async (req, res) => {
    try {
      const detail = (await characterBuild()).details.get(`${req.params.name}|${req.params.source}`);
      if (!detail) return void res.status(404).json({ error: 'Classe não encontrada.' });
      browserCache(res).json(detail);
    } catch {
      res.status(502).json({ error: 'Não foi possível ler as classes do 5etools.' });
    }
  });

  r.get('/character/spells', async (_req, res) => {
    try {
      browserCache(res).json(await spellCatalog());
    } catch {
      res.status(502).json({ error: 'Não foi possível ler as magias do 5etools.' });
    }
  });

  r.get('/character/items', async (_req, res) => {
    try {
      browserCache(res).json(await itemCatalog());
    } catch {
      res.status(502).json({ error: 'Não foi possível ler os itens do 5etools.' });
    }
  });

  // Parágrafos traduzidos das descrições, pelas chaves de paragraphKey.
  r.post('/descriptions-pt', async (req, res) => {
    const keys = z.array(z.string().max(20)).max(MAX_DESCRIPTION_KEYS).parse(req.body?.keys);
    try {
      const pt = await descriptionsPt();
      const out: DescriptionsPt = {};
      for (const k of keys) {
        const v = pt.get(k);
        if (v) out[k] = v;
      }
      res.json(out);
    } catch {
      res.json({});
    }
  });

  return r;
}
