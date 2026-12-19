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
  const r = await c.query(`SELECT rank, payload->>'game_name' AS game, payload->>'name' AS name, payload->>'current_players' AS players FROM server_catalog_cache ORDER BY rank LIMIT 12`);
  console.log("=== TOP-12 SIGNALS (после диверсификации) ===");
  r.rows.forEach((x: any) => console.log(`#${String(x.rank).padStart(3)} | ${(x.game ?? "?").padEnd(22)} | ${(x.name ?? "").slice(0, 44).padEnd(44)} | ${x.players} players`));
  const games = new Set(r.rows.map((x: any) => x.game));
  console.log(`\nUNIQUE_GAMES_IN_TOP12=${games.size}`);
  await c.end();
}
main().catch(e => { console.error("ERR:", e.message); process.exit(1); });
