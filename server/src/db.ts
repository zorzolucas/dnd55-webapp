import { randomUUID } from 'node:crypto';

// Camada fina sobre dois bancos:
// - Postgres quando existe DATABASE_URL (produção na Vercel, com Neon);
// - SQLite embutido do Node no desenvolvimento local.
// As queries usam `?` como placeholder e SQL comum aos dois dialetos. Datas são
// strings ISO geradas pela aplicação. Documentos de jogo (fichas e
// monstros) ficam em colunas JSON (texto); relações e permissões em tabelas normais.

type Param = string | number | null;

export interface Db {
  get<T>(sql: string, ...params: Param[]): Promise<T | undefined>;
  all<T>(sql: string, ...params: Param[]): Promise<T[]>;
  run(sql: string, ...params: Param[]): Promise<{ changes: number }>;
  tx<T>(fn: (db: Db) => Promise<T>): Promise<T>;
  close(): Promise<void>;
}

const MIGRATIONS: string[] = [
  `
  CREATE TABLE users (
    id TEXT PRIMARY KEY,
    email TEXT NOT NULL UNIQUE,
    display_name TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    created_at TEXT NOT NULL
  );
  CREATE TABLE sessions (
    token_hash TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires_at TEXT NOT NULL
  );
  CREATE TABLE campaigns (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    invite_code TEXT NOT NULL UNIQUE,
    created_at TEXT NOT NULL
  );
  CREATE TABLE campaign_members (
    campaign_id TEXT NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    role TEXT NOT NULL CHECK (role IN ('gm', 'player')),
    PRIMARY KEY (campaign_id, user_id)
  );
  CREATE TABLE characters (
    id TEXT PRIMARY KEY,
    owner_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    data TEXT NOT NULL,
    version INTEGER NOT NULL DEFAULT 1,
    share_token TEXT UNIQUE,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
  CREATE TABLE campaign_characters (
    campaign_id TEXT NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
    character_id TEXT NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
    PRIMARY KEY (campaign_id, character_id)
  );
  CREATE INDEX characters_owner ON characters(owner_id);
  CREATE INDEX campaign_characters_character ON campaign_characters(character_id);
  CREATE INDEX campaign_members_user ON campaign_members(user_id);
  `,
  // Monstros: do mestre que criou, opcionalmente ligados a uma campanha (os
  // mestres dela também editam). origin: 'custom' (criado no app) ou 'import'.
  `
  CREATE TABLE monsters (
    id TEXT PRIMARY KEY,
    owner_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    campaign_id TEXT REFERENCES campaigns(id) ON DELETE SET NULL,
    name TEXT NOT NULL,
    origin TEXT NOT NULL CHECK (origin IN ('custom', 'import')),
    data TEXT NOT NULL,
    version INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
  CREATE INDEX monsters_owner ON monsters(owner_id);
  CREATE INDEX monsters_campaign ON monsters(campaign_id);
  `,
  // Combates: documento JSON com rodada, turno, combatentes e registro.
  // status repete o do documento para listar sem abrir o JSON.
  `
  CREATE TABLE encounters (
    id TEXT PRIMARY KEY,
    campaign_id TEXT NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    status TEXT NOT NULL CHECK (status IN ('preparing', 'active', 'ended')),
    data TEXT NOT NULL,
    version INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
  CREATE INDEX encounters_campaign ON encounters(campaign_id);
  `,
  // Edição de regras da campanha (5.5 ou 5e 2014). Fichas e monstros guardam a
  // sua no próprio documento JSON; campanhas antigas são 5.5.
  `
  ALTER TABLE campaigns ADD COLUMN edition TEXT NOT NULL DEFAULT '55'
  `,
  // Histórico de rolagens da mesa: cada linha é uma rolagem (documento JSON com tipo,
  // dados e modificadores). gm_only: rolagem do mestre que os jogadores não veem.
  `
  CREATE TABLE campaign_rolls (
    id TEXT PRIMARY KEY,
    campaign_id TEXT NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    gm_only INTEGER NOT NULL DEFAULT 0,
    data TEXT NOT NULL,
    created_at TEXT NOT NULL
  );
  CREATE INDEX campaign_rolls_campaign ON campaign_rolls(campaign_id, created_at)
  `,
  // Recuperação de senha: só o hash do token, que vale 1 hora e é usado uma vez.
  `
  CREATE TABLE password_resets (
    token_hash TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires_at TEXT NOT NULL
  );
  CREATE INDEX password_resets_user ON password_resets(user_id)
  `,
  // Diário da campanha: uma linha por sessão jogada. gm_notes e summary (resumo
  // automático dos combates e rolagens, JSON) são só do mestre; recap é o texto publicado.
  `
  CREATE TABLE campaign_sessions (
    id TEXT PRIMARY KEY,
    campaign_id TEXT NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
    number INTEGER NOT NULL,
    title TEXT NOT NULL DEFAULT '',
    played_on TEXT NOT NULL,
    gm_notes TEXT NOT NULL DEFAULT '',
    recap TEXT NOT NULL DEFAULT '',
    summary TEXT NOT NULL,
    published INTEGER NOT NULL DEFAULT 0,
    version INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
  CREATE INDEX campaign_sessions_campaign ON campaign_sessions(campaign_id, number);
  CREATE TABLE wiki_pages (
    id TEXT PRIMARY KEY,
    campaign_id TEXT NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
    slug TEXT NOT NULL,
    title TEXT NOT NULL,
    kind TEXT NOT NULL,
    body TEXT NOT NULL DEFAULT '',
    gm_secret TEXT NOT NULL DEFAULT '',
    gm_only INTEGER NOT NULL DEFAULT 0,
    version INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    UNIQUE (campaign_id, slug)
  );
  CREATE TABLE ai_usage (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    campaign_id TEXT REFERENCES campaigns(id) ON DELETE SET NULL,
    feature TEXT NOT NULL,
    model TEXT NOT NULL,
    input_tokens INTEGER NOT NULL,
    output_tokens INTEGER NOT NULL,
    cost_micros INTEGER NOT NULL,
    created_at TEXT NOT NULL
  );
  CREATE INDEX ai_usage_campaign ON ai_usage(campaign_id, created_at)
  `,
  // Webhook do Discord onde o diário publica os recaps (só o mestre vê e muda).
  `
  ALTER TABLE campaigns ADD COLUMN discord_webhook TEXT NOT NULL DEFAULT ''
  `,
  // Mapas gerados: documento JSON com tipo, semente, opções e notas das áreas (a grade sai
  // da semente). Do mestre que criou; se ligado a uma campanha, os mestres dela também editam.
  `
  CREATE TABLE maps (
    id TEXT PRIMARY KEY,
    owner_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    campaign_id TEXT REFERENCES campaigns(id) ON DELETE SET NULL,
    name TEXT NOT NULL,
    data TEXT NOT NULL,
    version INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
  CREATE INDEX maps_owner ON maps(owner_id);
  CREATE INDEX maps_campaign ON maps(campaign_id)
  `,
];

async function migrate(db: Db) {
  await db.run('CREATE TABLE IF NOT EXISTS schema_migrations (version INTEGER PRIMARY KEY)');
  const row = await db.get<{ v: number | null }>('SELECT MAX(version) AS v FROM schema_migrations');
  for (let v = Number(row?.v ?? 0); v < MIGRATIONS.length; v++) {
    await db.tx(async (t) => {
      for (const stmt of MIGRATIONS[v].split(';').map((s) => s.trim()).filter(Boolean)) await t.run(stmt);
      await t.run('INSERT INTO schema_migrations (version) VALUES (?)', v + 1);
    });
  }
}

// ---- SQLite ----

async function openSqlite(file: string): Promise<Db> {
  const { DatabaseSync } = await import('node:sqlite');
  const sqlite = new DatabaseSync(file);
  sqlite.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
  // Transações em fila: só uma por vez (uso local, volume baixo).
  let queue: Promise<unknown> = Promise.resolve();
  const db: Db = {
    get: async (sql, ...p) => sqlite.prepare(sql).get(...p) as never,
    all: async (sql, ...p) => sqlite.prepare(sql).all(...p) as never,
    run: async (sql, ...p) => ({ changes: Number(sqlite.prepare(sql).run(...p).changes) }),
    tx(fn) {
      const run = async () => {
        sqlite.exec('BEGIN');
        try {
          const out = await fn(db);
          sqlite.exec('COMMIT');
          return out;
        } catch (e) {
          sqlite.exec('ROLLBACK');
          throw e;
        }
      };
      const result = queue.then(run, run);
      queue = result.catch(() => {});
      return result;
    },
    close: async () => sqlite.close(),
  };
  return db;
}

// ---- Postgres ----

const toPg = (sql: string) => {
  let i = 0;
  return sql.replace(/\?/g, () => `$${++i}`);
};

async function openPostgres(url: string): Promise<Db> {
  const { default: pg } = await import('pg');
  const pool = new pg.Pool({ connectionString: url, max: 5 });

  const wrap = (q: (text: string, params: Param[]) => Promise<{ rows: any[]; rowCount: number | null }>): Omit<Db, 'tx' | 'close'> => ({
    get: async (sql, ...p) => (await q(toPg(sql), p)).rows[0],
    all: async (sql, ...p) => (await q(toPg(sql), p)).rows,
    run: async (sql, ...p) => ({ changes: (await q(toPg(sql), p)).rowCount ?? 0 }),
  });

  const db: Db = {
    ...wrap((text, params) => pool.query(text, params)),
    async tx(fn) {
      const client = await pool.connect();
      const inner: Db = {
        ...wrap((text, params) => client.query(text, params)),
        tx: (f) => f(inner),
        close: async () => {},
      };
      try {
        await client.query('BEGIN');
        const out = await fn(inner);
        await client.query('COMMIT');
        return out;
      } catch (e) {
        await client.query('ROLLBACK');
        throw e;
      } finally {
        client.release();
      }
    },
    close: () => pool.end(),
  };
  return db;
}

export async function openDb(
  opts: { url?: string; file?: string } = { url: process.env.DATABASE_URL, file: process.env.DB_FILE },
): Promise<Db> {
  if (!opts.url) {
    const db = await openSqlite(opts.file ?? 'dnd55.db');
    await migrate(db);
    return db;
  }
  const db = await openPostgres(opts.url);
  try {
    await migrateExclusively(db);
  } catch (e) {
    await db.close().catch(() => {});
    throw e;
  }
  return db;
}

// Na Vercel várias instâncias sobem ao mesmo tempo; sem trava, duas rodam o
// CREATE TABLE juntas e uma falha. O advisory lock serializa as migrações.
async function migrateExclusively(db: Db) {
  await db.tx(async (t) => {
    await t.run('SELECT pg_advisory_xact_lock(55052024)');
    await migrate(t);
  });
}

export const newId = () => randomUUID();
export const now = () => new Date().toISOString();

// Db que conecta na primeira query. Permite exportar o app do Express de forma
// síncrona (como a Vercel espera). Se a conexão ou a migração falhar, a próxima
// requisição tenta de novo em vez de a instância ficar quebrada para sempre.
export function lazyDb(open: () => Promise<Db>): Db {
  let ready: Promise<Db> | undefined;
  const conn = () =>
    (ready ??= open().catch((e) => {
      ready = undefined;
      throw e;
    }));
  return {
    get: async (sql, ...p) => (await conn()).get(sql, ...p),
    all: async (sql, ...p) => (await conn()).all(sql, ...p),
    run: async (sql, ...p) => (await conn()).run(sql, ...p),
    tx: async (fn) => (await conn()).tx(fn),
    close: async () => (await ready)?.close(),
  };
}
