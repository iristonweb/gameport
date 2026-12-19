import { config } from "dotenv"; config({ path: ".env.local" });
import { Client } from "pg";
function norm(v: string) {
  const i = v.indexOf("?");
  if (i < 0) return v;
  const b = v.slice(0, i);
  const p = v.slice(i + 1).split("&").filter(x => x && !/^sslmode=/i.test(x));
  return p.length ? b + "?" + p.join("&") : b;
}
async function cols(c: Client, t: string): Promise<string[] | null> {
  const r = await c.query(`
    SELECT column_name, data_type, is_nullable
    FROM information_schema.columns
    WHERE table_schema='public' AND table_name=$1
    ORDER BY ordinal_position
  `, [t]);
  return r.rows.length
    ? r.rows.map((x: any) => `${x.column_name}:${x.data_type}${x.is_nullable === 'YES' ? '?' : ''}`)
    : null;
}
async function count(c: Client, t: string): Promise<number | null> {
  try {
    const r = await c.query(`SELECT COUNT(*)::int AS n FROM "${t}"`);
    return r.rows[0].n;
  } catch {
    return null;
  }
}
async function main() {
  const c = new Client({
    connectionString: norm(process.env.DIRECT_URL ?? ""),
    ssl: { rejectUnauthorized: false },
  });
  await c.connect();
  const targets = [
    'tickets',
    'ticket_messages',
    'blog_posts',
    'giveaways',
    'giveaway_entries',
    'promo_codes',
    'projects',
    'server_claims',
    'server_moderation',
    'admin_audit',
    'users',
    'servers',
  ];
  console.log("=== ADMIN CONTENT DB SCHEMA ===");
  for (const t of targets) {
    const cs = await cols(c, t);
    if (!cs) {
      console.log(`${t}: НЕ СУЩЕСТВУЕТ`);
      continue;
    }
    const n = await count(c, t);
    console.log(`${t} (rows=${n}):`);
    console.log("  " + cs.join(", "));
  }
  console.log("\n=== servers.project_id? ===");
  const sc = await cols(c, 'servers');
  if (sc) {
    const hasProject = sc.find(x => x.startsWith('project_id'));
    console.log(hasProject ? "project_id: " + hasProject : "project_id: ОТСУТСТВУЕТ");
  }
  console.log("\n=== users.role values ===");
  try {
    const r = await c.query(`SELECT role, COUNT(*)::int AS n FROM users GROUP BY role ORDER BY n DESC`);
    r.rows.forEach((x: any) => console.log(`  ${x.role ?? 'NULL'} = ${x.n}`));
  } catch (e: any) {
    console.log("  role query failed: " + e.message.slice(0, 120));
  }
  console.log("\n=== tickets status/priority/response coverage ===");
  try {
    const r = await c.query(`
      SELECT
        COUNT(*)::int AS total,
        COUNT(*) FILTER (WHERE status='open')::int AS open,
        COUNT(*) FILTER (WHERE status='in_progress')::int AS in_progress,
        COUNT(*) FILTER (WHERE status='answered')::int AS answered,
        COUNT(*) FILTER (WHERE status='closed')::int AS closed,
        COUNT(*) FILTER (WHERE response IS NOT NULL AND response <> '')::int AS with_response
      FROM tickets
    `);
    console.log("  " + JSON.stringify(r.rows[0]));
  } catch (e: any) {
    console.log("  tickets query failed: " + e.message.slice(0, 120));
  }
  console.log("\n=== projects empty? ===");
  try {
    const r = await c.query(`SELECT COUNT(*)::int AS n FROM projects`);
    console.log("  projects_rows=" + r.rows[0].n);
  } catch (e: any) {
    console.log("  projects query failed: " + e.message.slice(0, 120));
  }
  await c.end();
}
main().catch(e => {
  console.error("DB_SCHEMA_AUDIT_FAIL:", e.message.slice(0, 220));
  process.exit(1);
});
