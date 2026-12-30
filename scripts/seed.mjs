import crypto from "node:crypto";
import { neon } from "@neondatabase/serverless";

const url = process.env.DATABASE_URL?.trim();
const email = process.env.EVALUATOR_EMAIL?.trim().toLowerCase();
const password = process.env.EVALUATOR_PASSWORD?.trim();
const name = process.env.EVALUATOR_NAME?.trim() || "Evaluator";

if (!url) {
  console.error("ERROR: DATABASE_URL is not set.");
  process.exit(1);
}
if (!email || !password) {
  console.error("ERROR: Set EVALUATOR_EMAIL and EVALUATOR_PASSWORD before running seed.");
  process.exit(1);
}

const sql = neon(url);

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

const salt = crypto.randomBytes(16).toString("hex");
const hash = crypto.scryptSync(password, salt, 64).toString("hex");
const passwordHash = `${salt}:${hash}`;
const userId = "usr_eval_" + crypto.createHash("sha256").update(email).digest("hex").slice(0, 10);

await sql`
  INSERT INTO users (id, email, name, password_hash, role)
  VALUES (${userId}, ${email}, ${name}, ${passwordHash}, 'evaluator')
  ON CONFLICT (email)
  DO UPDATE SET name = EXCLUDED.name, password_hash = EXCLUDED.password_hash, role = 'evaluator'
`;

console.log(`Seeded evaluator account: ${email} (role: evaluator)`);
