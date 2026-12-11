import { config } from "dotenv";
config({ path: ".env.local" }); config({ path: ".env" });
import { z } from "zod";
import { eq, sql } from "drizzle-orm";
import pLimit from "p-limit";
import { isIP } from "node:net";
import { resolve4 } from "node:dns/promises";
import ipaddr from "ipaddr.js";
import { GameDig } from "gamedig";
import { db } from "./client";
import { games, servers } from "./schema";
const KEY = process.env.AUTH_STEAM_API_KEY ?? "";
if (!KEY) { console.error("AUTH_STEAM_API_KEY not set"); process.exit(1); }
const PER_GAME = Number(process.env.IMPORT_PER_GAME ?? 150);
const ENRICH = Number(process.env.IMPORT_ENRICH ?? 30);
const CATALOG: Record<string, { appId: number; type: string | null; genre: "survival" | "fps" | "sandbox" | "strategy" }> = {
  rust: { appId: 252490, type: "rust", genre: "survival" },
  dayz: { appId: 221100, type: "dayz", genre: "survival" },
  cs2: { appId: 730, type: "cs2", genre: "fps" },
  "7dtd": { appId: 251570, type: "7d2d", genre: "survival" },
  ark: { appId: 346110, type: "arkse", genre: "survival" },
  "project-zomboid": { appId: 108600, type: "projectzomboid", genre: "survival" },
  squad: { appId: 393380, type: "squad", genre: "fps" },
  valheim: { appId: 892970, type: "valheim", genre: "survival" },
  unturned: { appId: 304930, type: "unturned", genre: "sandbox" },
  gmod: { appId: 4000, type: "garrysmod", genre: "sandbox" },
  conan: { appId: 440900, type: "conanexiles", genre: "survival" },
  "ark-sa": { appId: 2399830, type: null, genre: "survival" },
};
const Listed = z.object({ addr: z.string(), gameport: z.number(), name: z.string(), appid: z.number(), players: z.number(), max_players: z.number(), map: z.string().optional(), gametype: z.string().optional() });
const ListResp = z.object({ response: z.object({ servers: z.array(Listed).optional() }).optional() });
async function publicIp(host: string): Promise<string | null> {
  try { const c = isIP(host) ? [host] : await resolve4(host); for (const ip of c) if (ipaddr.parse(ip).range() === "unicast") return ip; return null; } catch { return null; }
}
async function main() {
  const limit = pLimit(10);
  let total = 0;
  for (const [slug, meta] of Object.entries(CATALOG)) {
    const cover = "https://cdn.cloudflare.steamstatic.com/steam/apps/" + meta.appId + "/header.jpg";
    const [g] = await db.insert(games).values({ slug, name: slug.toUpperCase(), genre: meta.genre, steamAppId: meta.appId, coverImage: cover, isFeatured: ["rust", "dayz", "cs2", "7dtd"].includes(slug) }).onConflictDoUpdate({ target: games.slug, set: { steamAppId: meta.appId, coverImage: cover } }).returning();
    const u = new URL("https://api.steampowered.com/IGameServersService/GetServerList/v1/");
    u.searchParams.set("key", KEY); u.searchParams.set("filter", "\\appid\\" + meta.appId); u.searchParams.set("limit", "20000");
    let list: z.infer<typeof Listed>[] = [];
    try { const res = await fetch(u, { signal: AbortSignal.timeout(30000), cache: "no-store" }); if (res.ok) list = ListResp.parse(await res.json()).response?.servers ?? []; } catch { console.log(slug, "list fetch failed"); continue; }
    const byAddr = new Map(list.map((s) => [s.addr + ":" + s.gameport, s]));
    const top = [...byAddr.values()].filter((s) => s.players > 0 && s.name.trim()).sort((a, b) => b.players - a.players).slice(0, PER_GAME);
    console.log(slug + ": listed=" + list.length + " import=" + top.length);
    const rows = await Promise.all(top.map((s, idx) => limit(async () => {
      const host = s.addr.slice(0, s.addr.lastIndexOf(":"));
      const ip = await publicIp(host); if (!ip) return null;
      const tags = (s.gametype ?? "").split(",").map((t) => t.trim()).filter((t) => t && t.length < 24).slice(0, 8);
      const mode = tags.find((t) => /vanilla|modded|pve|pvp|rp|solo|duo|trio|x\d/i.test(t)) ?? null;
      const base: { gameId: string; name: string; address: string; port: number; queryPort: number | null; map: string | null; gameMode: string | null; tags: string[]; currentPlayers: number; maxPlayers: number; status: "online" | "offline"; pingMs: number | null; votes: number; isVip: boolean } = {
        gameId: g.id, name: s.name.trim().slice(0, 120), address: host, port: s.gameport, queryPort: null, map: s.map ?? null, gameMode: mode, tags,
        currentPlayers: s.players, maxPlayers: s.max_players, status: "online", pingMs: null, votes: 0, isVip: false,
      };
      if (meta.type && idx < ENRICH) {
        try {
          const st = await GameDig.query({ type: meta.type as never, host: ip, port: s.gameport, maxRetries: 0, socketTimeout: 3000, attemptTimeout: 6000 });
          base.currentPlayers = Number(st.numplayers) || s.players; base.maxPlayers = Number(st.maxplayers) || s.max_players; base.map = st.map ?? base.map; base.pingMs = st.ping != null ? Math.round(st.ping) : null; base.queryPort = st.queryPort ?? null;
        } catch { base.status = "offline"; }
      }
      return base;
    })));
    const valid = rows.filter((r): r is NonNullable<typeof r> => r !== null);
    if (valid.length) {
      await db.insert(servers).values(valid).onConflictDoUpdate({ target: [servers.address, servers.port], set: { name: sql`excluded.name`, currentPlayers: sql`excluded.current_players`, maxPlayers: sql`excluded.max_players`, map: sql`excluded.map`, tags: sql`excluded.tags`, gameMode: sql`excluded.game_mode`, status: sql`excluded.status`, pingMs: sql`excluded.ping_ms`, queryPort: sql`excluded.query_port`, updatedAt: new Date() } });
      total += valid.length;
    }
  }
  console.log("import done: " + total + " servers");
  process.exit(0);
}
main().catch((e) => { console.error(e); process.exit(1); });