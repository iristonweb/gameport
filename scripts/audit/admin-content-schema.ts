import { config } from "dotenv"; config({ path: ".env.local" });
import { Client } from "pg";
function norm(v: string) {
  const i = v.indexOf("?"); if (i < 0) return v;
  const b = v.slice(0, i); const p = v.slice(i + 1).split("&").filter(x => x && !/^sslmode=/i.test(x));
  return p.length ? b + "?" + p.join("&") : b;
}
async function cols(c: Client, t: string): Promise<string[] | null> {
  const r = await c.query(
    `SELECT column_name, data_type, is_nullable FROM information_schema.columns
     WHERE table_schema='public' AND table_name=$1 ORDER BY ordinal_position`, [t]);
  return r.rows.length ? r.rows.map((x: any) => `${x.column_name}:${x.data_type}${x.is_nullable==='YES'?'?':''}`) : null;
}
async function count(c: Client, t: string): Promise<number | null> {
  try { const r = await c.query(`SELECT COUNT(*)::int AS n FROM "${t}"`); return r.rows[0].n; } catch { return null; }
}
async function main() {
  const c = new Client({ connectionString: norm(process.env.DIRECT_URL ?? ""), ssl: { rejectUnauthorized: false } });
  await c.connect();
  const targets = ['tickets','ticket_messages','ticket_replies','blog_posts','giveaways','giveaway_entries','promo_codes','projects','server_claims','moderation_log'];
  console.log("=== СХЕМА ЦЕЛЕВЫХ ТАБЛИЦ ===");
  for (const t of targets) {
    const cs = await cols(c, t);
    if (!cs) { console.log(`${t}: НЕ СУЩЕСТВУЕТ`); continue; }
    const n = await count(c, t);
    console.log(`${t} (rows=${n}): ${cs.join(', ')}`);
  }
  console.log("\n=== users: роль/админ‑поля ===");
  const uc = await cols(c, 'users');
  console.log('users: ' + (uc ? uc.join(', ') : 'НЕТ'));
  console.log("\n=== таблицы по паттернам admin/role/moderation/ticket ===");
  const tl = await c.query(`
    SELECT table_name FROM information_schema.tables
    WHERE table_schema='public'
      AND (table_name ILIKE '%admin%' OR table_name ILIKE '%role%'
           OR table_name ILIKE '%moderat%' OR table_name ILIKE '%ticket%'
           OR table_name ILIKE '%claim%' OR table_name ILIKE '%ban%')
    ORDER BY table_name`);
  tl.rows.forEach((r: any) => console.log('  ' + r.table_name));
  console.log("\n=== внешние ключи tickets (кто на кого ссылается) ===");
  try {
    const fk = await c.query(`
      SELECT conname, confrelid::regclass AS refs, pg_get_constraintdef(oid) AS def
      FROM pg_constraint WHERE conrelid='tickets'::regclass AND contype='f'`);
    fk.rows.forEach((r: any) => console.log(`  ${r.conname} -> ${r.refs} : ${r.def}`));
  } catch (e: any) { console.log('  (нет таблицы tickets или FK): ' + e.message.slice(0,80)); }
  await c.end();
}
main().catch(e => { console.error("SCHEMA_FAIL:", e.message.slice(0,200)); process.exit(1); });
