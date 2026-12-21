import { config } from "dotenv";
config({ path: ".env.local" });
config({ path: ".env" });
import { sql } from "drizzle-orm";
import { db } from "../packages/db/src/client";
import { RATING_SQL } from "../src/lib/rating";
function rows(res: unknown): Record<string, unknown>[] {
  if (Array.isArray(res)) return res as Record<string, unknown>[];
  const r = res as { rows?: Record<string, unknown>[] };
  return r?.rows ?? [];
}
async function stats() {
  const res = await db.execute(sql`
    SELECT COUNT(*)::int AS n,
           COALESCE(ROUND(AVG(activity_score)),0)::int AS avg,
           COALESCE(MAX(activity_score),0)::int AS max,
           COUNT(*) FILTER (WHERE activity_score > 100)::int AS over100,
           COUNT(*) FILTER (WHERE activity_score > 0)::int AS nonzero
    FROM servers
  `);
  return rows(res)[0] ?? {};
}
async function main() {
  console.log("BEFORE " + JSON.stringify(await stats()));
  await db.execute(sql.raw(RATING_SQL));
  console.log("AFTER  " + JSON.stringify(await stats()));
  const top = await db.execute(sql`
    SELECT s.name, g.name AS game, s.activity_score::int AS rating,
           s.current_players AS players, s.max_players AS slots, s.is_vip, s.players_suspect
    FROM servers s LEFT JOIN games g ON g.id = s.game_id
    ORDER BY s.activity_score DESC NULLS LAST, s.current_players DESC
    LIMIT 15
  `);
  console.log("TOP15");
  for (const r of rows(top)) {
    console.log("  " + r.rating + " | " + r.game + " | " + r.name + " | " + r.players + "/" + r.slots + " | vip=" + r.is_vip + " | suspect=" + r.players_suspect);
  }
  process.exit(0);
}
main().catch((e) => { console.error(e); process.exit(1); });
