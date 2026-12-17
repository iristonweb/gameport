import { config as loadEnv } from "dotenv";
loadEnv({ path: ".env.local" });
import { Client } from "pg";
import type { ClientConfig } from "pg";
const url = (process.env.DIRECT_URL ?? process.env.DATABASE_URL ?? "").replace(/[?&]sslmode=[^&]*/g, "").replace(/\?$/, "");
const c = new Client({ connectionString: url, ssl: { rejectUnauthorized: false }, connectionTimeoutMillis: 15000 } as ClientConfig);
async function main(): Promise<void> {
  await c.connect();
  const enums = await c.query("SELECT t.typname::text AS n FROM pg_type t JOIN pg_namespace n ON n.oid=t.typnamespace WHERE n.nspname='public' AND t.typtype='e' ORDER BY 1");
  console.log("ENUM_TYPES: " + (enums.rows.map((r: { n: string }) => r.n).join(",") || "none"));
  const tabs = await c.query("SELECT c.relname::text AS n FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relkind='r' ORDER BY 1");
  console.log("TABLE_COUNT: " + String(tabs.rowCount));
  for (const t of tabs.rows as { n: string }[]) {
    if (!/^[a-z_][a-z0-9_]*$/.test(t.n)) continue;
    const r = await c.query("SELECT count(*)::int AS n FROM " + t.n);
    const cols = await c.query("SELECT count(*)::int AS n FROM information_schema.columns WHERE table_schema='public' AND table_name=$1", [t.n]);
    console.log("TABLE " + t.n + " rows=" + String(r.rows[0]?.n) + " cols=" + String(cols.rows[0]?.n));
  }
  await c.end();
}
main().catch((e: unknown) => { console.error(e instanceof Error ? e.message : String(e)); process.exitCode = 1; });