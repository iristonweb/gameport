import { config } from "dotenv"; config({ path: ".env.local" });
import { Client } from "pg";
function norm(v: string) {
  const i = v.indexOf("?");
  if (i < 0) return v;
  const b = v.slice(0, i);
  const p = v.slice(i + 1).split("&").filter(x => x && !/^sslmode=/i.test(x));
  return p.length ? b + "?" + p.join("&") : b;
}
async function main() {
  const c = new Client({ connectionString: norm(process.env.DIRECT_URL ?? ""), ssl: { rejectUnauthorized: false } });
  await c.connect();
  const p = await c.query(`SELECT slug, name, is_verified FROM projects ORDER BY created_at DESC LIMIT 10`);
  console.log("PROJECTS=" + JSON.stringify(p.rows));
  const s = await c.query(`SELECT COUNT(*)::int AS n FROM servers WHERE project_id IS NOT NULL`);
  console.log("SERVERS_WITH_PROJECT=" + s.rows[0].n);
  const t = await c.query(`
    SELECT COUNT(*)::int AS total,
           COUNT(*) FILTER (WHERE response IS NOT NULL AND response <> '')::int AS answered
    FROM tickets
  `);
  console.log("TICKETS=" + JSON.stringify(t.rows[0]));
  await c.end();
}
main().catch(e => { console.error("VERIFY_FAIL:", e.message.slice(0, 200)); process.exit(1); });
