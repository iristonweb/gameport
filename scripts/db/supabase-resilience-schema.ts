import { config as loadEnv } from "dotenv";
loadEnv({ path: ".env.local" });
import { Client } from "pg";
function normalizeUrl(value: string): string {
  const i = value.indexOf("?");
  if (i < 0) return value;
  const base = value.slice(0, i);
  const query = value.slice(i + 1);
  const parts = query
    .split("&")
    .filter((p) => p.length > 0 && !/^sslmode=/i.test(p));
  return parts.length > 0 ? base + "?" + parts.join("&") : base;
}
const statements: string[] = [
  `
    CREATE TABLE IF NOT EXISTS home_stats_cache (
      id INTEGER PRIMARY KEY DEFAULT 1,
      total_servers INTEGER NOT NULL DEFAULT 0,
      total_players INTEGER NOT NULL DEFAULT 0,
      active_servers INTEGER NOT NULL DEFAULT 0,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );
  `,
  `
    INSERT INTO home_stats_cache (id, total_servers, total_players, active_servers, updated_at)
    VALUES (1, 0, 0, 0, now())
    ON CONFLICT (id) DO NOTHING;
  `,
  `
    CREATE TABLE IF NOT EXISTS game_catalog_cache (
      game_id TEXT PRIMARY KEY,
      slug TEXT,
      name TEXT NOT NULL,
      cover_image TEXT,
      server_count INTEGER NOT NULL DEFAULT 0,
      total_players INTEGER NOT NULL DEFAULT 0,
      is_featured BOOLEAN NOT NULL DEFAULT false,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );
  `,
  `
    CREATE INDEX IF NOT EXISTS game_catalog_cache_rank_idx
    ON game_catalog_cache (total_players DESC, server_count DESC, is_featured DESC NULLS LAST, name ASC);
  `,
  `
    CREATE TABLE IF NOT EXISTS server_catalog_cache (
      server_id TEXT PRIMARY KEY,
      rank INTEGER NOT NULL,
      payload JSONB NOT NULL,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );
  `,
  `
    CREATE INDEX IF NOT EXISTS server_catalog_cache_rank_idx
    ON server_catalog_cache (rank ASC);
  `,
  `
    CREATE TABLE IF NOT EXISTS migration_checkpoints (
      job TEXT NOT NULL,
      table_name TEXT NOT NULL,
      last_key TEXT,
      rows_migrated INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'pending',
      error TEXT,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      PRIMARY KEY (job, table_name)
    );
  `,
  `
    CREATE TABLE IF NOT EXISTS migration_audit (
      id BIGSERIAL PRIMARY KEY,
      job TEXT NOT NULL,
      action TEXT NOT NULL,
      entity TEXT,
      old_id TEXT,
      new_id TEXT,
      detail JSONB,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );
  `,
  `
    CREATE TABLE IF NOT EXISTS worker_runs (
      id BIGSERIAL PRIMARY KEY,
      job TEXT NOT NULL,
      status TEXT NOT NULL,
      started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      finished_at TIMESTAMPTZ,
      rows JSONB,
      error TEXT
    );
  `,
];
async function main(): Promise<void> {
  const url = (process.env.DIRECT_URL ?? process.env.DATABASE_URL ?? "").trim();
  if (!url) {
    console.log("NO_SUPABASE_URL");
    process.exit(1);
  }
  const client = new Client({
    connectionString: normalizeUrl(url),
    ssl: { rejectUnauthorized: false },
    connectionTimeoutMillis: 15000,
  });
  await client.connect();
  for (const statement of statements) {
    await client.query(statement);
  }
  console.log("SCHEMA_OK");
  await client.end();
}
main().catch((e: unknown) => {
  const msg = e instanceof Error ? e.message : String(e);
  console.error("SCHEMA_FAIL=" + msg.replace(/(postgres(?:ql)?:\/\/[^:\s]+:)[^@\s]+(@)/gi, "$1***$2").slice(0, 220));
  process.exitCode = 1;
});