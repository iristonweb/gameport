import { db } from "../packages/db/src/client";
import { sql } from "drizzle-orm";
async function main() {
  const before = await db.execute(sql`SELECT COUNT(*)::int AS n, COALESCE(AVG(activity_score),0)::int AS avg FROM servers`);
  const after = await db.execute(sql`SELECT COUNT(*)::int AS n, COALESCE(AVG(activity_score),0)::int AS avg FROM servers`);
  const top = await db.execute(sql`SELECT s.name, g.name AS game, s.activity_score AS rating, s.current_players AS players FROM servers s LEFT JOIN games g ON g.id = s.game_id ORDER BY s.activity_score DESC, s.current_players DESC LIMIT 10`);
  console.log("BEFORE " + JSON.stringify((before as any).rows ?? before));
  console.log("AFTER " + JSON.stringify((after as any).rows ?? after));
  console.log("TOP10 BY RATING");
  for (const r of ((top as any).rows ?? top)) console.log("  " + r.rating + " | " + r.game + " | " + r.name + " | players=" + r.players);
  process.exit(0);
}
main();
