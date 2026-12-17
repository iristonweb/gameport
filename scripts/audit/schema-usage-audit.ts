import { config as loadEnv } from "dotenv";
loadEnv({ path: ".env.local" });
loadEnv({ path: ".env" });
import fs from "node:fs";
import path from "node:path";
import { Client } from "pg";
import type { ClientConfig } from "pg";
const watchdog = setTimeout(() => { console.error("watchdog"); process.exit(3); }, 120_000);
const RAW_URL = (process.env.DIRECT_URL ?? process.env.DATABASE_URL ?? "").trim();
const URL = RAW_URL.replace(/[?&]sslmode=[^&]*/g, "").replace(/\?$/, "");
if (!URL) { console.error("no DATABASE_URL"); process.exit(1); }
interface ColInfo { name: string; type: string; nullable: boolean; }
interface TableInfo { name: string; rows: number; bytes: number; cols: ColInfo[]; }
interface SchemaTable { name: string; cols: string[]; }
interface Usage { drizzleHits: number; sqlHits: number; files: string[]; }
function walk(dir: string, acc: string[]): string[] {
  let entries: fs.Dirent[];
  try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { return acc; }
  for (const e of entries) {
    if (e.name === "node_modules" || e.name.startsWith(".")) continue;
    const full = path.join(dir, e.name);
    if (e.isDirectory()) walk(full, acc);
    else if (/\.(ts|tsx)$/.test(e.name)) acc.push(full);
  }
  return acc;
}
function parseSchema(file: string): SchemaTable[] {
  const src = fs.readFileSync(file, "utf8");
  const out: SchemaTable[] = [];
  const tableRe = /pgTable\(\s*['"]([a-z0-9_]+)['"]\s*,\s*\{([\s\S]*?)\}\s*(?:,\s*\(t\)[\s\S]*?)?\)/g;
  let m: RegExpExecArray | null;
  while ((m = tableRe.exec(src)) !== null) {
    const name = m[1];
    const body = m[2];
    const colRe = /([A-Za-z0-9_]+)\s*:\s*[A-Za-z]+\(\s*['"]([a-z0-9_]+)['"]/g;
    const cols: string[] = [];
    let c: RegExpExecArray | null;
    while ((c = colRe.exec(body)) !== null) cols.push(c[2]);
    out.push({ name, cols });
  }
  return out;
}
function scanUsage(files: string[], tableName: string): Usage {
  const drizzleRe = new RegExp("(?:from|into|update|delete)\\(\\s*" + tableName + "\\b", "g");
  const sqlRe = new RegExp("['\"`]" + tableName + "['\"`]", "g");
  let drizzleHits = 0;
  let sqlHits = 0;
  const hitFiles = new Set<string>();
  for (const f of files) {
    let txt: string;
    try { txt = fs.readFileSync(f, "utf8"); } catch { continue; }
    const d = (txt.match(drizzleRe) || []).length;
    const s = (txt.match(sqlRe) || []).length;
    if (d > 0 || s > 0) {
      drizzleHits += d;
      sqlHits += s;
      hitFiles.add(path.relative(process.cwd(), f));
    }
  }
  return { drizzleHits, sqlHits, files: [...hitFiles].sort() };
}
async function main(): Promise<void> {
  const schemaFile = path.join(process.cwd(), "packages", "db", "src", "schema", "index.ts");
  if (!fs.existsSync(schemaFile)) { console.error("schema not found"); process.exit(1); }
  const schemaTables = parseSchema(schemaFile);
  const codeDirs = ["app", "src", "workers", "lib", "components"];
  const files: string[] = [];
  for (const d of codeDirs) walk(path.join(process.cwd(), d), files);
  const client = new Client({ connectionString: URL, ssl: { rejectUnauthorized: false }, connectionTimeoutMillis: 15000 } as ClientConfig);
  await client.connect();
  const dbTablesRes = await client.query(
    "SELECT c.relname::text AS name, c.reltuples::bigint AS est_rows, " +
    "pg_total_relation_size(c.oid) AS bytes " +
    "FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace " +
    "WHERE n.nspname='public' AND c.relkind='r' ORDER BY c.relname"
  );
  const dbTables: TableInfo[] = [];
  for (const r of dbTablesRes.rows as { name: string; est_rows: number; bytes: number }[]) {
    const colsRes = await client.query(
      "SELECT column_name AS name, data_type AS type, is_nullable AS nullable " +
      "FROM information_schema.columns WHERE table_schema='public' AND table_name=$1 ORDER BY ordinal_position",
      [r.name]
    );
    const cntRes = await client.query("SELECT count(*)::int AS n FROM " + r.name);
    dbTables.push({
      name: r.name,
      rows: Number(cntRes.rows[0]?.n ?? 0),
      bytes: Number(r.bytes),
      cols: (colsRes.rows as { name: string; type: string; nullable: string }[]).map((c) => ({
        name: c.name, type: c.type, nullable: c.nullable === "YES",
      })),
    });
  }
  await client.end();
  const dbByName = new Map(dbTables.map((t) => [t.name, t]));
  const L: string[] = [];
  L.push("# Schema usage audit (READ-ONLY, no mutations)");
  L.push("");
  L.push("Generated: " + new Date().toISOString());
  L.push("DB host: " + URL.replace(/\/\/[^@]+@/, "//***@"));
  L.push("Code files scanned: " + String(files.length));
  L.push("Schema tables declared: " + String(schemaTables.length));
  L.push("Tables physically in DB: " + String(dbTables.length));
  L.push("");
  L.push("## 1. What is physically in Supabase");
  L.push("");
  L.push("| table | rows | size | columns |");
  L.push("|---|---|---|---|");
  for (const t of dbTables) {
    L.push("| " + t.name + " | " + String(t.rows) + " | " + String(Math.round(t.bytes / 1024)) + " kB | " + String(t.cols.length) + " |");
  }
  L.push("");
  L.push("## 2. What the code expects (from schema/index.ts) vs reality");
  L.push("");
  L.push("| table | in DB? | expected cols | present cols | missing cols | drizzle refs | sql refs | files |");
  L.push("|---|---|---|---|---|---|---|---|");
  const risky: string[] = [];
  const droppable: string[] = [];
  const rebuild: string[] = [];
  for (const st of schemaTables) {
    const dt = dbByName.get(st.name);
    const present = dt ? dt.cols.map((c) => c.name) : [];
    const presentSet = new Set(present);
    const missing = st.cols.filter((c) => !presentSet.has(c));
    const usage = scanUsage(files, st.name);
    const inDb = dt ? "yes" : "NO";
    L.push("| " + st.name + " | " + inDb + " | " + String(st.cols.length) + " | " + String(present.length) + " | " + String(missing.length) + " | " + String(usage.drizzleHits) + " | " + String(usage.sqlHits) + " | " + String(usage.files.length) + " |");
    const referenced = usage.drizzleHits > 0 || usage.sqlHits > 0;
    const hasData = dt ? dt.rows > 0 : false;
    if (!dt) {
      if (referenced) rebuild.push(st.name + " (нет в БД, код ссылается)");
    } else if (missing.length > 0) {
      if (referenced) rebuild.push(st.name + " (не хватает " + String(missing.length) + " колонок: " + missing.slice(0, 6).join(",") + (missing.length > 6 ? "…" : "") + ")");
    }
    if (referenced && (missing.length > 0 || !dt)) risky.push(st.name);
    if (dt && !referenced && dt.rows === 0) droppable.push(st.name);
  }
  L.push("");
  L.push("## 3. Verdict");
  L.push("");
  L.push("### НЕЛЬЗЯ сносить (код читает, а схемы нет/неполная) - чинить ALTER/полной схемой:");
  if (rebuild.length === 0) L.push("- нет");
  for (const r of rebuild) L.push("- " + r);
  L.push("");
  L.push("### Можно сносить безопасно (нет ссылок в коде И нет строк):");
  if (droppable.length === 0) L.push("- нет");
  for (const d of droppable) L.push("- " + d);
  L.push("");
  L.push("### Таблицы в БД, которых нет в schema/index.ts (осколки/мусор):");
  const schemaNames = new Set(schemaTables.map((t) => t.name));
  const orphans = dbTables.filter((t) => !schemaNames.has(t.name));
  if (orphans.length === 0) L.push("- нет");
  for (const o of orphans) {
    const u = scanUsage(files, o.name);
    L.push("- " + o.name + " (rows=" + String(o.rows) + ", drizzle=" + String(u.drizzleHits) + ", sql=" + String(u.sqlHits) + ")");
  }
  L.push("");
  L.push("## 4. Steam API blocker");
  L.push("");
  L.push("- IGameServersService/GetServerList returns Forbidden -> AUTH_STEAM_API_KEY invalid.");
  L.push("- mass-max cannot populate servers from Steam. Only A2S (gamedig) works locally.");
  L.push("- Populate path: A2S poller over a candidate list, writing COALESCE(query_port, port), ping_ms, snapshots.");
  fs.mkdirSync(path.join(process.cwd(), "docs"), { recursive: true });
  fs.writeFileSync(path.join(process.cwd(), "docs", "SCHEMA-USAGE-AUDIT.md"), L.join("\n") + "\n", "utf8");
  fs.writeFileSync(path.join(process.cwd(), "logs", "schema-usage-audit.json"), JSON.stringify({ dbTables, schemaTables }, null, 2) + "\n", "utf8");
  console.log("scanned files=" + String(files.length) + " dbTables=" + String(dbTables.length) + " schemaTables=" + String(schemaTables.length));
  console.log("rebuild=" + String(rebuild.length) + " droppable=" + String(droppable.length) + " orphans=" + String(orphans.length));
}
main()
  .catch((e: unknown) => { console.error(e instanceof Error ? e.stack ?? e.message : String(e)); process.exitCode = 1; })
  .finally(() => { clearTimeout(watchdog); });