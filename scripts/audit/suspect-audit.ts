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
    SELECT COUNT(*) FILTER (WHERE players_suspect)::int AS suspect,
           COALESCE(SUM(current_players),0)::int AS raw_players,
           COALESCE(SUM(current_players) FILTER (WHERE NOT players_suspect),0)::int AS clean_players
    FROM servers WHERE status='online'
  `);
  console.log("SUSPECT_AGG=" + JSON.stringify(a.rows[0]));
  const g = await c.query(`
    SELECT g.name, COUNT(*) FILTER (WHERE s.players_suspect)::int AS flagged,
           COALESCE(SUM(s.current_players) FILTER (WHERE NOT s.players_suspect),0)::int AS clean
    FROM servers s JOIN games g ON g.id=s.game_id
    WHERE s.status='online' GROUP BY g.name ORDER BY flagged DESC, clean DESC LIMIT 8
  `);
  console.log("PER_GAME_CLEAN:");
  g.rows.forEach((r: any) => console.log(`  flagged=${String(r.flagged).padStart(4)}  clean=${String(r.clean).padStart(7)}  ${r.name}`));
  const h = await c.query(`SELECT total_servers, total_players, active_servers FROM home_stats_cache WHERE id=1`);
  console.log("HEADLINE=" + JSON.stringify(h.rows[0]));
  await c.end();
}
main().catch(e => { console.error("ERR:", e.message.slice(0,160)); process.exit(1); });
