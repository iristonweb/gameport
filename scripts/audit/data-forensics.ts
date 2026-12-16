import { config as loadEnv } from "dotenv";
loadEnv({ path: ".env.local" });
loadEnv({ path: ".env" });
import fs from "node:fs";
import path from "node:path";
import { sql, type SQL } from "drizzle-orm";
import { db } from "../../packages/db/src/client";
const HARD_TIMEOUT_MS = 120_000;
const SAMPLE_LIMIT = 200;
const watchdog = setTimeout(() => {
  console.error("FORENSICS WATCHDOG: forcing exit.");
  process.exit(3);
}, HARD_TIMEOUT_MS);
function log(message: string): void {
  process.stdout.write(message + "\n");
}
function describeError(error: unknown): string {
  const parts: string[] = [];
  let current: unknown = error;
  let depth = 0;
  while (current != null && depth < 6) {
    if (current instanceof Error) {
      parts.push(current.name + ": " + current.message);
      const extra = current as unknown as Record<string, unknown>;
      for (const key of ["code", "detail", "hint", "severity", "routine", "http2ErrorCode"]) {
        const value = extra[key];
        if (typeof value === "string" || typeof value === "number") {
          parts.push("  " + key + "=" + String(value));
        }
      }
      current = (current as { cause?: unknown }).cause;
    } else {
      parts.push(String(current));
      break;
    }
    depth += 1;
  }
  return parts.join("\n");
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
const failures: Array<{ section: string; error: string }> = [];
async function runSafe(label: string, query: SQL): Promise<Record<string, unknown>[]> {
  const started = Date.now();
  try {
    const rows = extractRows(await db.execute(query));
    log("  OK   " + label + " rows=" + String(rows.length) + " in " + String(Date.now() - started) + "ms");
    return rows;
  } catch (error) {
    const described = describeError(error);
    failures.push({ section: label, error: described });
    log("  FAIL " + label + " in " + String(Date.now() - started) + "ms");
    log(described);
    return [];
  }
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
async function main(): Promise<void> {
  const startedAt = Date.now();
  log("SQL aggregation, fail-soft per section");
  const totals = await runSafe("totals", sql`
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
  const statusRows = await runSafe("status", sql`
    SELECT coalesce(status::text,'unknown') AS status, count(*)::int AS n
    FROM servers GROUP BY 1 ORDER BY n DESC`);
  const ipRows = await runSafe("topIps", sql`
    SELECT address::text AS address, count(*)::int AS servers, count(DISTINCT current_players)::int AS distinct_players
    FROM servers GROUP BY 1 ORDER BY servers DESC LIMIT 15`);
  const activityRows = await runSafe("activity", sql`
    SELECT (floor(coalesce(activity_score,0) / 10) * 10)::int AS bucket, count(*)::int AS n
    FROM servers GROUP BY 1 ORDER BY 1`);
  const dupRows = await runSafe("duplicates", sql`
    SELECT coalesce(name,'') AS name, address::text AS address, count(*)::int AS n
    FROM servers GROUP BY 1,2 HAVING count(*) > 1 ORDER BY n DESC LIMIT 15`);
  const sampleRows = await runSafe("corruptedSample", sql`
    SELECT id::text AS id, name, address::text AS address, port FROM servers
    WHERE strpos(coalesce(name,''), chr(65533)) > 0
       OR coalesce(name,'') ~ ('[' || chr(128) || '-' || chr(159) || ']')
       OR strpos(coalesce(name,''), chr(208)) > 0
       OR strpos(coalesce(name,''), chr(209)) > 0
       OR coalesce(name,'') ~ ('[' || chr(9472) || '-' || chr(9599) || ']')
    LIMIT ${SAMPLE_LIMIT}`);
  const columnRows = await runSafe("columns", sql`
    SELECT table_name, column_name, data_type, udt_name, is_nullable
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name IN ('servers','giveaway_entries','promo_codes','payments','server_votes')
    ORDER BY table_name, ordinal_position`);
  const indexRows = await runSafe("indexes", sql`
    SELECT tablename, indexname, indexdef
    FROM pg_indexes
    WHERE schemaname = 'public'
      AND tablename IN ('servers','giveaway_entries','promo_codes','payments','server_votes')
    ORDER BY tablename, indexname`);
  const enumRows = await runSafe("enums", sql`
    SELECT t.typname::text AS typname, e.enumlabel::text AS enumlabel, e.enumsortorder
    FROM pg_type t JOIN pg_enum e ON e.enumtypid = t.oid
    ORDER BY t.typname, e.enumsortorder`);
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
  const sampleSize = sampleRows.length;
  const ratio = sampleSize > 0 ? sampleRepairable / sampleSize : 0;
  const farmSuspects = ipRows.filter((r) => num(r.servers) >= 20).map((r) => ({
    address: str(r.address),
    servers: num(r.servers),
    distinctPlayerValues: num(r.distinct_players),
  }));
  const counters = {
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
  };
  const report = {
    generatedAt: new Date().toISOString(),
    elapsedMs: Date.now() - startedAt,
    counters,
    sample: { size: sampleSize, repairable: sampleRepairable, repairableRatio: ratio },
    statusDistribution: Object.fromEntries(statusRows.map((r) => [str(r.status), num(r.n)])),
    activityBuckets: Object.fromEntries(activityRows.map((r) => [str(r.bucket), num(r.n)])),
    topIps: ipRows.map((r) => ({ address: str(r.address), servers: num(r.servers), distinctPlayers: num(r.distinct_players) })),
    farmSuspects,
    duplicates: dupRows.map((r) => ({ name: str(r.name), address: str(r.address), count: num(r.n) })),
    samples,
    failures,
  };
  fs.mkdirSync(path.join(process.cwd(), "logs"), { recursive: true });
  fs.mkdirSync(path.join(process.cwd(), "docs"), { recursive: true });
  fs.writeFileSync(path.join(process.cwd(), "logs", "data-forensics.json"), JSON.stringify(report, null, 2) + "\n", "utf8");
  const lines: string[] = [];
  lines.push("# GAMEPORT Data Forensics");
  lines.push("");
  lines.push("Generated: " + report.generatedAt + " | elapsed " + String(report.elapsedMs) + "ms");
  lines.push("");
  lines.push("| Metric | Value |");
  lines.push("|---|---|");
  for (const [k, v] of Object.entries(counters)) lines.push("| " + k + " | " + String(v) + " |");
  lines.push("| sample size | " + String(sampleSize) + " |");
  lines.push("| sample repairable | " + String(sampleRepairable) + " |");
  lines.push("| sample repairable ratio | " + ratio.toFixed(3) + " |");
  lines.push("");
  lines.push("## Verdict");
  lines.push("");
  lines.push("- servers table: " + String(total) + " rows; catalog exposes 500.");
  if (counters.withReplacementChar > 0) lines.push("- " + String(counters.withReplacementChar) + " rows contain U+FFFD (irreversible, needs A2S re-import).");
  lines.push("- repairable share estimate: " + ratio.toFixed(3));
  lines.push("- ping_ms NULL: " + String(counters.pingNull) + " / " + String(total));
  lines.push("- activity_score <= 0: " + String(counters.activityZero));
  lines.push("- players > maxPlayers: " + String(counters.playersOverMax));
  lines.push("");
  lines.push("## Status distribution");
  lines.push("");
  for (const [k, v] of Object.entries(report.statusDistribution)) lines.push("- " + k + ": " + String(v));
  lines.push("");
  lines.push("## Farm suspects");
  lines.push("");
  for (const f of farmSuspects) lines.push("- " + f.address + ": servers=" + String(f.servers) + ", distinct players=" + String(f.distinctPlayerValues));
  lines.push("");
  lines.push("## Samples");
  lines.push("");
  lines.push("```json");
  for (const s of samples) lines.push(s);
  lines.push("```");
  lines.push("");
  lines.push("## Section failures");
  lines.push("");
  if (failures.length === 0) lines.push("none");
  for (const f of failures) {
    lines.push("### " + f.section);
    lines.push("");
    lines.push("```text");
    lines.push(f.error);
    lines.push("```");
    lines.push("");
  }
  fs.writeFileSync(path.join(process.cwd(), "docs", "DATA-FORENSICS.md"), lines.join("\n") + "\n", "utf8");
  const insp: string[] = [];
  insp.push("# GAMEPORT DB Inspection (read-only)");
  insp.push("");
  insp.push("## Column types");
  insp.push("");
  insp.push("| Table | Column | data_type | udt_name | nullable |");
  insp.push("|---|---|---|---|---|");
  for (const r of columnRows) {
    insp.push("| " + str(r.table_name) + " | " + str(r.column_name) + " | " + str(r.data_type) + " | " + str(r.udt_name) + " | " + str(r.is_nullable) + " |");
  }
  insp.push("");
  insp.push("## Enums");
  insp.push("");
  for (const r of enumRows) insp.push("- " + str(r.typname) + " = " + str(r.enumlabel));
  insp.push("");
  insp.push("## Indexes");
  insp.push("");
  insp.push("```sql");
  for (const r of indexRows) insp.push(str(r.indexdef) + ";");
  insp.push("```");
  insp.push("");
  insp.push("## Required unique index for giveaway entries");
  insp.push("");
  const hasEntryUnique = indexRows.some((r) => {
    const def = str(r.indexdef).toLowerCase();
    return str(r.tablename) === "giveaway_entries" && def.includes("unique") && def.includes("giveaway_id") && def.includes("user_id");
  });
  insp.push("Present: " + String(hasEntryUnique));
  if (!hasEntryUnique) {
    insp.push("");
    insp.push("Missing. Concurrent entries can duplicate. Proposed DDL (review before applying):");
    insp.push("");
    insp.push("```sql");
    insp.push("CREATE UNIQUE INDEX CONCURRENTLY IF NOT EXISTS giveaway_entries_giveaway_user_uniq");
    insp.push("  ON public.giveaway_entries (giveaway_id, user_id);");
    insp.push("```");
  }
  fs.writeFileSync(path.join(process.cwd(), "docs", "DB-INSPECTION.md"), insp.join("\n") + "\n", "utf8");
  log("FORENSICS DONE total=" + String(total) + " failures=" + String(failures.length));
}
main()
  .catch((error: unknown) => {
    console.error("Forensics fatal:\n" + describeError(error));
    process.exitCode = 1;
  })
  .finally(() => { clearTimeout(watchdog); });