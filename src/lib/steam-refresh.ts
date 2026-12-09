import { z } from "zod";
import { eq, inArray } from "drizzle-orm";
import { db } from "../../packages/db/src/client";
import { games, servers, serverStatusSnapshots } from "../../packages/db/src/schema";
const Listed = z.object({
  addr: z.string(), gameport: z.number(), name: z.string(), appid: z.number(),
  players: z.number(), max_players: z.number(), map: z.string().optional(), gametype: z.string().optional(),
});
const ListResp = z.object({ response: z.object({ servers: z.array(Listed).optional() }).optional() });
const CATALOG: Record<string, number> = {
  rust: 252490, dayz: 221100, cs2: 730, "7dtd": 251570, ark: 346110, "project-zomboid": 108600,
};
export async function refreshFromSteam(limitPerGame = 20): Promise<{ games: number; servers: number }> {
  const key = process.env.AUTH_STEAM_API_KEY;
  if (!key) throw new Error("AUTH_STEAM_API_KEY not set");
  const gameRows = await db.select().from(games);
  let totalServers = 0; let touchedGames = 0;
  const results = await Promise.all(gameRows.map(async (g) => {
    const appId = CATALOG[g.slug];
    if (!appId) return null;
    const u = new URL("https://api.steampowered.com/IGameServersService/GetServerList/v1/");
    u.searchParams.set("key", key);
    u.searchParams.set("filter", "\\appid\\" + appId);
    u.searchParams.set("limit", "5000");
    const res = await fetch(u, { signal: AbortSignal.timeout(20000), cache: "no-store" });
    if (!res.ok) return null;
    const list = ListResp.parse(await res.json()).response?.servers ?? [];
    const byAddr = new Map(list.map((s) => [s.addr + ":" + s.gameport, s]));
    const top = [...byAddr.values()].filter((s) => s.players > 0 && s.name.trim()).sort((a, b) => b.players - a.players).slice(0, limitPerGame);
    if (top.length === 0) return null;
    return { gameId: g.id, top };
  }));
  for (const r of results) {
    if (!r) continue;
    touchedGames++;
    const values = r.top.map((s) => {
      const host = s.addr.slice(0, s.addr.lastIndexOf(":"));
      const tags = (s.gametype ?? "").split(",").map((t) => t.trim()).filter((t) => t && t.length < 24).slice(0, 6);
      return {
        gameId: r.gameId, name: s.name.trim().slice(0, 120), address: host, port: s.gameport,
        map: s.map ?? null, gameMode: tags[0] ?? null, tags,
        currentPlayers: s.players, maxPlayers: s.max_players, status: "online" as const, updatedAt: new Date(),
      };
    });
    await db.insert(servers).values(values).onConflictDoUpdate({
      target: [servers.address, servers.port],
      set: {
        name: values[0] ? undefined : undefined,
        currentPlayers: undefined,
      },
    }).catch(() => {});
    // drizzle set needs real columns; do explicit update loop below instead
    const hosts = values.map((v) => v.address);
    const existing = await db.select({ id: servers.id, address: servers.address }).from(servers).where(inArray(servers.address, hosts));
    const byHost = new Map(existing.map((e) => [e.address, e.id]));
    const snaps = [];
    for (const v of values) {
      const id = byHost.get(v.address);
      if (!id) continue;
      await db.update(servers).set({
        name: v.name, currentPlayers: v.currentPlayers, maxPlayers: v.maxPlayers,
        map: v.map, gameMode: v.gameMode, tags: v.tags, status: "online", updatedAt: new Date(),
      }).where(eq(servers.id, id));
      snaps.push({ serverId: id, players: v.currentPlayers, status: "online" as const });
    }
    if (snaps.length) await db.insert(serverStatusSnapshots).values(snaps);
    totalServers += values.length;
  }
  return { games: touchedGames, servers: totalServers };
}