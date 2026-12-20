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
  const badSlugs = [
    'discord-gg','discord','magic','public','server','community','clan','team',
    'youtube','twitch','telegram','vk','reddit-com','facepunch','rustburg-gg','pbsgameteam-com'
  ];
  const badNames = [
    'DISCORD.GG','DISCORD','MAGIC','PUBLIC','SERVER','COMMUNITY','CLAN','TEAM',
    'YOUTUBE','TWITCH','TELEGRAM','VK','REDDIT.COM','REDDIT','FACEPUNCH','VALVE','BOHEMIA','STEAM',
    'RUSTBURG.GG','PBSGAMETEAM.COM'
  ];
  const bad = await c.query(`
    SELECT COUNT(*)::int AS n
    FROM projects
    WHERE lower(slug) = ANY($1::text[])
       OR upper(name) = ANY($2::text[])
       OR name ILIKE '%DISCORD%'
       OR name ILIKE '%REDDIT%'
       OR name ILIKE '%FACEPUNCH%'
  `, [badSlugs, badNames]);
  console.log("BAD_PROJECTS_LEFT=" + bad.rows[0].n);
  const p = await c.query(`
    SELECT p.slug, p.name, p.is_verified AS verified,
      COUNT(s.id)::int AS server_count,
      COUNT(s.id) FILTER (WHERE s.status='online')::int AS online_count,
      COALESCE(SUM(s.current_players) FILTER (WHERE s.status='online' AND NOT COALESCE(s.players_suspect,false)),0)::int AS players
    FROM projects p
    LEFT JOIN servers s ON s.project_id = p.id
    GROUP BY p.id
    ORDER BY players DESC, COUNT(s.id) DESC
    LIMIT 20
  `);
  console.log("PROJECTS=" + JSON.stringify(p.rows));
  const linked = await c.query(`SELECT COUNT(*)::int AS n FROM servers WHERE project_id IS NOT NULL`);
  console.log("SERVERS_WITH_PROJECT=" + linked.rows[0].n);
  const low = await c.query(`
    SELECT p.slug, p.name, COUNT(s.id)::int AS server_count
    FROM projects p
    LEFT JOIN servers s ON s.project_id = p.id
    GROUP BY p.id
    HAVING COUNT(s.id) < 2
    ORDER BY COUNT(s.id) ASC
    LIMIT 20
  `);
  console.log("LOW_PROJECTS=" + JSON.stringify(low.rows));
  await c.end();
}
main().catch(e => { console.error("VERIFY_FAIL:", e.message.slice(0, 220)); process.exit(1); });
