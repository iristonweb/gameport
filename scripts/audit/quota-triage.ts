import { config as loadEnv } from "dotenv";
loadEnv({ path: ".env.local" });
loadEnv({ path: ".env" });
import fs from "node:fs";
import path from "node:path";
import { sql, type SQL } from "drizzle-orm";
import { db } from "../../packages/db/src/client";
import { describeError, rowsOf, str, num } from "../../src/lib/diag/report";
const watchdog = setTimeout(() => { console.error("watchdog"); process.exit(3); }, 60_000);
const failures: Array<{ section: string; error: string }> = [];
async function runSafe(label: string, query: SQL): Promise<Record<string, unknown>[]> {
  const t0 = Date.now();
  try {
    const rows = rowsOf(await db.execute(query));
    console.log("  OK   " + label + " rows=" + String(rows.length) + " " + String(Date.now() - t0) + "ms");
    return rows;
  } catch (error) {
    const d = describeError(error);
    failures.push({ section: label, error: d });
    console.log("  FAIL " + label);
    console.log(d);
    return [];
  }
}
async function main(): Promise<void> {
  const read = await runSafe("readProbe", sql`SELECT 1 AS ok`);
  const write = await runSafe("writeProbe", sql`UPDATE servers SET updated_at = updated_at WHERE false`);
  const size = await runSafe("dbSize", sql`SELECT pg_size_pretty(pg_database_size(current_database())) AS size, pg_database_size(current_database()) AS bytes`);
  const tables = await runSafe("tableSizes", sql`
    SELECT c.relname::text AS table_name,
           c.reltuples::bigint AS est_rows,
           pg_total_relation_size(c.oid) AS bytes,
           pg_size_pretty(pg_total_relation_size(c.oid)) AS size
    FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public' AND c.relkind = 'r'
    ORDER BY pg_total_relation_size(c.oid) DESC LIMIT 20`);
  const claims = await runSafe("claimTables", sql`
    SELECT table_name FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name LIKE '%claim%' ORDER BY table_name`);
  const L: string[] = [];
  L.push("# Neon quota triage");
  L.push("");
  L.push("Generated: " + new Date().toISOString());
  L.push("");
  L.push("- reads working: " + String(read.length > 0));
  L.push("- writes working: " + String(write.length > 0 || failures.every((f) => f.section !== "writeProbe")));
  L.push("- database size: " + str(size[0]?.size) + " (" + String(num(size[0]?.bytes)) + " bytes)");
  L.push("- claim tables: " + (claims.map((c) => str(c.table_name)).join(", ") || "none/blocked"));
  L.push("");
  L.push("## Largest tables (reltuples estimate, no scan)");
  L.push("");
  L.push("| table | est rows | size |");
  L.push("|---|---|---|");
  for (const t of tables) L.push("| " + str(t.table_name) + " | " + String(num(t.est_rows)) + " | " + str(t.size) + " |");
  L.push("");
  L.push("## Failures");
  L.push("");
  if (failures.length === 0) L.push("none");
  for (const f of failures) { L.push("### " + f.section); L.push(""); L.push("```text"); L.push(f.error); L.push("```"); L.push(""); }
  L.push("## Interpretation");
  L.push("");
  L.push("- readProbe FAIL with HTTP 402 -> compute or transfer quota exhausted; project throttled. Check Neon console Usage.");
  L.push("- readProbe OK but writeProbe FAIL -> storage limit reached; project is read-only. Shrink largest tables.");
  L.push("- server_status_snapshots dominating size -> run scripts/db/shrink-snapshots.ts.");
  fs.mkdirSync(path.join(process.cwd(), "docs"), { recursive: true });
  fs.writeFileSync(path.join(process.cwd(), "docs", "QUOTA-TRIAGE.md"), L.join("\n") + "\n", "utf8");
  console.log("reads=" + String(read.length > 0) + " dbSize=" + str(size[0]?.size) + " failures=" + String(failures.length));
}
main()
  .catch((e: unknown) => { console.error(describeError(e)); process.exitCode = 1; })
  .finally(() => { clearTimeout(watchdog); });