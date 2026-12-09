import EmbeddedPostgres from 'embedded-postgres';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:net';
import path from 'node:path';

/**
 * A REAL Postgres for the tests.
 *
 * The quota is a database function with an advisory lock and a rolling window:
 * a mock would prove nothing about it. So the tests start a real Postgres 19,
 * run the migration against it, and point DATABASE_URL at it.
 */
export interface TestDatabase {
  url: string;
  stop: () => Promise<void>;
}

async function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const server = createServer();
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const address = server.address();
      if (typeof address === 'object' && address) {
        const { port } = address;
        server.close(() => resolve(port));
      } else {
        server.close(() => reject(new Error('no port')));
      }
    });
  });
}

export async function startTestDatabase(): Promise<TestDatabase> {
  const port = await freePort();
  const pg = new EmbeddedPostgres({
    databaseDir: path.join(process.cwd(), '.test-pgdata'),
    user: 'postgres',
    password: 'postgres',
    port,
    persistent: false,
  });
  await pg.initialise();
  await pg.start();
  await pg.createDatabase('ypaper_test');

  const client = pg.getPgClient('ypaper_test');
  await client.connect();
  const migration = readFileSync(
    path.join(process.cwd(), 'db', 'migrations', '0001_init.sql'),
    'utf8',
  );
  await client.query(migration);
  await client.end();

  const url = `postgres://postgres:postgres@127.0.0.1:${port}/ypaper_test`;
  process.env.DATABASE_URL = url;

  return {
    url,
    stop: async () => {
      await pg.stop();
    },
  };
}

/** A user row, because every table points at users(id). */
export async function insertUser(id: string): Promise<void> {
  const { query } = await import('@/lib/db');
  await query(
    `insert into users (id, name, email, email_verified)
     values ($1, $2, $3, now())
     on conflict (id) do nothing`,
    [id, `Student ${id}`, `${id}@example.test`],
  );
}

/** A mark run, because page_marks.run_id points at mark_runs(id). */
export async function insertMarkRun(
  id: string,
  paperId: string,
  userId: string,
  pageNo = 1,
): Promise<void> {
  const { query } = await import('@/lib/db');
  await query(
    `insert into mark_runs (id, paper_id, user_id, page_no, status, spec, total_awarded, total_max)
     values ($1, $2, $3, $4, 'done', $5::jsonb, 1, 2)
     on conflict (id) do nothing`,
    [
      id,
      paperId,
      userId,
      pageNo,
      JSON.stringify({
        page: { width: 595, height: 842 },
        items: [],
        total: { awarded: 1, max: 2 },
      }),
    ],
  );
}
