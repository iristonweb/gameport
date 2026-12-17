import { config as loadEnv } from "dotenv";
loadEnv({ path: ".env.local" });
loadEnv({ path: ".env" });
import { sql } from "drizzle-orm";
import { db } from "../../packages/db/src/client";
import { describeError, rowsOf, num, str } from "../../src/lib/diag/report";
const APPLY = process.argv.includes("--apply");
const daysArg = process.argv.find((a) => a.startsWith("--days="));
const DAYS = daysArg ? Math.max(1, Number(daysArg.split("=")[1]) || 7) : 7;
const BATCH = 5000;
const MAX_BATCHES = 200;
const watchdog = setTimeout(() => { console.error("watchdog"); process.exit(3); }, 300_000);
async function main(): Promise<void> {
  console.log("mode=" + (APPLY ? "APPLY" : "DRY-RUN") + " retentionDays=" + String(DAYS));
  const before = rowsOf(await db.execute(sql`
    SELECT pg_size_pretty(pg_total_relation_size('server_status_snapshots')) AS size,
           pg_total_relation_size('server_status_snapshots') AS bytes,
           (SELECT reltuples::bigint FROM pg_class WHERE relname = 'server_status_snapshots') AS est_rows`));
  console.log("snapshots size=" + str(before[0]?.size) + " estRows=" + String(num(before[0]?.est_rows)));
  const cutoff = new Date(Date.now() - DAYS * 86_400_000);
  const capped = rowsOf(await db.execute(sql`
    SELECT count(*)::int AS n FROM (
      SELECT 1 FROM server_status_snapshots WHERE "timestamp" < ${cutoff} LIMIT 100000
    ) t`));
  const oldCount = num(capped[0]?.n);
  console.log("rows older than cutoff (capped at 100000) = " + String(oldCount));
  if (!APPLY) {
    console.log("DRY-RUN only. To delete: pnpm tsx scripts/db/shrink-snapshots.ts --apply --days=" + String(DAYS));
    return;
  }
  let deletedTotal = 0;
  for (let i = 0; i < MAX_BATCHES; i += 1) {
    const res = rowsOf(await db.execute(sql`
      DELETE FROM server_status_snapshots
      WHERE ctid IN (
        SELECT ctid FROM server_status_snapshots WHERE "timestamp" < ${cutoff} LIMIT ${BATCH}
      )
      RETURNING 1`));
    const n = res.length;
    deletedTotal += n;
    console.log("  batch " + String(i + 1) + " deleted=" + String(n) + " total=" + String(deletedTotal));
    if (n < BATCH) break;
  }
  const after = rowsOf(await db.execute(sql`
    SELECT pg_size_pretty(pg_total_relation_size('server_status_snapshots')) AS size,
           pg_total_relation_size('server_status_snapshots') AS bytes`));
  console.log("deletedTotal=" + String(deletedTotal));
  console.log("size before=" + str(before[0]?.size) + " after=" + str(after[0]?.size));
  console.log("NOTE: Postgres frees space for reuse, not to the filesystem. VACUUM FULL requires a maintenance window.");
}
main()
  .catch((e: unknown) => { console.error(describeError(e)); process.exitCode = 1; })
  .finally(() => { clearTimeout(watchdog); });