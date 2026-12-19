import { config } from "dotenv"; config({ path: ".env.local" });
import { Client } from "pg";
function norm(v: string) { const i = v.indexOf("?"); if (i < 0) return v; const b = v.slice(0, i); const p = v.slice(i + 1).split("&").filter(x => x && !/^sslmode=/i.test(x)); return p.length ? b + "?" + p.join("&") : b; }
async function main() {
  const c = new Client({ connectionString: norm(process.env.DIRECT_URL ?? ""), ssl: { rejectUnauthorized: false } });
  await c.connect();
  const r = await c.query(`SELECT COUNT(*)::int AS bad FROM servers WHERE players_suspect AND COALESCE(activity_score,0) <> 0`);
  console.log("SUSPECT_WITH_NONZERO_RATING=" + r.rows[0].bad);
  await c.end();
}
main().catch(e => { console.error("ERR:", e.message.slice(0,160)); process.exit(1); });
