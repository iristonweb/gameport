import {  desc, eq , sql } from "drizzle-orm";
import { db } from "../../packages/db/src/client";
import { games, servers } from "../../packages/db/src/schema";
export type CatalogRow = {
  id: string; name: string; game: string; address: string; port: number;
  players: number; maxPlayers: number; map: string; mode: string; votes: number;
  online: boolean; vip: boolean; wipe: string; ping: number | null; rating: number;
  logo: string | null; banner: string | null;
};
const baseSel = {
  id: servers.id, name: servers.name, address: servers.address, port: servers.port,
  players: servers.currentPlayers, maxPlayers: servers.maxPlayers, map: servers.map,
  mode: servers.gameMode, votes: servers.votes, online: servers.status, vip: servers.isVip,
  wipe: servers.nextWipeDate, ping: servers.pingMs, gameName: games.name, rating: servers.activityScore,
};
function toRow(r: any): CatalogRow {
  return {
    id: r.id, name: r.name, game: (r.gameName ?? "Игра").toUpperCase(), address: r.address, port: r.port,
    players: r.players ?? 0, maxPlayers: r.maxPlayers ?? 0, map: r.map ?? "-", mode: r.mode ?? "-",
    votes: r.votes ?? 0, online: r.online === "online", vip: !!r.vip,
    wipe: r.wipe ? new Date(r.wipe).toLocaleDateString("ru-RU") : "-",
    ping: r.ping ?? null, rating: r.rating ?? 0, logo: r.logo ?? null, banner: r.banner ?? null,
  };
}
export async function loadCatalog(limit = 200): Promise<{ rows: CatalogRow[]; tier: number; error: string | null }> {
  const attempts: Array<{ tier: number; sel: Record<string, unknown> }> = [
    { tier: 1, sel: { ...baseSel, logo: servers.logo, banner: servers.banner } },
    { tier: 2, sel: { ...baseSel, logo: servers.logo } },
    { tier: 3, sel: { ...baseSel } },
  ];
  let lastError: string | null = null;
  for (const a of attempts) {
    try {
      const rows = await db
        .select(a.sel as any)
        .from(servers)
        .leftJoin(games, eq(servers.gameId, games.id))
        .orderBy(sql`COALESCE(activity_score, 0) DESC`, desc(servers.votes), desc(servers.currentPlayers))
        .limit(limit);
      return { rows: (rows as any[]).map(toRow), tier: a.tier, error: null };
    } catch (e: any) {
      lastError = String(e?.message ?? e);
      console.error("[catalog] tier " + a.tier + " failed: " + lastError);
    }
  }
  return { rows: [], tier: 0, error: lastError };
}
export type SafeServer = {
  id: string; name: string; address: string; port: number; gameName: string;
  map: string; mode: string; players: number; maxPlayers: number; votes: number;
  online: boolean; vip: boolean; pingMs: number | null; description: string;
  checked: string; logo: string | null; banner: string | null;
};
export async function loadServerSafe(id: string): Promise<{ server: SafeServer | null; tier: number; error: string | null }> {
  const base = {
    id: servers.id, name: servers.name, address: servers.address, port: servers.port,
    map: servers.map, mode: servers.gameMode, players: servers.currentPlayers, maxPlayers: servers.maxPlayers,
    votes: servers.votes, online: servers.status, vip: servers.isVip, ping: servers.pingMs,
    description: servers.description, updatedAt: servers.updatedAt, gameName: games.name,
  };
  const attempts: Array<{ tier: number; sel: Record<string, unknown> }> = [
    { tier: 1, sel: { ...base, logo: servers.logo, banner: servers.banner } },
    { tier: 2, sel: { ...base, logo: servers.logo } },
    { tier: 3, sel: { ...base } },
  ];
  let lastError: string | null = null;
  for (const a of attempts) {
    try {
      const rows = await db.select(a.sel as any).from(servers).leftJoin(games, eq(servers.gameId, games.id)).where(eq(servers.id, id)).limit(1);
      const r = (rows as any[])[0];
      if (!r) return { server: null, tier: a.tier, error: null };
      return {
        tier: a.tier, error: null,
        server: {
          id: r.id, name: r.name, address: r.address, port: r.port, gameName: r.gameName ?? "Игра",
          map: r.map ?? "-", mode: r.mode ?? "-", players: r.players ?? 0, maxPlayers: r.maxPlayers ?? 0,
          votes: r.votes ?? 0, online: r.online === "online", vip: !!r.vip, pingMs: r.ping ?? null,
          description: r.description ?? "Описание сервера пока не добавлено владельцем.",
          checked: r.updatedAt ? new Date(r.updatedAt).toLocaleString("ru-RU") : "ещё не проверялся",
          logo: r.logo ?? null, banner: r.banner ?? null,
        },
      };
    } catch (e: any) {
      lastError = String(e?.message ?? e);
      console.error("[server] tier " + a.tier + " failed: " + lastError);
    }
  }
  return { server: null, tier: 0, error: lastError };
}