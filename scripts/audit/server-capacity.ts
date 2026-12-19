import { config } from "dotenv"; config({ path: ".env.local" });
import { Client } from "pg";
function norm(v: string) {
  const i = v.indexOf("?"); if (i < 0) return v;
  const b = v.slice(0, i); const p = v.slice(i + 1).split("&").filter(x => x && !/^sslmode=/i.test(x));
  return p.length ? b + "?" + p.join("&") : b;
}
async function main() {
  const c = new Client({ connectionString: norm(process.env.DIRECT_URL ?? ""), ssl: { rejectUnauthorized: false } });
  await c.connect();
  const r = await c.query(`
    SELECT g.name, COUNT(s.id)::int AS cnt
    FROM games g LEFT JOIN servers s ON s.game_id = g.id
    GROUP BY g.id, g.name HAVING COUNT(s.id) > 0 ORDER BY cnt DESC, g.name LIMIT 20
  `);
  console.log("=== СЕРВЕРОВ ПО ИГРАМ ===");
  r.rows.forEach((x: any) => console.log(`${String(x.cnt).padStart(4)}  ${x.name}`));
  const agg = await c.query(`
    SELECT COUNT(*)::int AS games_with_servers, MAX(cnt)::int AS max_per_game, SUM(cnt)::int AS total
    FROM (SELECT g.id, COUNT(s.id) AS cnt FROM games g JOIN servers s ON s.game_id=g.id GROUP BY g.id) t
  `);
  console.log("AGG=" + JSON.stringify(agg.rows[0]));
  const dup = await c.query(`SELECT COUNT(*)::int AS n FROM (SELECT address, port FROM servers GROUP BY address, port HAVING COUNT(*)>1) d`);
  console.log("DUPLICATE_ADDR_PORT=" + dup.rows[0].n);
  await c.end();
}
main().catch(e => { console.error("ERR:", e.message.slice(0,160)); process.exit(1); });
