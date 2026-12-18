import { config as loadEnv } from "dotenv";
loadEnv({ path: ".env.local" });
import { Client } from "pg";
function normalizeUrl(value: string): string {
  const i = value.indexOf("?");
  if (i < 0) return value;
  const base = value.slice(0, i);
  const query = value.slice(i + 1);
  const parts = query.split("&").filter((p) => p.length > 0 && !/^sslmode=/i.test(p));
  return parts.length > 0 ? base + "?" + parts.join("&") : base;
}
async function tableExists(client: Client, table: string): Promise<boolean> {
  const res = await client.query(`SELECT to_regclass('public.${table}') AS r`);
  return Boolean(res.rows[0]?.r);
}
async function countTable(client: Client, table: string): Promise<number | null> {
  if (!(await tableExists(client, table))) return null;
  const res = await client.query(`SELECT COUNT(*)::int AS n FROM "${table}"`);
  return Number(res.rows[0]?.n ?? 0);
}
async function columns(client: Client, table: string): Promise<string[]> {
  const res = await client.query(
    `
      SELECT column_name
      FROM information_schema.columns
      WHERE table_schema = 'public'
        AND table_name = $1
      ORDER BY ordinal_position
    `,
    [table]
  );
  return res.rows.map((r: { column_name: string }) => String(r.column_name));
}
function maskId(value: unknown): string {
  if (value == null) return "null";
  const s = String(value);
  if (s.length <= 8) return "***";
  return s.slice(0, 6) + "..." + s.slice(-3);
}
function maskEmail(value: unknown): string {
  if (value == null || value === "") return "null";
  const s = String(value);
  const at = s.indexOf("@");
  if (at <= 0) return "***";
  const local = s.slice(0, Math.min(2, at));
  const domain = s.slice(at + 1);
  const dot = domain.indexOf(".");
  const d = dot > 0 ? domain.slice(0, Math.min(2, dot)) + "***" : "***";
  return local + "***@" + d;
}
async function main(): Promise<void> {
  const url = (process.env.DIRECT_URL ?? process.env.DATABASE_URL ?? "").trim();
  if (!url) {
    console.log("NO_SUPABASE_URL");
    process.exit(1);
  }
  const client = new Client({
    connectionString: normalizeUrl(url),
    ssl: { rejectUnauthorized: false },
    connectionTimeoutMillis: 15000,
  });
  await client.connect();
  const tables = [
    "users",
    "accounts",
    "sessions",
    "verification_tokens",
    "projects",
    "server_owners",
    "boosts",
    "subscriptions",
    "transactions",
    "shop_orders",
    "tickets",
    "promo_codes",
    "giveaways",
    "giveaway_entries",
    "blog_posts",
    "servers",
    "server_status_snapshots",
    "vote_history",
    "social_bonus_grants",
    "wallets",
    "credit_wallets",
  ];
  console.log("--- Supabase table counts ---");
  for (const t of tables) {
    const n = await countTable(client, t);
    console.log(t + "=" + (n == null ? "missing" : String(n)));
  }
  console.log("");
  console.log("--- users columns ---");
  const userCols = await columns(client, "users");
  console.log(userCols.join(", "));
  if (await tableExists(client, "users")) {
    const steamCol = ["steam_id", "steamid", "steam_identifier"].find((c) => userCols.includes(c));
    const emailCol = userCols.includes("email") ? "email" : null;
    const roleCol = userCols.includes("role") ? "role" : null;
    const idCol = userCols.includes("id") ? "id" : null;
    if (idCol) {
      const selectParts = [idCol];
      if (steamCol) selectParts.push(steamCol);
      if (emailCol) selectParts.push(emailCol);
      if (roleCol) selectParts.push(roleCol);
      const res = await client.query(
        `SELECT ${selectParts.join(", ")} FROM users ORDER BY ${idCol} LIMIT 20`
      );
      console.log("");
      console.log("--- users sample masked ---");
      for (const row of res.rows as Array<Record<string, unknown>>) {
        const id = maskId(row[idCol]);
        const steam = steamCol ? maskId(row[steamCol]) : "n/a";
        const email = emailCol ? maskEmail(row[emailCol]) : "n/a";
        const role = roleCol ? String(row[roleCol] ?? "null") : "n/a";
        console.log(`id=${id} steam=${steam} email=${email} role=${role}`);
      }
    }
  }
  if (await tableExists(client, "accounts")) {
    console.log("");
    console.log("--- accounts columns ---");
    const accCols = await columns(client, "accounts");
    console.log(accCols.join(", "));
    const n = await countTable(client, "accounts");
    console.log("accounts_count=" + String(n ?? 0));
  }
  if (await tableExists(client, "sessions")) {
    const n = await countTable(client, "sessions");
    console.log("sessions_count=" + String(n ?? 0));
  }
  await client.end();
}
main().catch((e: unknown) => {
  const msg = e instanceof Error ? e.message : String(e);
  console.error("SUPABASE_ACCOUNT_AUDIT_FAIL=" + msg.replace(/(postgres(?:ql)?:\/\/[^:\s]+:)[^@\s]+(@)/gi, "$1***$2"));
  process.exitCode = 1;
});