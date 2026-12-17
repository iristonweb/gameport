import { config as loadEnv } from "dotenv";
loadEnv({ path: ".env.local" });
import { Client } from "pg";
function norm(v: string): string {
  const i = v.indexOf("?"); if (i < 0) return v;
  const b = v.slice(0, i); const q = v.slice(i + 1);
  const parts = q.split("&").filter(p => p && !/^sslmode=/i.test(p));
  return parts.length ? b + "?" + parts.join("&") : b;
}
const SLUGS = ["rust","cs2","csgo","dayz","7dtd","ark","arma3","project-zomboid","zomboid","squad","enlisted","natural-selection-2","post-scriptum"];
const NAME_PATTERNS = ["%rust%","%counter-strike%","%cs2%","%dayz%","%7 days%","%ark%","%arma%","%zomboid%","%squad%","%enlisted%","%natural selection%","%post scriptum%"];
async function main() {
  const url = (process.env.DIRECT_URL ?? process.env.DATABASE_URL ?? "").trim();
  if (!url) { console.log("NO_DB_URL"); process.exit(1); }
  const c = new Client({ connectionString: norm(url), ssl: { rejectUnauthorized: false }, connectionTimeoutMillis: 15000 });
  await c.connect();
  const cols = await c.query(`SELECT column_name FROM information_schema.columns WHERE table_schema='public' AND table_name='games'`);
  const names = new Set(cols.rows.map((r:{column_name:string})=>r.column_name));
  const featCol = names.has("is_featured") ? "is_featured" : (names.has("isfeature") ? "isfeature" : null);
  const slugCol = names.has("slug") ? "slug" : null;
  const nameCol = names.has("name") ? "name" : null;
  if (!featCol || !slugCol || !nameCol) { console.log("GAMES_SCHEMA_UNEXPECTED feat=" + String(featCol) + " slug=" + String(slugCol) + " name=" + String(nameCol)); await c.end(); process.exit(2); }
  const before = await c.query(`SELECT COUNT(*)::int AS n FROM games WHERE ${featCol} = true`);
  console.log("FEATURED_BEFORE=" + String(before.rows[0]?.n ?? 0));
  const res = await c.query(
    `UPDATE games SET ${featCol} = true
     WHERE ${slugCol} = ANY($1::text[]) OR ${nameCol} ILIKE ANY($2::text[])
     RETURNING ${slugCol} AS slug, ${nameCol} AS name`,
    [SLUGS, NAME_PATTERNS]
  );
  const slugs = res.rows.map((r:{slug:string;name:string}) => r.slug + "|" + r.name);
  console.log("FEATURED_UPDATED_ROWS=" + String(res.rowCount ?? 0));
  console.log("FEATURED_SLUGS=" + slugs.join(", "));
  const after = await c.query(`SELECT COUNT(*)::int AS n FROM games WHERE ${featCol} = true`);
  console.log("FEATURED_AFTER=" + String(after.rows[0]?.n ?? 0));
  await c.end();
}
main().catch((e: unknown) => { console.error("SEED_FEATURED_FAIL=" + (e instanceof Error ? e.message : String(e)).replace(/(postgres(?:ql)?:\/\/[^:\s]+:)[^@\s]+(@)/gi,"$1***$2")); process.exitCode = 1; });