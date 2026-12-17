import { config as loadEnv } from "dotenv";
loadEnv({ path: ".env.local" });
loadEnv({ path: ".env" });
import fs from "node:fs";
import path from "node:path";
import { Client } from "pg";
import type { ClientConfig } from "pg";
import { describeError, rowsOf, str, num } from "../../src/lib/diag/report";
const watchdog = setTimeout(() => { console.error("watchdog"); process.exit(3); }, 120_000);
const SUPABASE_REF = "urzzskiitinpeshnhydf";
const SUPABASE_USER = "postgres." + SUPABASE_REF;
const SUPABASE_HOST = "aws-0-eu-west-1.pooler.supabase.com";
const SUPABASE_PORT = 5432;
const SUPABASE_DB = "postgres";
const URL_KEYS = [
  "DATABASE_URL", "DIRECT_URL", "SUPABASE_DB_URL",
  "POSTGRES_URL", "POSTGRES_URL_NON_POOLING", "POSTGRES_PRISMA_URL",
];
function hostOf(value: string | undefined): string {
  if (!value) return "absent";
  try {
    const u = new URL(value);
    return u.protocol + "//" + u.host + u.pathname;
  } catch {
    return "present-but-unparsable";
  }
}
function providerOf(host: string): string {
  if (host.includes("neon.tech")) return "NEON";
  if (host.includes("supabase")) return "SUPABASE";
  if (host === "absent") return "ABSENT";
  return "OTHER";
}
interface Probe {
  label: string;
  host: string;
  provider: string;
  reachable: boolean;
  error: string | null;
  dbSize: string;
  servers: number;
  games: number;
  claims: string;
  claimRows: number;
  snapshots: number;
  topTables: Array<{ name: string; rows: number; size: string }>;
}
async function probe(label: string, url: string): Promise<Probe> {
  const host = hostOf(url);
  const out: Probe = {
    label, host, provider: providerOf(host), reachable: false, error: null,
    dbSize: "", servers: -1, games: -1, claims: "", claimRows: -1, snapshots: -1, topTables: [],
  };
  const cfg: ClientConfig = { connectionString: url, connectionTimeoutMillis: 12000, query_timeout: 20000 };
  if (!/sslmode=/i.test(url)) cfg.ssl = { rejectUnauthorized: false };
  const client = new Client(cfg);
  try {
    await client.connect();
    out.reachable = true;
    const size = rowsOf(await client.query("SELECT pg_size_pretty(pg_database_size(current_database())) AS s"));
    out.dbSize = str(size[0]?.s);
    const tables = rowsOf(await client.query(
      "SELECT c.relname::text AS name, c.reltuples::bigint AS rows, pg_size_pretty(pg_total_relation_size(c.oid)) AS size " +
      "FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace " +
      "WHERE n.nspname='public' AND c.relkind='r' ORDER BY pg_total_relation_size(c.oid) DESC LIMIT 12"
    ));
    out.topTables = tables.map((t) => ({ name: str(t.name), rows: num(t.rows), size: str(t.size) }));
    const info = rowsOf(await client.query(
      "SELECT " +
      "(SELECT count(*) FROM information_schema.tables WHERE table_schema='public' AND table_name='servers') AS has_servers, " +
      "(SELECT count(*) FROM information_schema.tables WHERE table_schema='public' AND table_name='games') AS has_games"
    ));
    if (num(info[0]?.has_servers) > 0) {
      const r = rowsOf(await client.query("SELECT count(*)::int AS n FROM servers"));
      out.servers = num(r[0]?.n);
    }
    if (num(info[0]?.has_games) > 0) {
      const r = rowsOf(await client.query("SELECT count(*)::int AS n FROM games"));
      out.games = num(r[0]?.n);
    }
    const ct = rowsOf(await client.query(
      "SELECT table_name FROM information_schema.tables WHERE table_schema='public' AND table_name LIKE '%claim%' ORDER BY table_name"
    ));
    out.claims = ct.map((c) => str(c.table_name)).join(",");
    if (ct.length > 0) {
      const first = str(ct[0].table_name);
      if (/^[a-z_][a-z0-9_]*$/.test(first)) {
        const r = rowsOf(await client.query("SELECT count(*)::int AS n FROM " + first));
        out.claimRows = num(r[0]?.n);
      }
    }
    const snap = rowsOf(await client.query(
      "SELECT reltuples::bigint AS n FROM pg_class WHERE relname='server_status_snapshots'"
    ));
    out.snapshots = num(snap[0]?.n);
    await client.end();
  } catch (error) {
    out.error = describeError(error);
    try { await client.end(); } catch { /* closed */ }
  }
  return out;
}
async function main(): Promise<void> {
  const L: string[] = [];
  L.push("# DB target resolution (with hardcoded Supabase probe)");
  L.push("");
  L.push("Generated: " + new Date().toISOString());
  L.push("");
  L.push("## Environment keys (hosts only)");
  L.push("");
  L.push("| key | provider | host |");
  L.push("|---|---|---|");
  const candidates: Array<{ label: string; url: string }> = [];
  const seen = new Set<string>();
  for (const key of URL_KEYS) {
    const value = process.env[key];
    const host = hostOf(value);
    L.push("| " + key + " | " + providerOf(host) + " | " + host + " |");
    if (value && /^(postgres|postgresql):/i.test(value)) {
      if (!seen.has(host)) {
        seen.add(host);
        candidates.push({ label: key, url: value });
      }
    }
  }
  // hardcoded Supabase probe, independent of env
  const sbFromEnv = process.env.SUPABASE_DB_URL ?? process.env.DATABASE_URL;
  const hasSbEnv = !!sbFromEnv && /supabase/i.test(sbFromEnv);
  if (!hasSbEnv) {
    L.push("");
    L.push("## Supabase hardcoded probe (env does not point to Supabase)");
    L.push("");
    L.push("Ref: " + SUPABASE_REF + " | host: " + SUPABASE_HOST + " | user: " + SUPABASE_USER);
    L.push("");
    // only possible if user pasted password into SUPABASE_PROBE_URL
    const probeUrl = process.env.SUPABASE_PROBE_URL;
    if (probeUrl) {
      const r = await probe("SUPABASE (hardcoded)", probeUrl);
      candidates.push({ label: "SUPABASE (hardcoded)", url: probeUrl });
      L.push("- reachable: " + String(r.reachable));
      L.push("- servers rows: " + String(r.servers));
      L.push("- games rows: " + String(r.games));
      L.push("- claims: " + (r.claims || "none"));
      L.push("- claim rows: " + String(r.claimRows));
      L.push("- snapshots est: " + String(r.snapshots));
      if (r.error) { L.push("- error:"); L.push("```text"); L.push(r.error); L.push("```"); }
    } else {
      L.push("SUPABASE_PROBE_URL not set - skipping probe. Set it to test without touching DATABASE_URL.");
    }
  }
  L.push("");
  L.push("## Live probes");
  L.push("");
  const results: Probe[] = [];
  for (const c of candidates) {
    const r = await probe(c.label, c.url);
    results.push(r);
    console.log((r.reachable ? "OK   " : "FAIL ") + r.label + " " + r.provider + " " + r.host);
    if (r.reachable) {
      console.log("      size=" + r.dbSize + " servers=" + String(r.servers) + " games=" + String(r.games) + " claims=" + (r.claims || "none") + ":" + String(r.claimRows) + " snapshots~" + String(r.snapshots));
    } else if (r.error) {
      console.log(r.error.split("\n")[0]);
    }
  }
  for (const r of results) {
    L.push("### " + r.label + " - " + r.provider);
    L.push("");
    L.push("- host: " + r.host);
    L.push("- reachable: " + String(r.reachable));
    L.push("- db size: " + r.dbSize);
    L.push("- servers rows: " + String(r.servers));
    L.push("- games rows: " + String(r.games));
    L.push("- claim tables: " + (r.claims || "none"));
    L.push("- claim rows: " + String(r.claimRows));
    L.push("- snapshots est rows: " + String(r.snapshots));
    L.push("");
    if (r.topTables.length > 0) {
      L.push("| table | est rows | size |");
      L.push("|---|---|---|");
      for (const t of r.topTables) L.push("| " + t.name + " | " + String(t.rows) + " | " + t.size + " |");
      L.push("");
    }
    if (r.error) { L.push("```text"); L.push(r.error); L.push("```"); L.push(""); }
  }
  fs.mkdirSync(path.join(process.cwd(), "docs"), { recursive: true });
  fs.writeFileSync(path.join(process.cwd(), "docs", "DB-TARGET.md"), L.join("\n") + "\n", "utf8");
  console.log("probes=" + String(results.length) + " reachable=" + String(results.filter((r) => r.reachable).length));
}
main()
  .catch((e: unknown) => { console.error(describeError(e)); process.exitCode = 1; })
  .finally(() => { clearTimeout(watchdog); });