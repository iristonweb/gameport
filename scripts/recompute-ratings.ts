import { config } from "dotenv";
config({ path: ".env.local" });
config({ path: ".env" });
import { db } from "../packages/db/src/client";
import { sql } from "drizzle-orm";
async function main() {
  const before = await db.execute(sql`
    SELECT
      COUNT(*)::int AS n,
      COALESCE(AVG(activity_score), 0)::int AS avg,
      MAX(activity_score)::int AS max_score
    FROM servers
  `);
  await db.execute(sql`
    UPDATE servers
    SET activity_score = GREATEST(0, LEAST(100, (
      100 * (
        0.70 * (
          0.35 * LEAST(1, COALESCE(current_players, 0)::numeric / GREATEST(1, COALESCE(max_players, 0))::numeric)
          + 0.65 * LEAST(1, COALESCE(current_players, 0)::numeric / 500.0)
        )
        + 0.30 * LEAST(1, COALESCE(votes, 0)::numeric / 100.0)
      )
      + CASE WHEN is_vip THEN 8 ELSE 0 END
    ))::int)
  `);
  const after = await db.execute(sql`
    SELECT
      COUNT(*)::int AS n,
      COALESCE(AVG(activity_score), 0)::int AS avg,
      MAX(activity_score)::int AS max_score,
      COUNT(*) FILTER (WHERE activity_score > 0)::int AS nonzero
    FROM servers
  `);
  const top = await db.execute(sql`
    SELECT
      s.name,
      g.name AS game,
      s.activity_score AS rating,
      s.current_players AS players,
      s.max_players AS max_players,
      s.votes,
      s.is_vip
    FROM servers s
    LEFT JOIN games g ON g.id = s.game_id
    ORDER BY s.activity_score DESC, s.current_players DESC
    LIMIT 15
  `);
  console.log("BEFORE", JSON.stringify((before as any).rows ?? before));
  console.log("AFTER", JSON.stringify((after as any).rows ?? after));
  console.log("TOP15_BY_RATING");
  for (const r of ((top as any).rows ?? top)) {
    console.log(`  ${r.rating} | ${r.game} | ${r.name} | players=${r.players}/${r.max_players} | votes=${r.votes} | vip=${r.is_vip}`);
  }
  process.exit(0);
}
main();