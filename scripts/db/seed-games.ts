import { config as loadEnv } from "dotenv";
loadEnv({ path: ".env.local" });
loadEnv({ path: ".env" });
import { sql } from "drizzle-orm";
import { db } from "../../packages/db/src/client";
type GameDef = [string, string, number, string, boolean];
const G: GameDef[] = [
  ["rust","Rust",252490,"survival",true],
  ["dayz","DayZ",221100,"survival",true],
  ["cs2","Counter-Strike 2",730,"fps",true],
  ["7dtd","7 Days to Die",251570,"survival",true],
  ["ark","ARK",346110,"survival",true],
  ["project-zomboid","Project Zomboid",108600,"survival",true],
  ["gmod","Garrys Mod",4000,"survival",true],
  ["unturned","Unturned",304930,"survival",true],
  ["valheim","Valheim",892970,"survival",false],
  ["conan","Conan Exiles",440900,"survival",false],
  ["scum","SCUM",513710,"survival",false],
  ["vrising","V Rising",1604030,"survival",false],
  ["enshrouded","Enshrouded",1203620,"survival",false],
  ["palworld","Palworld",1623730,"survival",false],
  ["theforest","The Forest",242760,"survival",false],
  ["sons","Sons of the Forest",1326470,"survival",false],
  ["grounded","Grounded",962130,"survival",false],
  ["raft","Raft",648800,"survival",false],
  ["subnautica","Subnautica",264710,"survival",false],
  ["barotrauma","Barotrauma",602960,"survival",false],
  ["spaceengineers","Space Engineers",244850,"survival",false],
  ["kf2","Killing Floor 2",232090,"fps",false],
  ["insurgency","Insurgency",222880,"fps",false],
  ["rs2","Rising Storm 2",418460,"fps",false],
  ["ro2","Red Orchestra 2",35450,"fps",false],
  ["postscriptum","Post Scriptum",736220,"fps",false],
  ["blackmesa","Black Mesa",362890,"fps",false],
  ["zps","Zombie Panic",22200,"fps",false],
  ["nmrih","No More Room in Hell",224260,"fps",false],
  ["svencoop","Sven Co-op",225840,"fps",false],
  ["ns2","Natural Selection 2",4920,"fps",false],
  ["dst","Dont Starve Together",322330,"survival",false],
  ["starbound","Starbound",211820,"survival",false],
  ["ror2","Risk of Rain 2",632360,"fps",false],
  ["drg","Deep Rock Galactic",548430,"fps",false],
  ["mordhau","Mordhau",629760,"fps",false],
  ["chivalry2","Chivalry 2",1824220,"fps",false],
  ["hll","Hell Let Loose",686810,"fps",false],
  ["arma3","Arma 3",107410,"fps",false],
  ["tf2","Team Fortress 2",440,"fps",false],
  ["l4d2","Left 4 Dead 2",550,"fps",false],
  ["css","Counter-Strike Source",240,"fps",false],
  ["cs16","Counter-Strike 1.6",10,"fps",false],
  ["squad","Squad",393380,"fps",false],
  ["pubg","PUBG",578080,"fps",false],
  ["apex","Apex Legends",1172470,"fps",false],
  ["warframe","Warframe",230410,"fps",false],
  ["warthunder","War Thunder",236390,"fps",false],
  ["crossout","Crossout",386180,"fps",false],
  ["enlisted","Enlisted",1167630,"fps",false],
  ["terraria","Terraria",105600,"survival",false],
  ["factorio","Factorio",427520,"survival",false],
  ["satisfactory","Satisfactory",526870,"survival",false],
];
async function main(): Promise<void> {
  let ok = 0;
  let fail = 0;
  for (const [slug, name, appId, genre, feat] of G) {
    const cover = "https://cdn.cloudflare.steamstatic.com/steam/apps/" + String(appId) + "/header.jpg";
    try {
      await db.execute(sql`
        INSERT INTO games (slug, name, description, cover_image, genre, steam_app_id, tags, is_featured)
        VALUES (${slug}, ${name}, ${name}, ${cover}, ${genre}::game_genre, ${appId}, ${sql`'[]'::jsonb`}, ${feat})
        ON CONFLICT (slug) DO UPDATE SET
          cover_image = EXCLUDED.cover_image,
          steam_app_id = EXCLUDED.steam_app_id,
          is_featured = EXCLUDED.is_featured,
          updated_at = now()
      `);
      ok += 1;
    } catch (e) {
      fail += 1;
      console.error("SEED_ERR " + slug + " " + (e instanceof Error ? e.message : String(e)));
    }
  }
  const count = await db.execute(sql`SELECT count(*)::int AS n FROM games`);
  const rows = Array.isArray(count) ? count : (count as { rows?: unknown[] }).rows ?? [];
  const first = rows[0] as { n?: number } | undefined;
  console.log("seeded ok=" + String(ok) + " fail=" + String(fail) + " games_total=" + String(first?.n ?? -1));
}
main().catch((e: unknown) => { console.error(e instanceof Error ? e.message : String(e)); process.exitCode = 1; });