import { config } from "dotenv";
config({ path: ".env.local" });
config({ path: ".env" });
import { sql } from "drizzle-orm";
import { db } from "../../packages/db/src/client";
import { RATING_SQL, SUSPECT_SQL } from "../../src/lib/rating";

function rows(res: unknown): Record<string, unknown>[] {
  if (Array.isArray(res)) return res as Record<string, unknown>[];
  return (res as { rows?: Record<string, unknown>[] })?.rows ?? [];
}

async function stats() {
  const r = await db.execute(sql`
    SELECT COUNT(*)::int AS servers,
      COUNT(*) FILTER (WHERE players_suspect)::int AS suspect,
      COUNT(*) FILTER (WHERE COALESCE(max_players,0) > 0 AND current_players > max_players)::int AS overflow,
      COALESCE(MAX(activity_score),0)::int AS max_rating,
      COALESCE(ROUND(AVG(activity_score)),0)::int AS avg_rating
    FROM servers`);
  return rows(r)[0] ?? {};
}

async function main() {
  console.log("BEFORE " + JSON.stringify(await stats()));
  await db.execute(sql.raw(SUSPECT_SQL));
  await db.execute(sql`UPDATE servers SET players_suspect = false WHERE status <> $$online$$`);
  await db.execute(sql.raw(RATING_SQL));
  console.log("AFTER  " + JSON.stringify(await stats()));
  const v = await db.execute(sql`SELECT COUNT(*)::int AS votes7d FROM server_votes WHERE voted_at > now() - interval $$7 days$$`);
  console.log("VOTES  " + JSON.stringify(rows(v)[0] ?? {}));
  const top = await db.execute(sql`
    SELECT s.name, g.name AS game, s.activity_score::int AS rating,
      s.current_players AS players, s.max_players AS slots, s.players_suspect AS suspect
    FROM servers s LEFT JOIN games g ON g.id = s.game_id
    WHERE NOT COALESCE(s.players_suspect,false)
    ORDER BY s.activity_score DESC NULLS LAST, s.current_players DESC LIMIT 12`);
  console.log("TOP12_CLEAN");
  for (const x of rows(top)) console.log("  " + x.rating + " | " + x.game + " | " + x.name + " | " + x.players + "/" + x.slots);
  process.exit(0);
}

main().catch((e) => { console.error(e); process.exit(1); });
