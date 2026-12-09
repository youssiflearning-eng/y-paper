import { Pool, type PoolClient, type QueryResultRow } from 'pg';

/**
 * One pooled Postgres connection per server instance.
 *
 * DATABASE_URL must be the POOLED url. The unpooled url is for migrations only:
 * a pooled connection in transaction mode breaks some DDL.
 */
declare global {
  // eslint-disable-next-line no-var
  var __yPaperPool: Pool | undefined;
}

export function getPool(): Pool {
  if (!global.__yPaperPool) {
    const connectionString = process.env.DATABASE_URL || undefined;
    global.__yPaperPool = new Pool({
      connectionString,
      max: 5,
      idleTimeoutMillis: 10_000,
      connectionTimeoutMillis: 8_000,
    });
    global.__yPaperPool.on('error', (err) => {
      console.error('[db] idle client error:', err.message);
    });
  }
  return global.__yPaperPool;
}

export async function query<T extends QueryResultRow = Record<string, unknown>>(
  text: string,
  params: unknown[] = [],
): Promise<T[]> {
  const result = await getPool().query<T>(text, params as never[]);
  return result.rows;
}

export async function one<T extends QueryResultRow = Record<string, unknown>>(
  text: string,
  params: unknown[] = [],
): Promise<T | null> {
  const rows = await query<T>(text, params);
  return rows[0] ?? null;
}

export async function tx<T>(fn: (client: PoolClient) => Promise<T>): Promise<T> {
  const client = await getPool().connect();
  try {
    await client.query('BEGIN');
    const out = await fn(client);
    await client.query('COMMIT');
    return out;
  } catch (err) {
    await client.query('ROLLBACK').catch(() => undefined);
    throw err;
  } finally {
    client.release();
  }
}

/** True when the database is reachable. Used by the health route. */
export async function databaseReachable(): Promise<boolean> {
  if (!process.env.DATABASE_URL) return false;
  try {
    await getPool().query('select 1');
    return true;
  } catch {
    return false;
  }
}
