import { config } from "dotenv";
config({ path: ".env.local" });
config({ path: ".env" });
import { sql } from "drizzle-orm";
import { db } from "../packages/db/src/client";
import { games, servers, serverStatusSnapshots } from "../packages/db/src/schema";
import { normalizeText, normalizeNullable, normalizeTags } from "../src/lib/text/normalize";
import { safeMaxPlayers, safePlayerCount } from "../src/lib/data/server-quality";
type Genre = "survival" | "fps" | "mmo" | "sandbox" | "strategy" | "rpg";
type GameDef = [string, string, number, Genre, boolean];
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
  ["satisfactory","Satisfactory",526870,"survival",false]
];
function unpack(res: unknown): any[] {
  if (Array.isArray(res)) return res;
  const r = res as { rows?: any[] };
  return r?.rows ?? [];
}
function normalizeHost(addr: string): string | null {
  const raw = String(addr || "").trim();
  if (!raw) return null;
  // IPv6 в Steam-формате обычно [::1]:port
  if (raw.startsWith("[")) {
    const end = raw.indexOf("]");
    if (end > 1) return raw.slice(1, end).trim() || null;
    return raw.replace(/^\[|\]$/g, "").trim() || null;
  }
  const idx = raw.lastIndexOf(":");
  if (idx > 0) return raw.slice(0, idx).trim() || null;
  return raw;
}
async function main() {
  // 1) Апсерт игр и обложек
  for (const [slug, name, appId, genre, feat] of G) {
    const cover = "https://cdn.cloudflare.steamstatic.com/steam/apps/" + appId + "/header.jpg";
    try {
      await db
        .insert(games)
        .values({
          slug,
          name,
          genre,
          steamAppId: appId,
          isFeatured: feat,
          coverImage: cover,
          tags: [],
          description: name,
        })
        .onConflictDoUpdate({
          target: games.slug,
          set: {
            steamAppId: appId,
            isFeatured: feat,
            coverImage: cover,
          },
        });
    } catch (e: any) {
      console.log("GAME_UPSERT_ERR " + slug + " " + String(e?.message ?? e));
    }
  }
  const key = process.env.AUTH_STEAM_API_KEY;
  if (!key) {
    console.log("NO_KEY");
    process.exit(1);
  }
  const allGames = await db.select().from(games);
  const limit = Number(process.env.MASS_MAX_LIMIT ?? "2000");
  let total = 0;
  for (const g of allGames) {
    const appId = g.steamAppId;
    if (!appId) continue;
    const u = new URL("https://api.steampowered.com/IGameServersService/GetServerList/v1/");
    u.searchParams.set("key", key);
    u.searchParams.set("filter", "\\appid\\" + String(appId));
    u.searchParams.set("limit", String(limit));
    let list: any[] = [];
    try {
      const res = await fetch(u, { signal: AbortSignal.timeout(25000) });
      if (!res.ok) {
        console.log("STEAM_HTTP " + g.slug + " " + res.status);
        continue;
      }
      const j = await res.json();
      list = j?.response?.servers ?? [];
    } catch (e: any) {
      console.log("STEAM_ERR " + g.slug + " " + String(e?.message ?? e));
      continue;
    }
    // Жёсткий дедуп по финальному address:port
    const dedup = new Map<string, { host: string; port: number; s: any }>();
    for (const s of list) {
      if (!s || !s.addr || s.gameport == null) continue;
      const host = normalizeHost(String(s.addr));
      const port = Number(s.gameport);
      if (!host || !Number.isFinite(port) || port <= 0) continue;
      dedup.set(host + ":" + port, { host, port, s });
    }
    const vals = [...dedup.values()].map(({ host, port, s }) => ({
      gameId: g.id,
      name: normalizeText(s.name || "server", 120),
      address: host,
      port,
      currentPlayers: safePlayerCount(s.players, s.max_players),
      maxPlayers: safeMaxPlayers(s.max_players),
      map: normalizeNullable(s.map),
      gameMode: normalizeNullable(String(s.gametype || "").split(",")[0]),
      tags: normalizeTags(String(s.gametype || "").split(","), 6),
      status: "online" as const,
      updatedAt: new Date(),
    }));
    // Второй проход дедупа - страховка от странных источников
    const finalMap = new Map<string, (typeof vals)[number]>();
    for (const v of vals) finalMap.set(v.address + ":" + v.port, v);
    const finalVals = [...finalMap.values()];
    // НЕПЕРЕКРЫВАЮЩИЕСЯ чанки: раньше было i += 200, slice(i, i + 1000)
    for (let i = 0; i < finalVals.length; i += 200) {
      const chunk = finalVals.slice(i, i + 200);
      try {
        const returned = await db
          .insert(servers)
          .values(chunk)
          .onConflictDoUpdate({
            target: [servers.address, servers.port],
            set: {
              currentPlayers: sql`excluded.current_players`,
              maxPlayers: sql`excluded.max_players`,
              map: sql`excluded.map`,
              gameMode: sql`excluded.game_mode`,
              status: "online",
              updatedAt: new Date(),
            },
          })
          .returning({
            id: servers.id,
            address: servers.address,
            port: servers.port,
          });
        const rrows = unpack(returned);
        const playersByKey = new Map(chunk.map((v) => [v.address + ":" + v.port, v.currentPlayers]));
        const snaps = rrows
          .map((r: any) => ({
            serverId: String(r.id),
            players: Number(playersByKey.get(String(r.address) + ":" + String(r.port)) ?? 0),
            status: "online" as const,
          }))
          .filter((x) => x.serverId);
        for (let j = 0; j < snaps.length; j += 500) {
          await db.insert(serverStatusSnapshots).values(snaps.slice(j, j + 500));
        }
        total += chunk.length;
      } catch (e: any) {
        console.log("UPSERT_ERR " + g.slug + " chunk=" + i + " " + String(e?.message ?? e));
      }
    }
    console.log("GAME " + g.slug + " servers=" + finalVals.length);
  }
  console.log("TOTAL_SERVERS_UPSERTED=" + total);
  process.exit(0);
}
main();