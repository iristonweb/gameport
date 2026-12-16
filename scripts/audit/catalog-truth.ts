import { config as loadEnv } from "dotenv";
loadEnv({ path: ".env.local" });
loadEnv({ path: ".env" });
import fs from "node:fs";
import path from "node:path";
import { sql, type SQL } from "drizzle-orm";
import { db } from "../../packages/db/src/client";
const watchdog = setTimeout(() => {
  console.error("CATALOG-TRUTH WATCHDOG: forcing exit.");
  process.exit(3);
}, 120_000);
function log(m: string): void { process.stdout.write(m + "\n"); }
function num(v: unknown): number { const n = Number(v); return Number.isFinite(n) ? n : 0; }
function str(v: unknown): string { return typeof v === "string" ? v : v == null ? "" : String(v); }
function describeError(error: unknown): string {
  const parts: string[] = [];
  let cur: unknown = error;
  let depth = 0;
  while (cur != null && depth < 6) {
    if (cur instanceof Error) {
      parts.push(cur.name + ": " + cur.message);
      const extra = cur as unknown as Record<string, unknown>;
      for (const k of ["code", "detail", "hint", "severity"]) {
        const v = extra[k];
        if (typeof v === "string" || typeof v === "number") parts.push("  " + k + "=" + String(v));
      }
      cur = (cur as { cause?: unknown }).cause;
    } else { parts.push(String(cur)); break; }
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
const failures: Array<{ section: string; error: string }> = [];
async function runSafe(label: string, query: SQL): Promise<Record<string, unknown>[]> {
  const t0 = Date.now();
  try {
    const rows = extractRows(await db.execute(query));
    log("  OK   " + label + " rows=" + String(rows.length) + " " + String(Date.now() - t0) + "ms");
    return rows;
  } catch (error) {
    const d = describeError(error);
    failures.push({ section: label, error: d });
    log("  FAIL " + label);
    log(d);
    return [];
  }
}
const CYRILLIC = /[\u0400-\u04FF]/;
const REPLACEMENT = /\uFFFD/;
function latin1Repairable(value: string): boolean {
  if (REPLACEMENT.test(value)) return false;
  if (/[^\u0000-\u00FF]/.test(value)) return false;
  try {
    const restored = Buffer.from(value, "latin1").toString("utf8");
    return CYRILLIC.test(restored) && !REPLACEMENT.test(restored);
  } catch { return false; }
}
const CLASS_LATIN = "strpos(coalesce(name,''), chr(208)) > 0 OR strpos(coalesce(name,''), chr(209)) > 0 OR strpos(coalesce(name,''), chr(194)) > 0 OR strpos(coalesce(name,''), chr(195)) > 0";
const CLASS_BOX = "coalesce(name,'') ~ ('[' || chr(9472) || '-' || chr(9599) || ']')";
const CLASS_REPL = "strpos(coalesce(name,''), chr(65533)) > 0";
const CLASS_C1 = "coalesce(name,'') ~ ('[' || chr(128) || '-' || chr(159) || ']')";
async function main(): Promise<void> {
  const t0 = Date.now();
  log("catalog-truth: read-only");
  const enums = await runSafe("enums", sql`
    SELECT t.typname::text AS typname, e.enumlabel::text AS label, e.enumsortorder AS ord
    FROM pg_type t JOIN pg_enum e ON e.enumtypid = t.oid
    WHERE t.typname = 'server_status' ORDER BY e.enumsortorder`);
  const farmHist = await runSafe("farmHistogram", sql`
    WITH per_ip AS (
      SELECT address, count(*) AS n, count(DISTINCT current_players) AS d
      FROM servers GROUP BY address
    )
    SELECT
      CASE WHEN n >= 200 THEN '200+' WHEN n >= 100 THEN '100-199'
           WHEN n >= 50 THEN '50-99' WHEN n >= 20 THEN '20-49'
           WHEN n >= 5 THEN '5-19' ELSE '1-4' END AS bucket,
      count(*)::int AS ips, sum(n)::int AS servers,
      count(*) FILTER (WHERE d <= 2)::int AS ips_flat,
      sum(n) FILTER (WHERE d <= 2)::int AS servers_flat
    FROM per_ip GROUP BY 1 ORDER BY min(n) DESC`);
  const farmRule = await runSafe("farmRuleImpact", sql`
    WITH per_ip AS (
      SELECT address, count(*) AS n, count(DISTINCT current_players) AS d
      FROM servers GROUP BY address
    )
    SELECT
      count(*) FILTER (WHERE n >= 20 AND d <= 2)::int AS ips_20_2,
      coalesce(sum(n) FILTER (WHERE n >= 20 AND d <= 2),0)::int AS rows_20_2,
      count(*) FILTER (WHERE n >= 50 AND d <= 2)::int AS ips_50_2,
      coalesce(sum(n) FILTER (WHERE n >= 50 AND d <= 2),0)::int AS rows_50_2,
      count(*) FILTER (WHERE n >= 20 AND d <= 5)::int AS ips_20_5,
      coalesce(sum(n) FILTER (WHERE n >= 20 AND d <= 5),0)::int AS rows_20_5
    FROM per_ip`);
  const freshness = await runSafe("freshness", sql`
    SELECT
      CASE
        WHEN updated_at IS NULL THEN 'null'
        WHEN updated_at > now() - interval '15 minutes' THEN 'lt15m'
        WHEN updated_at > now() - interval '1 hour' THEN '15m-1h'
        WHEN updated_at > now() - interval '24 hours' THEN '1h-24h'
        WHEN updated_at > now() - interval '7 days' THEN '1d-7d'
        ELSE 'gt7d' END AS bucket,
      count(*)::int AS n
    FROM servers GROUP BY 1 ORDER BY n DESC`);
  const top500 = await runSafe("top500Composition", sql`
    WITH per_ip AS (
      SELECT address, count(*) AS n, count(DISTINCT current_players) AS d
      FROM servers GROUP BY address
    ), top500 AS (
      SELECT s.address, s.current_players, s.max_players, s.votes, s.ping_ms
      FROM servers s ORDER BY s.current_players DESC NULLS LAST LIMIT 500
    )
    SELECT
      count(*)::int AS total,
      count(*) FILTER (WHERE p.n >= 20 AND p.d <= 2)::int AS from_flat_farm,
      count(*) FILTER (WHERE t.ping_ms IS NULL)::int AS ping_null,
      count(*) FILTER (WHERE coalesce(t.votes,0) = 0)::int AS votes_zero,
      count(*) FILTER (WHERE t.max_players > 0 AND t.current_players > t.max_players)::int AS impossible
    FROM top500 t JOIN per_ip p ON p.address = t.address`);
  const ruleImpact = await runSafe("ruleImpact", sql`
    SELECT
      count(*) FILTER (WHERE max_players > 0 AND current_players > max_players)::int AS cap_players,
      count(*) FILTER (WHERE coalesce(game_mode,'') ~ '^[0-9]{8,10}$' OR coalesce(game_mode,'') ~ '^[0-9]{1,3}(\.[0-9]{1,3}){3}$')::int AS null_mode,
      count(*) FILTER (WHERE coalesce(max_players,0) <= 0)::int AS zero_slots,
      count(*) FILTER (WHERE status::text = 'online' AND (updated_at IS NULL OR updated_at < now() - interval '1 hour'))::int AS stale_online
    FROM servers`);
  const latinSample = await runSafe("sampleLatin", sql`SELECT name FROM servers WHERE ${sql.raw(CLASS_LATIN)} LIMIT 100`);
  const boxSample = await runSafe("sampleBox", sql`SELECT name FROM servers WHERE ${sql.raw(CLASS_BOX)} LIMIT 100`);
  const replSample = await runSafe("sampleReplacement", sql`SELECT name FROM servers WHERE ${sql.raw(CLASS_REPL)} LIMIT 100`);
  const c1Sample = await runSafe("sampleC1", sql`SELECT name FROM servers WHERE ${sql.raw(CLASS_C1)} LIMIT 100`);
  function classify(rows: Record<string, unknown>[]): { size: number; repairable: number; examples: string[] } {
    let ok = 0;
    const examples: string[] = [];
    for (const r of rows) {
      const name = str(r.name);
      const good = latin1Repairable(name);
      if (good) ok += 1;
      if (examples.length < 5) {
        let restored = "";
        try { restored = Buffer.from(name, "latin1").toString("utf8"); } catch { restored = "(error)"; }
        examples.push(JSON.stringify({ original: name, latin1: restored, repairable: good }));
      }
    }
    return { size: rows.length, repairable: ok, examples };
  }
  const classes = {
    latin: classify(latinSample),
    box: classify(boxSample),
    replacement: classify(replSample),
    c1: classify(c1Sample),
  };
  const report = {
    generatedAt: new Date().toISOString(),
    elapsedMs: Date.now() - t0,
    serverStatusEnum: enums.map((e) => str(e.label)),
    farmHistogram: farmHist.map((r) => ({
      bucket: str(r.bucket), ips: num(r.ips), servers: num(r.servers),
      ipsFlat: num(r.ips_flat), serversFlat: num(r.servers_flat),
    })),
    farmRuleImpact: farmRule[0] ?? {},
    freshness: Object.fromEntries(freshness.map((r) => [str(r.bucket), num(r.n)])),
    top500: top500[0] ?? {},
    ruleImpact: ruleImpact[0] ?? {},
    classes,
    failures,
  };
  fs.mkdirSync(path.join(process.cwd(), "logs"), { recursive: true });
  fs.mkdirSync(path.join(process.cwd(), "docs"), { recursive: true });
  fs.writeFileSync(path.join(process.cwd(), "logs", "catalog-truth.json"), JSON.stringify(report, null, 2) + "\n", "utf8");
  const L: string[] = [];
  L.push("# GAMEPORT Catalog Truth (read-only)");
  L.push("");
  L.push("Generated: " + report.generatedAt + " | " + String(report.elapsedMs) + "ms");
  L.push("");
  L.push("## server_status enum values");
  L.push("");
  L.push(report.serverStatusEnum.length > 0 ? report.serverStatusEnum.join(", ") : "(unknown)");
  L.push("");
  L.push("## Farm histogram (servers per IP)");
  L.push("");
  L.push("| bucket | IPs | servers | IPs with <=2 distinct players | servers in those |");
  L.push("|---|---|---|---|---|");
  for (const f of report.farmHistogram) {
    L.push("| " + f.bucket + " | " + String(f.ips) + " | " + String(f.servers) + " | " + String(f.ipsFlat) + " | " + String(f.serversFlat) + " |");
  }
  L.push("");
  L.push("## Quarantine rule impact");
  L.push("");
  L.push("```json");
  L.push(JSON.stringify(report.farmRuleImpact, null, 2));
  L.push("```");
  L.push("");
  L.push("## Freshness of updated_at");
  L.push("");
  for (const [k, v] of Object.entries(report.freshness)) L.push("- " + k + ": " + String(v));
  L.push("");
  L.push("## Composition of top-500 by current_players");
  L.push("");
  L.push("```json");
  L.push(JSON.stringify(report.top500, null, 2));
  L.push("```");
  L.push("");
  L.push("## Data rule impact (whole table)");
  L.push("");
  L.push("```json");
  L.push(JSON.stringify(report.ruleImpact, null, 2));
  L.push("```");
  L.push("");
  L.push("## Repairability per corruption class");
  L.push("");
  L.push("| class | sample | latin1-repairable |");
  L.push("|---|---|---|");
  for (const [k, v] of Object.entries(classes)) L.push("| " + k + " | " + String(v.size) + " | " + String(v.repairable) + " |");
  L.push("");
  for (const [k, v] of Object.entries(classes)) {
    L.push("### " + k);
    L.push("");
    L.push("```json");
    for (const e of v.examples) L.push(e);
    L.push("```");
    L.push("");
  }
  L.push("## Failures");
  L.push("");
  if (failures.length === 0) L.push("none");
  for (const f of failures) { L.push("### " + f.section); L.push(""); L.push("```text"); L.push(f.error); L.push("```"); L.push(""); }
  fs.writeFileSync(path.join(process.cwd(), "docs", "CATALOG-TRUTH.md"), L.join("\n") + "\n", "utf8");
  log("CATALOG-TRUTH DONE failures=" + String(failures.length));
}
main()
  .catch((e: unknown) => { console.error("fatal:\n" + describeError(e)); process.exitCode = 1; })
  .finally(() => { clearTimeout(watchdog); });