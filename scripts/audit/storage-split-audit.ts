import { config as loadEnv } from "dotenv";
loadEnv({ path: ".env.local" });
loadEnv({ path: ".env" });
import { Client } from "pg";
interface Target {
  label: string;
  url: string;
}
function stripQuotes(value: string): string {
  const v = value.trim();
  if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) {
    return v.slice(1, -1);
  }
  return v;
}
function normalizeUrl(value: string): string {
  const qIndex = value.indexOf("?");
  if (qIndex < 0) return value;
  const base = value.slice(0, qIndex);
  const query = value.slice(qIndex + 1);
  const parts = query
    .split("&")
    .filter((part) => part.length > 0 && !/^sslmode=/i.test(part));
  return parts.length > 0 ? base + "?" + parts.join("&") : base;
}
function parseHost(value: string): { host: string; port: string; db: string; isNeon: boolean; isSupabase: boolean } | null {
  const clean = stripQuotes(value);
  const m = /^(postgres(?:ql)?:\/\/[^:@]+(?::[^@]*)?@)([^:/]+):(\d+)\/([^?\s]+)/.exec(clean);
  if (!m) return null;
  const host = m[2];
  return {
    host,
    port: m[3],
    db: m[4],
    isNeon: /neon/i.test(host),
    isSupabase: /supabase/i.test(host),
  };
}
async function countTable(client: Client, table: string): Promise<number | null> {
  try {
    const res = await client.query(`SELECT to_regclass('public.${table}') AS reg`);
    if (!res.rows[0]?.reg) return null;
    const c = await client.query(`SELECT COUNT(*)::int AS c FROM "${table}"`);
    return Number(c.rows[0]?.c ?? 0);
  } catch {
    return null;
  }
}
async function auditTarget(target: Target): Promise<void> {
  const parsed = parseHost(target.url);
  if (!parsed) {
    console.log(target.label + ": unparseable, length=" + String(target.url.length));
    return;
  }
  console.log('');
  console.log(target.label + ': host=' + parsed.host + ' port=' + parsed.port + ' db=' + parsed.db + ' neon=' + parsed.isNeon + ' supabase=' + parsed.isSupabase);
  const client = new Client({
    connectionString: normalizeUrl(target.url),
    ssl: { rejectUnauthorized: false },
    connectionTimeoutMillis: 12000,
  });
  try {
    await client.connect();
    const tablesRes = await client.query(`
      SELECT table_name
      FROM information_schema.tables
      WHERE table_schema = 'public'
      ORDER BY table_name
    `);
    const tables = tablesRes.rows.map((r: { table_name: string }) => r.table_name);
    console.log(target.label + ' tables=' + String(tables.length));
    const important = [
      'games',
      'servers',
      'users',
      'projects',
      'server_status_snapshots',
      'shop_products',
      'shop_orders',
      'transactions',
      'tickets',
      'promo_codes',
      'giveaways',
      'blog_posts',
    ];
    for (const t of important) {
      const c = await countTable(client, t);
      console.log(target.label + ' ' + t + '=' + (c == null ? 'missing' : String(c)));
    }
    await client.end();
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    console.log(target.label + ' ERROR=' + msg.replace(/(postgres(?:ql)?:\/\/[^:\s]+:)[^@\s]+(@)/gi, '$1***$2'));
    try { await client.end(); } catch {}
  }
}
async function main(): Promise<void> {
  const targets: Target[] = [];
  const direct = process.env.DIRECT_URL ?? '';
  const database = process.env.DATABASE_URL ?? '';
  const supabaseDb = process.env.SUPABASE_DB_URL ?? '';
  const neon = process.env.NEON_DATABASE_URL ?? process.env.LEGACY_DATABASE_URL ?? '';
  if (direct) targets.push({ label: 'LOCAL_DIRECT_URL', url: direct });
  if (database && database !== direct) targets.push({ label: 'LOCAL_DATABASE_URL', url: database });
  if (supabaseDb && supabaseDb !== direct && supabaseDb !== database) targets.push({ label: 'LOCAL_SUPABASE_DB_URL', url: supabaseDb });
  if (neon) targets.push({ label: 'LOCAL_NEON_OR_LEGACY_URL', url: neon });
  if (targets.length === 0) {
    console.log('NO_LOCAL_DB_TARGETS');
    return;
  }
  for (const t of targets) {
    await auditTarget(t);
  }
}
main().catch((e: unknown) => {
  console.error(e instanceof Error ? e.message : String(e));
  process.exitCode = 1;
});