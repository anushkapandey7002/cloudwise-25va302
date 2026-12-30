import { neon } from "@neondatabase/serverless";

/**
 * Returns a stateless Neon HTTP SQL client.
 * Using Neon's serverless HTTP driver avoids exhausting TCP connections
 * when many serverless function instances run concurrently (e.g., 800 users).
 */
export function getDatabaseUrl(): string | null {
  const url = process.env.DATABASE_URL?.trim();
  return url && url.length > 0 ? url : null;
}

export function getSql() {
  const url = getDatabaseUrl();
  if (!url) {
    throw new DatabaseNotConfiguredError(
      "DATABASE_URL is not configured. Add your Neon Postgres connection string to .env.local or Vercel Environment Variables."
    );
  }
  return neon(url);
}

export class DatabaseNotConfiguredError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DatabaseNotConfiguredError";
  }
}

/**
 * Idempotent table bootstrap so first deployment works even before manual SQL execution.
 */
let schemaReady = false;

export async function ensureSchema(): Promise<void> {
  if (schemaReady) return;
  const sql = getSql();
  await sql`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'evaluator')),
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS scenarios (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      workload_json JSONB NOT NULL,
      estimate_json JSONB NOT NULL,
      owner_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;
  await sql`CREATE INDEX IF NOT EXISTS idx_scenarios_created_at ON scenarios(created_at DESC)`;
  schemaReady = true;
}
