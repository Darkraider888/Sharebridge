import 'server-only';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, rmSync, statSync, utimesSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { SCHEMA, TABLES } from './schema';

const LOCK_TABLES = TABLES.map((t) => `alter table ${t} enable row level security;`).join('\n');

type Row = Record<string, unknown>;

export interface Db {
  q<T = Row>(sql: string, params?: unknown[]): Promise<T[]>;
  one<T = Row>(sql: string, params?: unknown[]): Promise<T | null>;
  tx<T>(work: (db: Db) => Promise<T>): Promise<T>;
}

interface Runner { query(sql: string, params?: unknown[]): Promise<{ rows: unknown[] }> }

function wrap(runner: Runner, begin: Db['tx']): Db {
  const q = async <T,>(sql: string, params: unknown[] = []) => (await runner.query(sql, params)).rows as T[];
  return { q, one: async <T,>(sql: string, params: unknown[] = []) => (await q<T>(sql, params))[0] ?? null, tx: begin };
}

/**
 * Only one program may use the local database at a time; two would damage it.
 * The running program refreshes its lock file every few seconds, so a file left behind by a crash is recognised.
 */
function claimFolder(dir: string) {
  const lock = path.join(dir, '..', 'server.lock');
  if (existsSync(lock) && Date.now() - statSync(lock).mtimeMs < 20_000) {
    const pid = Number(readFileSync(lock, 'utf8'));
    if (pid && pid !== process.pid && isRunning(pid)) {
      throw new Error(`ShareBridge is already running (process ${pid}). Stop that one first, then start again.`);
    }
  }
  writeFileSync(lock, String(process.pid));
  setInterval(() => { try { utimesSync(lock, new Date(), new Date()); } catch { /* the folder was removed */ } }, 5000).unref();
  process.once('exit', () => rmSync(lock, { force: true }));
}

function isRunning(pid: number): boolean {
  try { process.kill(pid, 0); return true; } catch (e) { return (e as NodeJS.ErrnoException).code === 'EPERM'; }
}

async function openLocal(): Promise<Db> {
  const { PGlite } = await import('@electric-sql/pglite');
  const dir = path.resolve(/* turbopackIgnore: true */ process.cwd(), process.env.SHAREBRIDGE_DATA_DIR || 'data/db');
  mkdirSync(dir, { recursive: true });
  claimFolder(dir);
  const pg = await PGlite.create(dir);
  await pg.exec(SCHEMA);
  await pg.exec(LOCK_TABLES);
  const begin: Db['tx'] = (work) =>
    pg.transaction(async (t) => {
      const inner: Db = wrap(t as unknown as Runner, (w) => w(inner));
      return work(inner);
    }) as ReturnType<typeof work>;
  return wrap(pg as unknown as Runner, begin);
}

/**
 * Reads the connection address the way PostgreSQL tools do. The connection is always encrypted, except to this
 * same computer. The server's certificate is checked unless the address says sslmode=no-verify.
 */
export function readAddress(address: string) {
  const url = new URL(address);
  const mode = url.searchParams.get('sslmode');
  for (const key of ['sslmode', 'channel_binding', 'pgbouncer']) url.searchParams.delete(key);
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
  return { connectionString: url.toString(), ssl: local ? undefined : { rejectUnauthorized: mode !== 'no-verify' } };
}

async function openHosted(url: string): Promise<Db> {
  const { Pool } = (await import('pg')).default;
  const pool = new Pool({ ...readAddress(url), max: 5, idleTimeoutMillis: 20_000, connectionTimeoutMillis: 15_000 });
  // A database that went to sleep closes idle connections. That is normal and must not stop the server.
  pool.on('error', (e) => console.warn('Database connection closed:', e.message));

  const version = createHash('sha256').update(SCHEMA).digest('hex').slice(0, 16);
  const current = await pool.query(`select value from app_settings where key = 'schema'`).then((r) => r.rows[0]?.value, (e: { code?: string }) => {
    if (e.code === '42P01') return null; // the table does not exist yet: this is a new database
    throw e;
  });
  if (current !== version) {
    // Several servers can start at once, so only one of them updates the tables at a time.
    const setup = await pool.connect();
    try {
      await setup.query('begin');
      await setup.query('select pg_advisory_xact_lock(717171)');
      await setup.query(SCHEMA);
      await setup.query(LOCK_TABLES);
      await setup.query(`insert into app_settings (key, value) values ('schema', $1) on conflict (key) do update set value = $1`, [version]);
      await setup.query('commit');
    } catch (e) {
      await setup.query('rollback');
      throw e;
    } finally {
      setup.release();
    }
  }
  const begin: Db['tx'] = async (work) => {
    const client = await pool.connect();
    const inner: Db = wrap(client as unknown as Runner, (w) => w(inner));
    try {
      await client.query('begin');
      const result = await work(inner);
      await client.query('commit');
      return result;
    } catch (e) {
      await client.query('rollback');
      throw e;
    } finally {
      client.release();
    }
  };
  return wrap(pool as unknown as Runner, begin);
}

async function open(): Promise<Db> {
  const url = process.env.DATABASE_URL;
  const handle = url ? await openHosted(url) : await openLocal();
  // Sample people and posts are added once, unless SEED_DEMO=off. "no-admin" leaves the administrator to the setup link.
  if (process.env.SEED_DEMO !== 'off') {
    const { seedDemo, refreshDemo } = await import('./seed');
    await seedDemo(handle, process.env.SEED_DEMO !== 'no-admin');
    await refreshDemo(handle);
  }
  await (await import('./site')).announceSetup(handle);
  return handle;
}

// Kept on globalThis so that code reloading during development does not open the database twice.
const store = globalThis as unknown as { __sharebridge?: Promise<Db> };

export function db(): Promise<Db> {
  if (process.env.NEXT_PHASE === 'phase-production-build') return Promise.reject(new Error('The database is not used while building.'));
  if (!store.__sharebridge) {
    store.__sharebridge = open().catch((e) => {
      store.__sharebridge = undefined;
      throw e;
    });
  }
  return store.__sharebridge;
}
