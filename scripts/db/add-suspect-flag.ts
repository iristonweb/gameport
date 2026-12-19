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
  await c.query(`ALTER TABLE servers ADD COLUMN IF NOT EXISTS players_suspect boolean NOT NULL DEFAULT false`);
  console.log("players_suspect column ready");
  await c.end();
}
main().catch(e => { console.error("ERR:", e.message.slice(0,160)); process.exit(1); });
