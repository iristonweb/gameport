import { config } from "dotenv";
config({ path: ".env.local" }); config({ path: ".env" });
import { db } from "../packages/db/src/client";
import { sql } from "drizzle-orm";
async function main() {
  const cols = await db.execute(sql`SELECT column_name FROM information_schema.columns WHERE table_name='games' AND column_name IN ('steam_appid','steamAppId','appid','app_id')`);
  const colRows = (cols as any).rows ?? cols;
  if (!colRows.length) { console.log("MANUAL MAPPING NEEDED: no appid column in games; covers left as gradient fallback"); process.exit(0); }
  const col = (colRows[0] as any).column_name;
  // bgStyle кладёт градиент ПОД url, поэтому appid без файла = невидимый 404 + градиент = безопасно
  const res = await db.execute(sql.raw(`UPDATE games SET cover_image = '/covers/'::text || ${col}::text || '/header.jpg' WHERE cover_image IS NULL AND ${col} IS NOT NULL`));
  console.log("COVERS_FILLED (appid col=" + col + ")");
  const after = await db.execute(sql`SELECT COUNT(*)::int AS n FROM games WHERE cover_image IS NOT NULL`);
  console.log("GAMES_WITH_COVERS_NOW=" + (((after as any).rows ?? after)[0] as any).n);
  process.exit(0);
}
main();