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
  const p = await c.query(`
    SELECT slug, name, is_verified,
      (SELECT COUNT(*)::int FROM servers s WHERE s.project_id = projects.id) AS server_count
    FROM projects
    ORDER BY created_at DESC
    LIMIT 15
  `);
  console.log("PROJECTS=" + JSON.stringify(p.rows));
  const bad = await c.query(`
    SELECT COUNT(*)::int AS n FROM projects
    WHERE lower(slug) IN ('discord-gg','magic')
       OR name ILIKE 'DISCORD%'
       OR upper(name) = 'MAGIC'
  `);
  console.log("BAD_PROJECTS_LEFT=" + bad.rows[0].n);
  const linked = await c.query(`SELECT COUNT(*)::int AS n FROM servers WHERE project_id IS NOT NULL`);
  console.log("SERVERS_WITH_PROJECT=" + linked.rows[0].n);
  const audit = await c.query(`SELECT COUNT(*)::int AS n FROM admin_audit WHERE action LIKE 'project.%'`);
  console.log("PROJECT_AUDIT_ROWS=" + audit.rows[0].n);
  await c.end();
}
main().catch(e => { console.error("VERIFY_FAIL:", e.message.slice(0, 200)); process.exit(1); });
