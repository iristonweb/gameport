import { config } from "dotenv"; config({ path: ".env.local" });
import { Client } from "pg";
import crypto from "node:crypto";
function norm(v: string) {
  const i = v.indexOf("?"); if (i < 0) return v;
  const b = v.slice(0, i); const p = v.slice(i + 1).split("&").filter(x => x && !/^sslmode=/i.test(x));
  return p.length ? b + "?" + p.join("&") : b;
}
async function cols(c: Client, t: string): Promise<Set<string>> {
  const r = await c.query(`SELECT column_name FROM information_schema.columns WHERE table_schema='public' AND table_name=$1`, [t]);
  return new Set(r.rows.map((x: any) => x.column_name));
}
function pick(set: Set<string>, names: string[]): string | null {
  for (const n of names) if (set.has(n)) return n;
  return null;
}
const PRODUCTS = [
  { title: "VIP статус на 30 дней", desc: "Приоритетный вход, кит ресурсов, цветной ник в чате", price: 199, category: "vip" },
  { title: "Стартовый кит", desc: "Набор инструментов и ресурсов для быстрого старта", price: 99, category: "kit" },
  { title: "1000 монет сервера", desc: "Игровая валюта для внутренних покупок", price: 149, category: "currency" },
];
async function main() {
  const c = new Client({ connectionString: norm(process.env.DIRECT_URL ?? ""), ssl: { rejectUnauthorized: false } });
  await c.connect();
  const pc = await cols(c, "shop_products");
  const cServer = pick(pc, ["server_id"]);
  const cTitle = pick(pc, ["title", "name"]);
  const cDesc = pick(pc, ["description"]);
  const cPrice = pick(pc, ["price_rub", "price"]);
  const cCur = pick(pc, ["currency"]);
  const cCat = pick(pc, ["category", "product_type", "type"]);
  const cActive = pick(pc, ["is_active", "active"]);
  const cCreated = pick(pc, ["created_at"]);
  const cId = pick(pc, ["id"]);
  if (!cServer || !cTitle || !cPrice) { console.log("SHOP_SCHEMA_UNSUPPORTED: " + [...pc].join(",")); await c.end(); return; }
  const top = await c.query(`SELECT s.id FROM servers s WHERE s.status='online' ORDER BY s.current_players DESC LIMIT 8`);
  let inserted = 0, skipped = 0;
  for (const s of top.rows) {
    for (const p of PRODUCTS) {
      const dup = await c.query(`SELECT 1 FROM shop_products WHERE ${cServer}=$1 AND ${cTitle}=$2 LIMIT 1`, [s.id, p.title]);
      if (dup.rowCount && dup.rowCount > 0) { skipped++; continue; }
      const map: Record<string, unknown> = {};
      if (cId) map[cId] = crypto.randomUUID();
      map[cServer] = s.id; map[cTitle] = p.title; map[cPrice] = p.price;
      if (cDesc) map[cDesc] = p.desc;
      if (cCur) map[cCur] = "RUB";
      if (cCat) map[cCat] = p.category;
      if (cActive) map[cActive] = true;
      if (cCreated) map[cCreated] = new Date();
      const ks = Object.keys(map);
      await c.query(`INSERT INTO shop_products (${ks.map(k => '"' + k + '"').join(",")}) VALUES (${ks.map((_, i) => "$" + (i + 1)).join(",")})`, ks.map(k => map[k]));
      inserted++;
    }
  }
  console.log(`SHOP_PRODUCTS_INSERTED=${inserted} SKIPPED=${skipped}`);
  const total = await c.query(`SELECT COUNT(*)::int AS n FROM shop_products`);
  console.log(`SHOP_PRODUCTS_TOTAL=${total.rows[0].n}`);
  const first = await c.query(`SELECT ${cServer} AS sid FROM shop_products LIMIT 1`);
  if (first.rows[0]) console.log(`SAMPLE_SERVER=${first.rows[0].sid}`);
  await c.end();
}
main().catch(e => { console.error("SEED_SHOP_FAIL:", e.message.slice(0, 200)); process.exit(1); });
