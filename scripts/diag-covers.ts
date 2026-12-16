import { config } from "dotenv";
config({ path: ".env.local" }); config({ path: ".env" });
import { db } from "../packages/db/src/client";
import { sql } from "drizzle-orm";
async function main() {
  const cols = await db.execute(sql`SELECT column_name FROM information_schema.columns WHERE table_name='games' AND column_name IN ('steam_appid','steamAppId','appid','app_id')`);
  const colRows = (cols as any).rows ?? cols;
  const appidCol = colRows.length ? (colRows[0] as any).column_name : null;
  console.log("APPID_COLUMN=" + (appidCol ?? "NONE"));
  const g = await db.execute(sql`SELECT name, slug, cover_image FROM games ORDER BY name LIMIT 60`);
  const gr = (g as any).rows ?? g;
  console.log("GAMES_WITH_COVERS=" + gr.filter((r:any)=>r.cover_image).length + "/" + gr.length);
  for (const r of gr) console.log("  " + r.slug + " | " + r.name + " | cover=" + (r.cover_image ?? "NULL"));
  process.exit(0);
}
main();