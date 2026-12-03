// Applies supabase/migrations to the linked project over HTTPS.
//
// Use `supabase db push --remote` wherever a direct Postgres connection works. This script is for
// machines that only have HTTPS (such as cloud sessions behind a proxy). It records each migration in
// supabase_migrations.schema_migrations exactly like the CLI, so the two stay interchangeable.
//
// Usage: bun packages/api/scripts/db-push.ts [--dry-run]
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { sql } from "./management";

const dir = join(import.meta.dir, "../../../supabase/migrations");
const dryRun = process.argv.includes("--dry-run");
const quote = (s: string) => `'${s.replaceAll("'", "''")}'`;

await sql(`
  create schema if not exists supabase_migrations;
  create table if not exists supabase_migrations.schema_migrations (version text primary key, statements text[], name text);
`);
const applied = new Set((await sql<{ version: string }>("select version from supabase_migrations.schema_migrations")).map((r) => r.version));

const files = readdirSync(dir).filter((f) => /^\d+_.+\.sql$/.test(f)).sort();
const pending = files.filter((f) => !applied.has(f.split("_")[0]!));
if (pending.length === 0) console.log("Remote database is up to date.");

for (const file of pending) {
  const [version, ...rest] = file.replace(/\.sql$/, "").split("_");
  const body = readFileSync(join(dir, file), "utf8");
  if (dryRun) {
    console.log(`Would apply ${file}`);
    continue;
  }
  // One transaction: the migration and its history row land together or not at all.
  await sql(`begin;\n${body}\n;insert into supabase_migrations.schema_migrations (version, name, statements) values (${quote(version!)}, ${quote(rest.join("_"))}, array[${quote(body)}]);\ncommit;`);
  console.log(`Applied ${file}`);
}
