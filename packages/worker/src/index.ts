/**
 * GAMEPORT Worker - real A2S polling via gamedig v5 + snapshot history.
 * Separate process (VPS / local dev). NEVER runs on Vercel (UDP impossible there).
 * Run: pnpm worker   |   Env: DATABASE_URL or DIRECT_URL, WORKER_POLL_MS (default 300000)
 */
import { GameDig } from "gamedig";
import { eq, lt, sql } from "drizzle-orm";
import pLimit from "p-limit";
import { isIP } from "node:net";
import { resolve4 } from "node:dns/promises";
import ipaddr from "ipaddr.js";
import { db, pool } from "../../db/src/node-client";
import * as schema from "../../db/src/schema";
const POLL_MS = Number(process.env.WORKER_POLL_MS ?? 300_000);
const CONCURRENCY = Number(process.env.WORKER_CONCURRENCY ?? 10);
const RETENTION_DAYS = 30;
type GdType = Parameters<typeof GameDig.query>[0]["type"];
const GAMEDIG_TYPE: Record<string, GdType | null> = {
  dayz: "dayz", rust: "rust", cs2: "cs2", "7dtd": "7d2d",
  ark: "arkse", "project-zomboid": "projectzomboid", squad: "squad",
  stalker2: null, // no public A2S; status comes via push-heartbeat (API v1.1, Patch 2+)
};
async function resolvePublicIp(host: string): Promise<string> {
  const candidates = isIP(host) ? [host] : await resolve4(host);
  for (const ip of candidates) if (ipaddr.parse(ip).range() === "unicast") return ip;
  throw new Error(`SSRF_BLOCKED:${host}`);
}
type ServerRow = typeof schema.servers.$inferSelect;
async function pollServer(server: ServerRow, gameSlug: string | null) {
  const type = gameSlug ? GAMEDIG_TYPE[gameSlug] ?? null : null;
  if (!type) { console.log(`[worker] skip ${server.name}: unsupported protocol (${gameSlug})`); return; }
  let ip: string;
  try { ip = await resolvePublicIp(server.address); }
  catch { console.log(`[worker] skip ${server.name}: blocked/unresolvable address`); return; }
  const t0 = performance.now();
  try {
    const state = await GameDig.query({
      type, host: ip, port: server.queryPort ?? server.port,
      givenPortOnly: server.queryPort != null,
      maxRetries: 0, socketTimeout: 3000, attemptTimeout: 6000,
    });
    const players = Number(state.numplayers) || 0;
    const maxPlayers = Number(state.maxplayers) || server.maxPlayers || 0;
    const pingMs = Math.round(state.ping ?? performance.now() - t0);
    const queryPort = state.queryPort ?? server.queryPort ?? null;
    await db.update(schema.servers).set({
      status: "online", currentPlayers: players, maxPlayers,
      map: state.map ?? server.map, pingMs, queryPort,
      activityScore: players, updatedAt: new Date(),
    }).where(eq(schema.servers.id, server.id));
    await db.insert(schema.serverStatusSnapshots).values({
      serverId: server.id, players, status: "online", pingMs,
    });
  } catch {
    await db.update(schema.servers).set({ status: "offline", currentPlayers: 0, pingMs: null, updatedAt: new Date() })
      .where(eq(schema.servers.id, server.id));
    await db.insert(schema.serverStatusSnapshots).values({ serverId: server.id, players: 0, status: "offline", pingMs: null });
  }
}
async function tick() {
  const rows = await db.select({ s: schema.servers, g: schema.games })
    .from(schema.servers)
    .leftJoin(schema.games, eq(schema.servers.gameId, schema.games.id));
  const limit = pLimit(CONCURRENCY);
  let done = 0;
  await Promise.all(rows.map((row) => limit(async () => { await pollServer(row.s, row.g?.slug ?? null); done++; })));
  await db.delete(schema.serverStatusSnapshots)
    .where(lt(schema.serverStatusSnapshots.timestamp, new Date(Date.now() - RETENTION_DAYS * 86400_000)));
  console.log(`[worker] polled ${done}/${rows.length} servers`);
}
async function main() {
  console.log(`[worker] started, interval ${POLL_MS}ms, concurrency ${CONCURRENCY}`);
  for (;;) {
    const started = Date.now();
    try { await tick(); } catch (e) { console.error("[worker] tick failed:", e); }
    await new Promise((r) => setTimeout(r, Math.max(1000, POLL_MS - (Date.now() - started))));
  }
}
for (const sig of ["SIGTERM", "SIGINT"] as const) {
  process.on(sig, async () => { await pool.end(); process.exit(0); });
}
main().catch((e) => { console.error("[worker] fatal:", e); process.exit(1); });