import { config as loadEnv } from "dotenv";
loadEnv({ path: ".env.local" });
import { Client } from "pg";
import type { ClientConfig } from "pg";
const url = (process.env.DIRECT_URL ?? process.env.DATABASE_URL ?? "").replace(/[?&]sslmode=[^&]*/g, "").replace(/\?$/, "");
if (!url) { console.error("no url"); process.exit(1); }
const LEAVES = ["shop_orders", "transactions", "vote_history", "social_bonus_grants"];
const c = new Client({ connectionString: url, ssl: { rejectUnauthorized: false }, connectionTimeoutMillis: 15000 } as ClientConfig);
async function main(): Promise<void> {
  await c.connect();
  for (const t of LEAVES) {
    const ex = await c.query("SELECT 1 FROM information_schema.tables WHERE table_schema='public' AND table_name=$1", [t]);
    if (ex.rowCount === 0) { console.log("skip " + t + " (absent)"); continue; }
    const r = await c.query("SELECT count(*)::int AS n FROM " + t);
    const n = Number(r.rows[0]?.n ?? 0);
    if (n > 0) { console.error("ABORT: " + t + " has " + String(n) + " rows. Не трогаем."); await c.end(); process.exit(2); }
  }
  await c.query('DROP TABLE IF EXISTS public.shop_orders, public.transactions, public.vote_history, public.social_bonus_grants CASCADE');
  const left = await c.query("SELECT count(*)::int AS n FROM information_schema.tables WHERE table_schema='public'");
  console.log("dropped leaves. tables left=" + String(left.rows[0]?.n));
  await c.end();
}
main().catch((e: unknown) => { console.error(e instanceof Error ? e.message : String(e)); process.exitCode = 1; });