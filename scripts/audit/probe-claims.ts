import { config as loadEnv } from "dotenv";
loadEnv({ path: ".env.local" });
loadEnv({ path: ".env" });
import fs from "node:fs";
import path from "node:path";
import { sql, type SQL } from "drizzle-orm";
import { db } from "../../packages/db/src/client";
import { describeError, rowsOf, num, str } from "../../src/lib/diag/report";
const watchdog = setTimeout(() => { console.error("watchdog"); process.exit(3); }, 120_000);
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
const IDENT = /^[a-z_][a-z0-9_]*$/;
async function main(): Promise<void> {
  const tables = await runSafe("claimTables", sql`
    SELECT table_name FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name LIKE '%claim%' ORDER BY table_name`);
  const claimTable = tables.map((t) => str(t.table_name)).find((n) => IDENT.test(n)) ?? null;
  const L: string[] = [];
  L.push("# Claimed servers pool");
  L.push("");
  L.push("Generated: " + new Date().toISOString());
  L.push("");
  L.push("claim tables found: " + (tables.map((t) => str(t.table_name)).join(", ") || "none"));
  L.push("");
  let columns: Record<string, unknown>[] = [];
  let total = 0;
  let distinctServers = 0;
  let statusDist: Record<string, unknown>[] = [];
  if (claimTable) {
    columns = await runSafe("claimColumns", sql`
      SELECT column_name, data_type, is_nullable FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = ${claimTable} ORDER BY ordinal_position`);
    const names = columns.map((c) => str(c.column_name));
    const serverCol = names.find((n) => n === "server_id") ?? null;
    const statusCol = names.find((n) => n === "status") ?? null;
    const totalRows = await runSafe("claimTotal", sql`SELECT count(*)::int AS n FROM ${sql.raw(claimTable)}`);
    total = num(totalRows[0]?.n);
    if (serverCol && IDENT.test(serverCol)) {
      const d = await runSafe("claimDistinctServers", sql`SELECT count(DISTINCT ${sql.raw(serverCol)})::int AS n FROM ${sql.raw(claimTable)}`);
      distinctServers = num(d[0]?.n);
    }
    if (statusCol && IDENT.test(statusCol)) {
      statusDist = await runSafe("claimStatus", sql`
        SELECT ${sql.raw(statusCol)}::text AS status, count(*)::int AS n
        FROM ${sql.raw(claimTable)} GROUP BY 1 ORDER BY n DESC`);
    }
  }
  const joined = await runSafe("claimedLive", sql`
    WITH per_ip AS (
      SELECT address, count(*) AS n, count(DISTINCT current_players) AS d FROM servers GROUP BY address
    ), claimed AS (
      SELECT DISTINCT s.id, s.name, s.address, s.port, s.current_players, s.max_players,
             s.votes, s.ping_ms, s.updated_at, s.status
      FROM servers s
      JOIN server_claims c ON c.server_id = s.id
    )
    SELECT
      count(*)::int AS claimed_servers,
      count(*) FILTER (WHERE coalesce(cl.max_players,0) > 0)::int AS with_slots,
      count(*) FILTER (WHERE cl.updated_at > now() - interval '24 hours')::int AS fresh_24h,
      count(*) FILTER (WHERE coalesce(cl.votes,0) > 0)::int AS with_votes,
      count(*) FILTER (WHERE p.n >= 20 AND p.d <= 2)::int AS on_flat_farm
    FROM claimed cl JOIN per_ip p ON p.address = cl.address`);
  const topClaimed = await runSafe("topClaimed", sql`
    SELECT s.name, s.address, s.port, s.current_players, s.max_players, s.votes, s.updated_at
    FROM servers s JOIN server_claims c ON c.server_id = s.id
    ORDER BY s.current_players DESC NULLS LAST LIMIT 25`);
  L.push("## Claim table shape");
  L.push("");
  L.push("| column | type | nullable |");
  L.push("|---|---|---|");
  for (const c of columns) L.push("| " + str(c.column_name) + " | " + str(c.data_type) + " | " + str(c.is_nullable) + " |");
  L.push("");
  L.push("- claim rows: " + String(total));
  L.push("- distinct claimed servers: " + String(distinctServers));
  L.push("");
  L.push("## Claim status distribution");
  L.push("");
  if (statusDist.length === 0) L.push("(no status column or no rows)");
  for (const s of statusDist) L.push("- " + str(s.status) + ": " + String(num(s.n)));
  L.push("");
  L.push("## Claimed servers health");
  L.push("");
  L.push("```json");
  L.push(JSON.stringify(joined[0] ?? {}, null, 2));
  L.push("```");
  L.push("");
  L.push("## Top claimed by players");
  L.push("");
  L.push("```json");
  for (const t of topClaimed) L.push(JSON.stringify(t));
  L.push("```");
  L.push("");
  L.push("## Failures");
  L.push("");
  if (failures.length === 0) L.push("none");
  for (const f of failures) { L.push("### " + f.section); L.push(""); L.push("```text"); L.push(f.error); L.push("```"); L.push(""); }
  fs.mkdirSync(path.join(process.cwd(), "docs"), { recursive: true });
  fs.writeFileSync(path.join(process.cwd(), "docs", "CLAIMS-POOL.md"), L.join("\n") + "\n", "utf8");
  console.log("claimRows=" + String(total) + " distinctServers=" + String(distinctServers) + " failures=" + String(failures.length));
}
main()
  .catch((e: unknown) => { console.error(describeError(e)); process.exitCode = 1; })
  .finally(() => { clearTimeout(watchdog); });