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
  const a = await c.query(`
    SELECT COUNT(*)::int AS online, COALESCE(SUM(current_players),0)::int AS players,
      COUNT(*) FILTER (WHERE current_players >= 500)::int AS ge500,
      COUNT(*) FILTER (WHERE current_players >= 200)::int AS ge200,
      COUNT(*) FILTER (WHERE max_players >= 100 AND current_players = max_players)::int AS flat
    FROM servers WHERE status='online'
  `);
  console.log("ONLINE_AGG=" + JSON.stringify(a.rows[0]));
  const t = await c.query(`
    SELECT s.name, g.name AS game, s.current_players AS cur, s.max_players AS mx
    FROM servers s LEFT JOIN games g ON g.id=s.game_id
    WHERE s.status='online' ORDER BY s.current_players DESC LIMIT 10
  `);
  console.log("TOP10_BY_PLAYERS:");
  t.rows.forEach((r: any) => console.log(`  ${String(r.cur).padStart(5)}/${String(r.mx).padEnd(5)} ${String(r.game).padEnd(22)} ${String(r.name).slice(0,50)}`));
  const g = await c.query(`
    SELECT g.name, COUNT(*)::int AS n, COALESCE(SUM(s.current_players),0)::int AS players
    FROM servers s JOIN games g ON g.id=s.game_id WHERE s.status='online'
    GROUP BY g.name ORDER BY players DESC LIMIT 8
  `);
  console.log("PER_GAME:");
  g.rows.forEach((r: any) => console.log(`  ${String(r.players).padStart(7)} игроков / ${String(r.n).padStart(4)} серверов  ${r.name}`));
  await c.end();
}
main().catch(e => { console.error("ERR:", e.message.slice(0,160)); process.exit(1); });
