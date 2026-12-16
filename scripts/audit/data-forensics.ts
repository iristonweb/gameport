import { config as loadEnv } from "dotenv";
loadEnv({ path: ".env.local" });
loadEnv({ path: ".env" });
import fs from "node:fs";
import path from "node:path";
import { sql } from "drizzle-orm";
import { db } from "../../packages/db/src/client";
import type { ClientConfig } from "pg";
const PROBE = process.argv.includes("--probe");
const USE_TCP = process.argv.includes("--tcp");
const BATCH = 25;
const MAX_ROWS = 20000;
const HARD_TIMEOUT_MS = PROBE ? 25_000 : 70_000;
const watchdog = setTimeout(() => {
  console.error("FORENSICS WATCHDOG: hard timeout reached, forcing exit.");
  process.exit(3);
}, HARD_TIMEOUT_MS);
function log(message: string): void {
  process.stdout.write(message + "\n");
}
function str(value: unknown): string {
  if (typeof value === "string") return value;
  if (value == null) return "";
  return String(value);
}
function num(value: unknown): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}
function bool(value: unknown): boolean {
  return value === true || value === "t" || value === "true" || value === 1;
}
function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => { setTimeout(resolve, ms); });
}
function extractRows(result: unknown): Record<string, unknown>[] {
  if (Array.isArray(result)) return result as Record<string, unknown>[];
  if (result && typeof result === "object" && "rows" in result) {
    const rows = (result as { rows?: unknown }).rows;
    if (Array.isArray(rows)) return rows as Record<string, unknown>[];
  }
  return [];
}
const COLUMNS =
  "id, name, address, port, status, current_players, max_players, map, game_mode, " +
  "ping_ms, activity_score, votes, is_vip, updated_at, " +
  "(rcon_password IS NOT NULL AND rcon_password <> '') AS has_rcon, " +
  "COALESCE(octet_length(rcon_password), 0) AS rcon_len";
async function fetchHttp(limit: number, offset: number): Promise<Record<string, unknown>[]> {
  const query = sql`
    SELECT id, name, address, port, status, current_players, max_players, map, game_mode,
           ping_ms, activity_score, votes, is_vip, updated_at,
           (rcon_password IS NOT NULL AND rcon_password <> '') AS has_rcon,
           COALESCE(octet_length(rcon_password), 0) AS rcon_len
    FROM servers ORDER BY id LIMIT ${limit} OFFSET ${offset}`;
  const result: unknown = await db.execute(query);
  return extractRows(result);
}
function hostOf(url: string | undefined): string {
  if (!url) return "absent";
  try {
    return new URL(url).host;
  } catch {
    return "unparsable";
  }
}
async function probe(): Promise<void> {
  log("PROBE env");
  log("  DIRECT_URL   host = " + hostOf(process.env.DIRECT_URL));
  log("  DATABASE_URL host = " + hostOf(process.env.DATABASE_URL));
  const httpStart = Date.now();
  try {
    const rows = extractRows(await db.execute(sql`SELECT 1 AS ok`));
    log("  HTTP  OK in " + String(Date.now() - httpStart) + "ms rows=" + String(rows.length));
  } catch (error) {
    log("  HTTP  FAIL in " + String(Date.now() - httpStart) + "ms: " + (error instanceof Error ? error.message : String(error)));
  }
  const url = process.env.DIRECT_URL ?? process.env.DATABASE_URL;
  if (!url) {
    log("  TCP   SKIP: no connection string");
    return;
  }
  const tcpStart = Date.now();
  try {
    const { Client } = await import("pg");
    const cfg: ClientConfig = { connectionString: url, connectionTimeoutMillis: 8000, query_timeout: 8000 };
    if (!/sslmode=/i.test(url)) cfg.ssl = { rejectUnauthorized: false };
    const client = new Client(cfg);
    await client.connect();
    await client.query("SELECT 1 AS ok");
    await client.end();
    log("  TCP   OK in " + String(Date.now() - tcpStart) + "ms");
  } catch (error) {
    log("  TCP   FAIL in " + String(Date.now() - tcpStart) + "ms: " + (error instanceof Error ? error.message : String(error)));
  }
}
async function fetchTcp(limit: number, offset: number): Promise<Record<string, unknown>[]> {
  const url = process.env.DIRECT_URL ?? process.env.DATABASE_URL;
  if (!url) throw new Error("no connection string for TCP mode");
  const { Client } = await import("pg");
  const cfg: ClientConfig = { connectionString: url, connectionTimeoutMillis: 8000, query_timeout: 15000, statement_timeout: 15000 };
  if (!/sslmode=/i.test(url)) cfg.ssl = { rejectUnauthorized: false };
  const client = new Client(cfg);
  try {
    await client.connect();
    const result = await client.query("SELECT " + COLUMNS + " FROM servers ORDER BY id LIMIT $1 OFFSET $2", [limit, offset]);
    return result.rows as Record<string, unknown>[];
  } finally {
    try { await client.end(); } catch { /* already closed */ }
  }
}
async function fetchBatch(limit: number, offset: number): Promise<Record<string, unknown>[]> {
  let lastError: unknown = null;
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    try {
      return USE_TCP ? await fetchTcp(limit, offset) : await fetchHttp(limit, offset);
    } catch (error) {
      lastError = error;
      log("  retry " + String(attempt) + " offset=" + String(offset) + " : " + (error instanceof Error ? error.message : String(error)));
      await sleep(attempt * 800);
    }
  }
  throw lastError instanceof Error ? lastError : new Error("batch failed");
}
const REPLACEMENT_CHAR = /\uFFFD/;
const C1_CONTROL = /[\u0080-\u009F]/;
const LATIN_MOJIBAKE = /[\u00C2\u00C3\u00D0\u00D1\u00E2\u20AC]/;
const BOX_MOJIBAKE = /[\u2500-\u257F]/;
const CYRILLIC = /[\u0400-\u04FF]/;
const NUMERIC_MODE = /^\d{8,10}$/;
const IPV4_MODE = /^\d{1,3}(?:\.\d{1,3}){3}$/;
function looksRepairable(value: string): boolean {
  if (REPLACEMENT_CHAR.test(value)) return false;
  try {
    const restored = Buffer.from(value, "latin1").toString("utf8");
    return CYRILLIC.test(restored) && !REPLACEMENT_CHAR.test(restored);
  } catch {
    return false;
  }
}
interface Counters {
  total: number;
  withReplacementChar: number;
  withC1Control: number;
  withLatinMojibake: number;
  withBoxMojibake: number;
  repairableByLatin1: number;
  irreversible: number;
  cleanCyrillic: number;
  cleanAscii: number;
  playersOverMax: number;
  zeroMaxPlayers: number;
  numericMode: number;
  emptyMap: number;
  pingNull: number;
  activityZero: number;
  votesZero: number;
  vipCount: number;
  staleOver24h: number;
  hasRcon: number;
}
function emptyCounters(): Counters {
  return {
    total: 0, withReplacementChar: 0, withC1Control: 0, withLatinMojibake: 0,
    withBoxMojibake: 0, repairableByLatin1: 0, irreversible: 0, cleanCyrillic: 0,
    cleanAscii: 0, playersOverMax: 0, zeroMaxPlayers: 0, numericMode: 0,
    emptyMap: 0, pingNull: 0, activityZero: 0, votesZero: 0, vipCount: 0,
    staleOver24h: 0, hasRcon: 0,
  };
}
async function main(): Promise<void> {
  if (PROBE) {
    await probe();
    return;
  }
  const startedAt = Date.now();
  const counters = emptyCounters();
  const statusMap = new Map<string, number>();
  const ipMap = new Map<string, number>();
  const ipPlayers = new Map<string, Set<number>>();
  const dupMap = new Map<string, number>();
  const activityBuckets = new Map<string, number>();
  const samples: string[] = [];
  const rconLengths: number[] = [];
  const now = Date.now();
  log("transport=" + (USE_TCP ? "pg-tcp" : "neon-http") + " batch=" + String(BATCH));
  let offset = 0;
  for (;;) {
    const rows = await fetchBatch(BATCH, offset);
    log("  fetched offset=" + String(offset) + " rows=" + String(rows.length));
    for (const row of rows) {
      counters.total += 1;
      const name = str(row.name);
      const mode = str(row.game_mode);
      const map = str(row.map);
      const address = str(row.address);
      const players = num(row.current_players);
      const maxPlayers = num(row.max_players);
      const activity = num(row.activity_score);
      const votes = num(row.votes);
      if (REPLACEMENT_CHAR.test(name)) counters.withReplacementChar += 1;
      if (C1_CONTROL.test(name)) counters.withC1Control += 1;
      if (LATIN_MOJIBAKE.test(name)) counters.withLatinMojibake += 1;
      if (BOX_MOJIBAKE.test(name)) counters.withBoxMojibake += 1;
      const corrupted =
        REPLACEMENT_CHAR.test(name) || C1_CONTROL.test(name) ||
        LATIN_MOJIBAKE.test(name) || BOX_MOJIBAKE.test(name);
      if (corrupted) {
        const repairable = looksRepairable(name);
        if (repairable) counters.repairableByLatin1 += 1;
        else counters.irreversible += 1;
        if (samples.length < 20) {
          samples.push(JSON.stringify({
            id: str(row.id),
            endpoint: address + ":" + String(row.port),
            name,
            repairable,
          }));
        }
      } else if (CYRILLIC.test(name)) {
        counters.cleanCyrillic += 1;
      } else {
        counters.cleanAscii += 1;
      }
      if (maxPlayers <= 0) counters.zeroMaxPlayers += 1;
      if (maxPlayers > 0 && players > maxPlayers) counters.playersOverMax += 1;
      if (NUMERIC_MODE.test(mode) || IPV4_MODE.test(mode)) counters.numericMode += 1;
      if (!map) counters.emptyMap += 1;
      if (row.ping_ms == null) counters.pingNull += 1;
      if (activity <= 0) counters.activityZero += 1;
      if (votes <= 0) counters.votesZero += 1;
      if (bool(row.is_vip)) counters.vipCount += 1;
      if (bool(row.has_rcon)) {
        counters.hasRcon += 1;
        rconLengths.push(num(row.rcon_len));
      }
      const bucket = String(Math.floor(activity / 10) * 10);
      activityBuckets.set(bucket, (activityBuckets.get(bucket) ?? 0) + 1);
      const status = str(row.status) || "unknown";
      statusMap.set(status, (statusMap.get(status) ?? 0) + 1);
      ipMap.set(address, (ipMap.get(address) ?? 0) + 1);
      const seen = ipPlayers.get(address) ?? new Set<number>();
      seen.add(players);
      ipPlayers.set(address, seen);
      const dupKey = name + "@" + address;
      dupMap.set(dupKey, (dupMap.get(dupKey) ?? 0) + 1);
      const updatedAt = row.updated_at instanceof Date ? row.updated_at.getTime() : Date.parse(str(row.updated_at));
      if (Number.isFinite(updatedAt) && updatedAt > 0 && now - updatedAt > 86_400_000) counters.staleOver24h += 1;
    }
    if (rows.length < BATCH) break;
    offset += BATCH;
    if (offset >= MAX_ROWS) break;
  }
  const topIps = [...ipMap.entries()].sort((a, b) => b[1] - a[1]).slice(0, 15);
  const topDupes = [...dupMap.entries()].filter((e) => e[1] > 1).sort((a, b) => b[1] - a[1]).slice(0, 15);
  const farmSuspects = topIps.filter((e) => e[1] >= 20).map((e) => ({
    address: e[0],
    servers: e[1],
    distinctPlayerValues: (ipPlayers.get(e[0]) ?? new Set<number>()).size,
  }));
  const rconMin = rconLengths.length > 0 ? Math.min(...rconLengths) : 0;
  const rconMax = rconLengths.length > 0 ? Math.max(...rconLengths) : 0;
  const elapsedMs = Date.now() - startedAt;
  const report = {
    generatedAt: new Date().toISOString(),
    transport: USE_TCP ? "pg-tcp" : "neon-http",
    batchSize: BATCH,
    elapsedMs,
    counters,
    rconLengthRange: { min: rconMin, max: rconMax },
    statusDistribution: Object.fromEntries(statusMap),
    activityScoreBuckets: Object.fromEntries([...activityBuckets.entries()].sort()),
    topIps: topIps.map((e) => ({ address: e[0], servers: e[1] })),
    farmSuspects,
    topDuplicateNamePerIp: topDupes.map((e) => ({ key: e[0], count: e[1] })),
    samples,
  };
  fs.mkdirSync(path.join(process.cwd(), "logs"), { recursive: true });
  fs.mkdirSync(path.join(process.cwd(), "docs"), { recursive: true });
  fs.writeFileSync(path.join(process.cwd(), "logs", "data-forensics.json"), JSON.stringify(report, null, 2) + "\n", "utf8");
  const lines: string[] = [];
  lines.push("# GAMEPORT Data Forensics (read-only)");
  lines.push("");
  lines.push("Generated: " + report.generatedAt);
  lines.push("Transport: " + report.transport + ", batch " + String(BATCH) + ", elapsed " + String(elapsedMs) + "ms");
  lines.push("");
  lines.push("| Metric | Value |");
  lines.push("|---|---|");
  for (const [key, value] of Object.entries(counters)) lines.push("| " + key + " | " + String(value) + " |");
  lines.push("| rcon_len min | " + String(rconMin) + " |");
  lines.push("| rcon_len max | " + String(rconMax) + " |");
  lines.push("");
  lines.push("## Verdict");
  lines.push("");
  if (counters.irreversible > 0) lines.push("- IRREVERSIBLE " + String(counters.irreversible) + " rows contain U+FFFD: bytes destroyed at ingest, A2S re-import required.");
  if (counters.repairableByLatin1 > 0) lines.push("- REPAIRABLE " + String(counters.repairableByLatin1) + " rows recoverable via latin1 round-trip.");
  lines.push("- ping_ms NULL: " + String(counters.pingNull) + " / " + String(counters.total));
  lines.push("- activity_score <= 0: " + String(counters.activityZero));
  lines.push("- votes <= 0: " + String(counters.votesZero));
  lines.push("- players > maxPlayers: " + String(counters.playersOverMax));
  lines.push("- numeric/IP-like game_mode: " + String(counters.numericMode));
  lines.push("");
  lines.push("## Status distribution");
  lines.push("");
  for (const [key, value] of Object.entries(report.statusDistribution)) lines.push("- " + key + ": " + String(value));
  lines.push("");
  lines.push("## activity_score buckets");
  lines.push("");
  for (const [key, value] of Object.entries(report.activityScoreBuckets)) lines.push("- " + key + ": " + String(value));
  lines.push("");
  lines.push("## Farm suspects (>=20 servers per IP)");
  lines.push("");
  for (const e of farmSuspects) lines.push("- " + e.address + ": servers=" + String(e.servers) + ", distinct player values=" + String(e.distinctPlayerValues));
  lines.push("");
  lines.push("## Top duplicate name@ip");
  lines.push("");
  for (const e of report.topDuplicateNamePerIp) lines.push("- " + e.key + ": " + String(e.count));
  lines.push("");
  lines.push("## Samples");
  lines.push("");
  lines.push("```json");
  for (const s of samples) lines.push(s);
  lines.push("```");
  fs.writeFileSync(path.join(process.cwd(), "docs", "DATA-FORENSICS.md"), lines.join("\n") + "\n", "utf8");
  log("FORENSICS OK total=" + String(counters.total) + " irreversible=" + String(counters.irreversible) + " repairable=" + String(counters.repairableByLatin1));
}
main()
  .catch((error: unknown) => {
    console.error("Forensics failed:", error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(() => {
    clearTimeout(watchdog);
  });