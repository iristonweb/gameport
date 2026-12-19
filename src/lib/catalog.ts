import { and, desc, eq, gt, ne, notInArray, sql, type SQL } from "drizzle-orm";
import { db } from "../../packages/db/src/client";
import { games, servers } from "../../packages/db/src/schema";
export type CatalogRow = {
  id: string; name: string; game: string; address: string; port: number;
  players: number; maxPlayers: number; map: string; mode: string; votes: number;
  online: boolean; vip: boolean; suspect?: boolean; wipe: string; ping: number | null; rating: number;
  logo: string | null; banner: string | null;
  fresh: boolean; lastSeen: string | null;
};
export type CatalogResult = { rows: CatalogRow[]; tier: number; error: string | null };
const FARM_MIN_SERVERS = 20;
const FARM_MAX_DISTINCT_PLAYERS = 2;
const FARM_CACHE_TTL_MS = 15 * 60 * 1000;
const CATALOG_TTL_MS = 60 * 1000;
let farmCache: { at: number; list: string[] } | null = null;
const catalogCache = new Map<number, { at: number; result: CatalogResult }>();
async function farmAddresses(): Promise<string[]> {
  if (farmCache && Date.now() - farmCache.at < FARM_CACHE_TTL_MS) return farmCache.list;
  try {
    const rows = await db
      .select({ address: servers.address })
      .from(servers)
      .groupBy(servers.address)
      .having(sql`count(*) >= ${FARM_MIN_SERVERS} AND count(DISTINCT ${servers.currentPlayers}) <= ${FARM_MAX_DISTINCT_PLAYERS}`);
    const list = rows.map((r) => r.address);
    farmCache = { at: Date.now(), list };
    return list;
  } catch (error) {
    console.error("[catalog] farm detection failed", error instanceof Error ? error.message : error);
    return farmCache?.list ?? [];
  }
}
const playersCapped = sql<number>`CASE
  WHEN COALESCE(${servers.maxPlayers}, 0) > 0 AND COALESCE(${servers.currentPlayers}, 0) > ${servers.maxPlayers}
  THEN ${servers.maxPlayers}
  ELSE COALESCE(${servers.currentPlayers}, 0)
END`;
const fillRatio = sql<number>`CASE
  WHEN COALESCE(${servers.maxPlayers}, 0) > 0
  THEN LEAST(1.0, ${playersCapped}::numeric / ${servers.maxPlayers})
  ELSE 0.0
END`;
const freshnessFactor = sql<number>`CASE
  WHEN ${servers.updatedAt} > now() - interval '15 minutes' THEN 1.0
  WHEN ${servers.updatedAt} > now() - interval '1 hour' THEN 0.6
  WHEN ${servers.updatedAt} > now() - interval '24 hours' THEN 0.25
  ELSE 0.0
END`;
const honestScore = sql<number>`ROUND(
  40.0 * ${fillRatio}
  + 25.0 * ${freshnessFactor}
  + 20.0 * LEAST(COALESCE(${servers.votes}, 0), 100)::numeric / 100.0
  + 15.0 * CASE
      WHEN ${servers.pingMs} IS NULL THEN 0.0
      ELSE GREATEST(0.0, 1.0 - LEAST(${servers.pingMs}, 300)::numeric / 300.0)
    END
)::int`;
const freshFlag = sql<number>`CASE WHEN ${servers.updatedAt} > now() - interval '15 minutes' THEN 1 ELSE 0 END`;
const baseSel = {
  id: servers.id, name: servers.name, address: servers.address, port: servers.port,
  players: playersCapped, maxPlayers: servers.maxPlayers, map: servers.map,
  mode: servers.gameMode, votes: servers.votes, online: servers.status, vip: servers.isVip,
  wipe: servers.nextWipeDate, ping: servers.pingMs, gameName: games.name,
  rating: honestScore, fresh: freshFlag, lastSeen: servers.updatedAt,
};
type RawRow = {
  id: string; name: string; address: string; port: number;
  players: number | null; maxPlayers: number | null; map: string | null;
  mode: string | null; votes: number | null; online: string | null;
  vip: boolean | null; wipe: Date | string | null; ping: number | null; suspect?: boolean | string | null;
  gameName: string | null; rating: number | null; fresh: number | null;
  lastSeen: Date | string | null; logo?: string | null; banner?: string | null;
};
function toIso(value: Date | string | null | undefined): string | null {
  if (value == null) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}
function toRow(r: RawRow): CatalogRow {
  return {
    id: r.id, name: r.name, game: (r.gameName ?? "Игра").toUpperCase(),
    address: r.address, port: r.port,
    players: r.players ?? 0, maxPlayers: r.maxPlayers ?? 0,
    map: r.map ?? "-", mode: r.mode ?? "-", votes: r.votes ?? 0,
    online: r.online === "online", vip: Boolean(r.vip), suspect: r.suspect === true || r.suspect === "true",
    wipe: r.wipe ? new Date(r.wipe).toLocaleDateString("ru-RU") : "-",
    ping: r.ping ?? null, rating: r.rating ?? 0,
    logo: r.logo ?? null, banner: r.banner ?? null,
    fresh: (r.fresh ?? 0) === 1, lastSeen: toIso(r.lastSeen),
  };
}
export async function loadCatalog(limit = 200): Promise<CatalogResult> {
  const cached = catalogCache.get(limit);
  if (cached && Date.now() - cached.at < CATALOG_TTL_MS) return cached.result;
  const farms = await farmAddresses();
  const filters: SQL[] = [gt(servers.maxPlayers, 0), ne(servers.status, "maintenance")];
  if (farms.length > 0) filters.push(notInArray(servers.address, farms));
  const where = and(...filters);
  const order = [desc(honestScore), desc(servers.votes), desc(servers.updatedAt)];
  const attempts: Array<{ tier: number; run: () => Promise<RawRow[]> }> = [
    { tier: 1, run: async () => (await db.select({ ...baseSel, logo: servers.logo, banner: servers.banner }).from(servers).leftJoin(games, eq(servers.gameId, games.id)).where(where).orderBy(...order).limit(limit)) as unknown as RawRow[] },
    { tier: 2, run: async () => (await db.select({ ...baseSel, logo: servers.logo }).from(servers).leftJoin(games, eq(servers.gameId, games.id)).where(where).orderBy(...order).limit(limit)) as unknown as RawRow[] },
    { tier: 3, run: async () => (await db.select({ ...baseSel }).from(servers).leftJoin(games, eq(servers.gameId, games.id)).where(where).orderBy(...order).limit(limit)) as unknown as RawRow[] },
  ];
  let lastError: string | null = null;
  for (const attempt of attempts) {
    try {
      const rows = await attempt.run();
      const result: CatalogResult = { rows: rows.map(toRow), tier: attempt.tier, error: null };
      catalogCache.set(limit, { at: Date.now(), result });
      return result;
    } catch (error) {
      lastError = error instanceof Error ? error.message : String(error);
      console.error("[catalog] tier " + String(attempt.tier) + " failed: " + lastError);
    }
  }
  if (cached) {
    console.warn("[catalog] serving stale cache after DB failure");
    return { ...cached.result, error: "stale_cache: " + String(lastError) };
  }
  return { rows: [], tier: 0, error: lastError };
}
export type SafeServer = {
  id: string; name: string; address: string; port: number; gameName: string;
  map: string; mode: string; players: number; maxPlayers: number; votes: number;
  online: boolean; vip: boolean; suspect?: boolean; pingMs: number | null; description: string;
  checked: string; logo: string | null; banner: string | null;
};
type RawSafe = {
  id: string; name: string; address: string; port: number;
  map: string | null; mode: string | null;
  players: number | null; maxPlayers: number | null; votes: number | null;
  online: string | null; vip: boolean | null; ping: number | null; suspect?: boolean | string | null;
  description: string | null; updatedAt: Date | string | null;
  gameName: string | null; logo?: string | null; banner?: string | null;
};
const safeBase = {
  id: servers.id, name: servers.name, address: servers.address, port: servers.port,
  map: servers.map, mode: servers.gameMode,
  players: playersCapped, maxPlayers: servers.maxPlayers,
  votes: servers.votes, online: servers.status, vip: servers.isVip, ping: servers.pingMs,
  description: servers.description, updatedAt: servers.updatedAt, gameName: games.name,
};
function toSafe(r: RawSafe): SafeServer {
  return {
    id: r.id, name: r.name, address: r.address, port: r.port,
    gameName: r.gameName ?? "Игра", map: r.map ?? "-", mode: r.mode ?? "-",
    players: r.players ?? 0, maxPlayers: r.maxPlayers ?? 0,
    votes: r.votes ?? 0, online: r.online === "online", vip: Boolean(r.vip), suspect: r.suspect === true || r.suspect === "true",
    pingMs: r.ping ?? null,
    description: r.description ?? "Описание сервера пока не добавлено владельцем.",
    checked: r.updatedAt ? new Date(r.updatedAt).toLocaleString("ru-RU") : "ещё не проверялся",
    logo: r.logo ?? null, banner: r.banner ?? null,
  };
}
export async function loadServerSafe(id: string): Promise<{ server: SafeServer | null; tier: number; error: string | null }> {
  const attempts: Array<{ tier: number; run: () => Promise<RawSafe[]> }> = [
    { tier: 1, run: async () => (await db.select({ ...safeBase, logo: servers.logo, banner: servers.banner }).from(servers).leftJoin(games, eq(servers.gameId, games.id)).where(eq(servers.id, id)).limit(1)) as unknown as RawSafe[] },
    { tier: 2, run: async () => (await db.select({ ...safeBase, logo: servers.logo }).from(servers).leftJoin(games, eq(servers.gameId, games.id)).where(eq(servers.id, id)).limit(1)) as unknown as RawSafe[] },
    { tier: 3, run: async () => (await db.select({ ...safeBase }).from(servers).leftJoin(games, eq(servers.gameId, games.id)).where(eq(servers.id, id)).limit(1)) as unknown as RawSafe[] },
  ];
  let lastError: string | null = null;
  for (const attempt of attempts) {
    try {
      const rows = await attempt.run();
      const first = rows[0];
      if (!first) return { server: null, tier: attempt.tier, error: null };
      return { server: toSafe(first), tier: attempt.tier, error: null };
    } catch (error) {
      lastError = error instanceof Error ? error.message : String(error);
      console.error("[server] tier " + String(attempt.tier) + " failed: " + lastError);
    }
  }
  return { server: null, tier: 0, error: lastError };
}