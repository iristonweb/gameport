import { config as loadEnv } from "dotenv";
loadEnv({ path: ".env.local" });
loadEnv({ path: ".env" });
import fs from "node:fs";
import path from "node:path";
import { sql } from "drizzle-orm";
import { db } from "../../packages/db/src/client";
const HARD_TIMEOUT_MS = 90_000;
const SAMPLE_LIMIT = 200;
const watchdog = setTimeout(() => {
  console.error("FORENSICS WATCHDOG: forcing exit.");
  process.exit(3);
}, HARD_TIMEOUT_MS);
function log(message: string): void {
  process.stdout.write(message + "\n");
}
function extractRows(result: unknown): Record<string, unknown>[] {
  if (Array.isArray(result)) return result as Record<string, unknown>[];
  if (result && typeof result === "object" && "rows" in result) {
    const rows = (result as { rows?: unknown }).rows;
    if (Array.isArray(rows)) return rows as Record<string, unknown>[];
  }
  return [];
}
function num(value: unknown): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}
function str(value: unknown): string {
  if (typeof value === "string") return value;
  if (value == null) return "";
  return String(value);
}
const REPLACEMENT_CHAR = /\uFFFD/;
const CYRILLIC = /[\u0400-\u04FF]/;
function looksRepairable(value: string): boolean {
  if (REPLACEMENT_CHAR.test(value)) return false;
  try {
    const restored = Buffer.from(value, "latin1").toString("utf8");
    return CYRILLIC.test(restored) && !REPLACEMENT_CHAR.test(restored);
  } catch {
    return false;
  }
}
async function run(label: string, query: ReturnType<typeof sql>): Promise<Record<string, unknown>[]> {
  const started = Date.now();
  const rows = extractRows(await db.execute(query));
  log("  " + label + " rows=" + String(rows.length) + " in " + String(Date.now() - started) + "ms");
  return rows;
}
async function main(): Promise<void> {
  const startedAt = Date.now();
  log("SQL-side aggregation (no row-by-row paging)");
  const totals = await run("totals", sql`
    SELECT
      count(*)::int AS total,
      count(*) FILTER (WHERE strpos(coalesce(name,''), chr(65533)) > 0)::int AS with_replacement_char,
      count(*) FILTER (WHERE coalesce(name,'') ~ ('[' || chr(128) || '-' || chr(159) || ']'))::int AS with_c1_control,
      count(*) FILTER (WHERE strpos(coalesce(name,''), chr(208)) > 0 OR strpos(coalesce(name,''), chr(209)) > 0 OR strpos(coalesce(name,''), chr(194)) > 0 OR strpos(coalesce(name,''), chr(195)) > 0)::int AS with_latin_mojibake,
      count(*) FILTER (WHERE coalesce(name,'') ~ ('[' || chr(9472) || '-' || chr(9599) || ']'))::int AS with_box_mojibake,
      count(*) FILTER (WHERE coalesce(name,'') ~ ('[' || chr(1024) || '-' || chr(1279) || ']'))::int AS clean_cyrillic,
      count(*) FILTER (WHERE max_players > 0 AND current_players > max_players)::int AS players_over_max,
      count(*) FILTER (WHERE coalesce(max_players,0) <= 0)::int AS zero_max_players,
      count(*) FILTER (WHERE coalesce(game_mode,'') ~ '^[0-9]{8,10}$' OR coalesce(game_mode,'') ~ '^[0-9]{1,3}(\.[0-9]{1,3}){3}$')::int AS numeric_mode,
      count(*) FILTER (WHERE coalesce(map,'') = '')::int AS empty_map,
      count(*) FILTER (WHERE ping_ms IS NULL)::int AS ping_null,
      count(*) FILTER (WHERE coalesce(activity_score,0) <= 0)::int AS activity_zero,
      count(*) FILTER (WHERE coalesce(votes,0) <= 0)::int AS votes_zero,
      count(*) FILTER (WHERE is_vip)::int AS vip_count,
      count(*) FILTER (WHERE updated_at < now() - interval '24 hours')::int AS stale_over_24h,
      count(*) FILTER (WHERE coalesce(rcon_password,'') <> '')::int AS has_rcon,
      coalesce(min(octet_length(rcon_password)),0)::int AS rcon_len_min,
      coalesce(max(octet_length(rcon_password)),0)::int AS rcon_len_max
    FROM servers`);
  const statusRows = await run("status", sql`
    SELECT coalesce(status,'unknown') AS status, count(*)::int AS n
    FROM servers GROUP BY 1 ORDER BY n DESC`);
  const ipRows = await run("topIps", sql`
    SELECT address, count(*)::int AS servers, count(DISTINCT current_players)::int AS distinct_players
    FROM servers GROUP BY address ORDER BY servers DESC LIMIT 15`);
  const activityRows = await run("activity", sql`
    SELECT (floor(coalesce(activity_score,0) / 10) * 10)::int AS bucket, count(*)::int AS n
    FROM servers GROUP BY 1 ORDER BY 1`);
  const dupRows = await run("duplicates", sql`
    SELECT coalesce(name,'') AS name, address, count(*)::int AS n
    FROM servers GROUP BY 1,2 HAVING count(*) > 1 ORDER BY n DESC LIMIT 15`);
  const sampleRows = await run("corruptedSample", sql`
    SELECT id, name, address, port FROM servers
    WHERE strpos(coalesce(name,''), chr(65533)) > 0
       OR coalesce(name,'') ~ ('[' || chr(128) || '-' || chr(159) || ']')
       OR strpos(coalesce(name,''), chr(208)) > 0
       OR strpos(coalesce(name,''), chr(209)) > 0
       OR coalesce(name,'') ~ ('[' || chr(9472) || '-' || chr(9599) || ']')
    LIMIT ${SAMPLE_LIMIT}`);
  let sampleRepairable = 0;
  const samples: string[] = [];
  for (const row of sampleRows) {
    const name = str(row.name);
    const repairable = looksRepairable(name);
    if (repairable) sampleRepairable += 1;
    if (samples.length < 20) {
      samples.push(JSON.stringify({
        id: str(row.id),
        endpoint: str(row.address) + ":" + String(row.port),
        name,
        repairable,
      }));
    }
  }
  const t = totals[0] ?? {};
  const total = num(t.total);
  const corruptedSample = sampleRows.length;
  const repairableRatio = corruptedSample > 0 ? sampleRepairable / corruptedSample : 0;
  const farmSuspects = ipRows
    .filter((r) => num(r.servers) >= 20)
    .map((r) => ({
      address: str(r.address),
      servers: num(r.servers),
      distinctPlayerValues: num(r.distinct_players),
    }));
  const report = {
    generatedAt: new Date().toISOString(),
    method: "sql-aggregation",
    elapsedMs: Date.now() - startedAt,
    counters: {
      total,
      withReplacementChar: num(t.with_replacement_char),
      withC1Control: num(t.with_c1_control),
      withLatinMojibake: num(t.with_latin_mojibake),
      withBoxMojibake: num(t.with_box_mojibake),
      cleanCyrillic: num(t.clean_cyrillic),
      playersOverMax: num(t.players_over_max),
      zeroMaxPlayers: num(t.zero_max_players),
      numericMode: num(t.numeric_mode),
      emptyMap: num(t.empty_map),
      pingNull: num(t.ping_null),
      activityZero: num(t.activity_zero),
      votesZero: num(t.votes_zero),
      vipCount: num(t.vip_count),
      staleOver24h: num(t.stale_over_24h),
      hasRcon: num(t.has_rcon),
      rconLenMin: num(t.rcon_len_min),
      rconLenMax: num(t.rcon_len_max),
    },
    sample: { size: corruptedSample, repairable: sampleRepairable, repairableRatio },
    statusDistribution: Object.fromEntries(statusRows.map((r) => [str(r.status), num(r.n)])),
    activityBuckets: Object.fromEntries(activityRows.map((r) => [str(r.bucket), num(r.n)])),
    topIps: ipRows.map((r) => ({ address: str(r.address), servers: num(r.servers), distinctPlayers: num(r.distinct_players) })),
    farmSuspects,
    duplicates: dupRows.map((r) => ({ name: str(r.name), address: str(r.address), count: num(r.n) })),
    samples,
  };
  fs.mkdirSync(path.join(process.cwd(), "logs"), { recursive: true });
  fs.mkdirSync(path.join(process.cwd(), "docs"), { recursive: true });
  fs.writeFileSync(path.join(process.cwd(), "logs", "data-forensics.json"), JSON.stringify(report, null, 2) + "\n", "utf8");
  const lines: string[] = [];
  lines.push("# GAMEPORT Data Forensics (SQL aggregation, read-only)");
  lines.push("");
  lines.push("Generated: " + report.generatedAt);
  lines.push("Elapsed: " + String(report.elapsedMs) + "ms");
  lines.push("");
  lines.push("| Metric | Value |");
  lines.push("|---|---|");
  for (const [k, v] of Object.entries(report.counters)) lines.push("| " + k + " | " + String(v) + " |");
  lines.push("| corrupted sample size | " + String(report.sample.size) + " |");
  lines.push("| sample repairable | " + String(report.sample.repairable) + " |");
  lines.push("| sample repairable ratio | " + report.sample.repairableRatio.toFixed(3) + " |");
  lines.push("");
  lines.push("## Verdict");
  lines.push("");
  lines.push("- Table size is " + String(total) + " rows. The public catalog exposes only 500 via loadCatalog(500).");
  if (report.counters.withReplacementChar > 0) {
    lines.push("- " + String(report.counters.withReplacementChar) + " rows contain U+FFFD: bytes destroyed at ingest. Text repair cannot restore them; A2S re-import required.");
  }
  lines.push("- Sample repairable ratio " + report.sample.repairableRatio.toFixed(3) + " estimates the share recoverable by latin1 round-trip.");
  lines.push("- ping_ms NULL: " + String(report.counters.pingNull) + " / " + String(total));
  lines.push("- activity_score <= 0: " + String(report.counters.activityZero));
  lines.push("- players > maxPlayers: " + String(report.counters.playersOverMax));
  lines.push("- numeric/IP-like game_mode: " + String(report.counters.numericMode));
  lines.push("");
  lines.push("## Status distribution");
  lines.push("");
  for (const [k, v] of Object.entries(report.statusDistribution)) lines.push("- " + k + ": " + String(v));
  lines.push("");
  lines.push("## activity_score buckets");
  lines.push("");
  for (const [k, v] of Object.entries(report.activityBuckets)) lines.push("- " + k + ": " + String(v));
  lines.push("");
  lines.push("## Farm suspects (>=20 servers per IP)");
  lines.push("");
  for (const f of farmSuspects) lines.push("- " + f.address + ": servers=" + String(f.servers) + ", distinct player values=" + String(f.distinctPlayerValues));
  lines.push("");
  lines.push("## Top duplicate name@ip");
  lines.push("");
  for (const d of report.duplicates) lines.push("- " + d.name + " @ " + d.address + ": " + String(d.count));
  lines.push("");
  lines.push("## Samples");
  lines.push("");
  lines.push("```json");
  for (const s of samples) lines.push(s);
  lines.push("```");
  fs.writeFileSync(path.join(process.cwd(), "docs", "DATA-FORENSICS.md"), lines.join("\n") + "\n", "utf8");
  log("FORENSICS OK total=" + String(total) + " replacementChar=" + String(report.counters.withReplacementChar) + " sampleRepairableRatio=" + report.sample.repairableRatio.toFixed(3));
}
main()
  .catch((error: unknown) => {
    console.error("Forensics failed:", error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(() => { clearTimeout(watchdog); });