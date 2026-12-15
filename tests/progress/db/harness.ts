import { randomUUID } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import pg from "pg";

/**
 * Real-PostgreSQL harness. Each suite gets a fresh database with the Supabase
 * shim and every migration in supabase/migrations applied in order.
 *
 * Set PROGRESS_TEST_PG to an admin connection string to run, e.g.
 *   PROGRESS_TEST_PG="postgres://postgres@localhost:54329/postgres"
 * Without it the database suites are skipped.
 */
export const ADMIN_URL = process.env.PROGRESS_TEST_PG;

const root = join(import.meta.dirname, "..", "..", "..");

export interface TestDb {
  pool: pg.Pool;
  name: string;
  drop(): Promise<void>;
}

export async function createTestDb(): Promise<TestDb> {
  if (!ADMIN_URL) throw new Error("PROGRESS_TEST_PG not set");
  const name = `progress_t_${randomUUID().replaceAll("-", "").slice(0, 12)}`;
  const admin = new pg.Client({ connectionString: ADMIN_URL });
  await admin.connect();
  await admin.query(`create database ${name}`);
  await admin.end();

  const url = new URL(ADMIN_URL);
  url.pathname = `/${name}`;
  const pool = new pg.Pool({ connectionString: url.toString(), max: 20 });
  // Idle connections are terminated when the database is dropped; that is expected.
  pool.on("error", () => undefined);

  await pool.query(readFileSync(join(root, "tests/support/db/supabase-shim.sql"), "utf8"));
  const dir = join(root, "supabase/migrations");
  for (const file of readdirSync(dir).filter((f) => f.endsWith(".sql")).sort()) {
    await pool.query(readFileSync(join(dir, file), "utf8"));
  }

  return {
    pool,
    name,
    async drop() {
      await pool.end().catch(() => undefined);
      const c = new pg.Client({ connectionString: ADMIN_URL });
      await c.connect();
      await c.query(`drop database if exists ${name} with (force)`);
      await c.end();
    },
  };
}

export async function createUser(pool: pg.Pool, timeZone: string | null = "Asia/Ho_Chi_Minh"): Promise<string> {
  const id = randomUUID();
  await pool.query("insert into auth.users (id) values ($1)", [id]);
  if (timeZone !== null) await pool.query("insert into public.profiles (id, timezone) values ($1, $2) on conflict (id) do update set timezone = excluded.timezone", [id, timeZone]);
  return id;
}

type Role = "anon" | "authenticated" | "service_role";

/** Runs `fn` inside a transaction as a Supabase role (optionally as a signed-in user), then rolls back or commits. */
export async function as<T>(
  pool: pg.Pool,
  role: Role,
  userId: string | null,
  fn: (c: pg.PoolClient) => Promise<T>,
  { commit = true } = {},
): Promise<T> {
  const c = await pool.connect();
  try {
    await c.query("begin");
    await c.query(`set local role ${role}`);
    if (userId) await c.query("select set_config('request.jwt.claim.sub', $1, true)", [userId]);
    const result = await fn(c);
    await c.query(commit ? "commit" : "rollback");
    return result;
  } catch (error) {
    await c.query("rollback").catch(() => undefined);
    throw error;
  } finally {
    c.release();
  }
}

export interface EventArgs {
  type: string;
  key: string;
  skill?: string | null;
  sourceId?: string | null;
  isCorrect?: boolean | null;
  score?: number | null;
  duration?: number;
  tags?: string[];
  metadata?: Record<string, unknown>;
  xpHint?: number | null;
  occurredAt?: string;
}

export async function recordEvent(c: pg.ClientBase, userId: string, e: EventArgs) {
  const { rows } = await c.query<{ event_id: string; inserted: boolean; xp_awarded: number }>(
    `select * from public.record_learning_event(
       p_user_id => $1, p_event_type => $2, p_idempotency_key => $3, p_skill => $4, p_source_type => null,
       p_source_id => $5, p_is_correct => $6, p_score => $7, p_duration_seconds => $8, p_tags => $9,
       p_metadata => $10, p_xp_hint => $11, p_occurred_at => coalesce($12::timestamptz, now()))`,
    [userId, e.type, e.key, e.skill ?? null, e.sourceId ?? null, e.isCorrect ?? null, e.score ?? null,
     e.duration ?? 0, e.tags ?? [], JSON.stringify(e.metadata ?? {}), e.xpHint ?? null, e.occurredAt ?? null],
  );
  return rows[0]!;
}

export function asService(pool: pg.Pool) {
  return <T>(fn: (c: pg.PoolClient) => Promise<T>) => as(pool, "service_role", null, fn);
}
