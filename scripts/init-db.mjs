import { readFileSync } from "node:fs";
import { neon } from "@neondatabase/serverless";

const url = process.env.DATABASE_URL?.trim();
if (!url) {
  console.error("ERROR: DATABASE_URL is not set. Export it or run with node --env-file=.env.local scripts/init-db.mjs");
  process.exit(1);
}

const sql = neon(url);
const schema = readFileSync(new URL("../sql/schema.sql", import.meta.url), "utf8");
const statements = schema
  .split(";")
  .map((s) => s.trim())
  .filter((s) => s.length > 0 && !s.startsWith("--"));

for (const stmt of statements) {
  await sql.query(stmt);
}
console.log("Database schema initialized successfully.");
