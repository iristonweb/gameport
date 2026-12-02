/**
 * GAMEPORT Worker — polling серверов через gamedig (A2S) + запись снапшотов.
 * Отдельный процесс (деплой отдельно от веба). Требует DATABASE_URL.
 *
 * Запуск: tsx packages/worker/src/index.ts
 * Деплой: любой хост с Node 20+, cron каждые 60 сек или long-running процесс.
 */
import Gamedig from "gamedig";
import { drizzle } from "drizzle-orm/neon-http";
import { neon } from "@neondatabase/serverless";
import { eq } from "drizzle-orm";
import * as schema from "../../db/src/schema";

const POLL_MS = Number(process.env.WORKER_POLL_MS ?? 60_000);
const BATCH = Number(process.env.WORKER_BATCH ?? 25);
const GAMEDIG_TYPE: Record<string, string> = {
  dayz: "dayz",
  rust: "rust",
  cs2: "csgo",
  stalker2: "stalker2",
  "7dtd": "7dtd",
  ark: "arkse",
  "project-zomboid": "projectzomboid",
};

type ServerRow = typeof schema.servers.$inferSelect;

const sql = neon(process.env.DATABASE_URL!);
const db = drizzle(sql, { schema });

async function pollServer(server: ServerRow, gameSlug: string | null) {
  const type = (gameSlug && GAMEDIG_TYPE[gameSlug]) ?? "protocol-valve";
  const port = server.queryPort ?? server.port;
  try {
    const state = await Gamedig.query({
      type: type as never,
      host: server.address,
      port,
      maxAttempts: 2,
      socketTimeout: 4000,
      attemptTimeout: 8000,
    });
    const players = state.numplayers ?? state.players?.length ?? 0;
    const maxPlayers = state.maxplayers ?? server.maxPlayers ?? 0;
    await db.update(schema.servers).set({
      status: "online",
      currentPlayers: players,
      maxPlayers,
      map: state.map ?? server.map,
      updatedAt: new Date(),
    }).where(eq(schema.servers.id, server.id));
    await db.insert(schema.serverStatusSnapshots).values({
      serverId: server.id, players, status: "online",
    });
  } catch {
    await db.update(schema.servers).set({ status: "offline", updatedAt: new Date() })
      .where(eq(schema.servers.id, server.id));
    await db.insert(schema.serverStatusSnapshots).values({
      serverId: server.id, players: 0, status: "offline",
    });
  }
}

async function tick() {
  const rows = await db.select({ s: schema.servers, g: schema.games })
    .from(schema.servers)
    .leftJoin(schema.games, eq(schema.servers.gameId, schema.games.id))
    .limit(BATCH);
  let done = 0;
  for (const row of rows) {
    await pollServer(row.s, row.g?.slug ?? null);
    done++;
  }
  console.log(`[worker] polled ${done}/${rows.length} servers`);
}

async function main() {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is not set");
  if (!process.env.WORKER_SHARED_SECRET) {
    console.warn("[worker] WORKER_SHARED_SECRET не задан — запускаем в режиме polling");
  }
  console.log(`[worker] started, poll interval ${POLL_MS}ms, batch ${BATCH}`);
  // eslint-disable-next-line no-constant-condition
  while (true) {
    const started = Date.now();
    try { await tick(); } catch (e) { console.error("[worker] tick failed:", e); }
    const elapsed = Date.now() - started;
    await new Promise((r) => setTimeout(r, Math.max(0, POLL_MS - elapsed)));
  }
}

main().catch((e) => { console.error("[worker] fatal:", e); process.exit(1); });
