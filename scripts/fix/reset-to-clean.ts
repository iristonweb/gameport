import { config as loadEnv } from "dotenv";
loadEnv({ path: ".env.local" });
import { Client } from "pg";
import type { ClientConfig } from "pg";
const url = (process.env.DIRECT_URL ?? process.env.DATABASE_URL ?? "").replace(/[?&]sslmode=[^&]*/g, "").replace(/\?$/, "");
if (!url) { console.error("no url"); process.exit(1); }
const TARGETS = ["games", "servers", "server_claims", "server_status_snapshots"];
const c = new Client({ connectionString: url, ssl: { rejectUnauthorized: false }, connectionTimeoutMillis: 15000 } as ClientConfig);
async function main(): Promise<void> {
  await c.connect();
  // ЗАЩИТА: если в любой целевой таблице есть строки - выходим, ничего не трогаем.
  for (const t of TARGETS) {
    const ex = await c.query("SELECT 1 FROM information_schema.tables WHERE table_schema='public' AND table_name=$1", [t]);
    if (ex.rowCount === 0) continue;
    const r = await c.query("SELECT count(*)::int AS n FROM " + t);
    const n = Number(r.rows[0]?.n ?? 0);
    if (n > 0) {
      console.error("ABORT: таблица " + t + " содержит " + String(n) + " строк. Не сносим. Разбирайся вручную.");
      await c.end();
      process.exit(2);
    }
  }
  await c.query('DROP TABLE IF EXISTS public.server_status_snapshots, public.server_claims, public.servers, public.games CASCADE');
  await c.query('DROP TYPE IF EXISTS public.server_status, public.game_genre, public.order_status');
  const left = await c.query("SELECT count(*)::int AS n FROM information_schema.tables WHERE table_schema='public'");
  const en = await c.query("SELECT count(*)::int AS n FROM pg_type t JOIN pg_namespace n ON n.oid=t.typnamespace WHERE n.nspname='public' AND t.typtype='e'");
  console.log("clean: tables=" + String(left.rows[0]?.n) + " enums=" + String(en.rows[0]?.n));
  await c.end();
}
main().catch((e: unknown) => { console.error(e instanceof Error ? e.message : String(e)); process.exitCode = 1; });