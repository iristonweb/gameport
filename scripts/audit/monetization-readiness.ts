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
  console.log("=== PROMO READY ===");
  const p = await c.query(`
    SELECT code, discount, type, current_uses, max_uses, is_active, expires_at,
           (is_active AND (expires_at IS NULL OR expires_at > now()) AND (max_uses IS NULL OR current_uses < max_uses)) AS usable
    FROM promo_codes ORDER BY code
  `);
  p.rows.forEach((r: any) => console.log(`  ${r.code} ${r.discount} ${r.type} uses=${r.current_uses}/${r.max_uses ?? "inf"} usable=${r.usable}`));
  console.log("\n=== GIVEAWAYS READY ===");
  const g = await c.query(`
    SELECT id, title, status, participants, start_date, end_date,
           (status='active' AND start_date <= now() AND end_date > now()) AS enterable
    FROM giveaways ORDER BY end_date
  `);
  g.rows.forEach((r: any) => console.log(`  ${String(r.title).slice(0,40).padEnd(42)} status=${r.status} enterable=${r.enterable} parts=${r.participants}`));
  console.log("\n=== UNIQUE CONSTRAINTS ===");
  for (const t of ["giveaway_entries","server_votes","promo_codes"]) {
    const r = await c.query(`
      SELECT conname, pg_get_constraintdef(oid) AS def
      FROM pg_constraint WHERE conrelid = $1::regclass AND contype IN ('u','p')
    `, [t]);
    console.log(`  ${t}: ` + (r.rows.map((x:any)=>x.def).join(" | ") || "нет"));
  }
  console.log("\n=== ORDERS / TRANSACTIONS ===");
  for (const t of ["shop_orders","transactions","payments","giveaway_entries"]) {
    try { const n = (await c.query(`SELECT COUNT(*)::int n FROM "${t}"`)).rows[0].n; console.log(`  ${t}=${n}`); }
    catch { console.log(`  ${t}=НЕТ ТАБЛИЦЫ`); }
  }
  await c.end();
}
main().catch(e => { console.error("READY_FAIL:", e.message.slice(0,200)); process.exit(1); });
