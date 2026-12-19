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
    SELECT id, address, port, name, current_players, max_players
    FROM servers WHERE players_suspect = true
    ORDER BY current_players DESC LIMIT 3
  `);
  console.log("FARM_SAMPLES=" + JSON.stringify(r.rows));
  await c.end();
}
main().catch(e => { console.error("ERR:", e.message.slice(0,160)); process.exit(1); });
