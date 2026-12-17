import { Client } from "pg";
const url = process.env.__NEON_PROBE_URL__ ?? "";
if (!url) { console.log("NEON_PROBE_NO_URL"); process.exit(0); }
function norm(v: string): string {
  const i = v.indexOf("?"); if (i < 0) return v;
  const b = v.slice(0, i); const q = v.slice(i + 1);
  const parts = q.split("&").filter(p => p && !/^sslmode=/i.test(p));
  return parts.length ? b + "?" + parts.join("&") : b;
}
async function main() {
  const c = new Client({ connectionString: norm(url), ssl: { rejectUnauthorized: false }, connectionTimeoutMillis: 12000 });
  try {
    await c.connect();
    const tables = ["users","servers","boosts","subscriptions","transactions","projects","shop_orders","tickets","promo_codes","giveaways","blog_posts"];
    for (const t of tables) {
      try {
        const reg = await c.query(`SELECT to_regclass('public.${t}') AS r`);
        if (!reg.rows[0]?.r) { console.log(t + "=missing"); continue; }
        const n = await c.query(`SELECT COUNT(*)::int AS n FROM "${t}"`);
        console.log(t + "=" + String(n.rows[0]?.n ?? 0));
      } catch (e) { console.log(t + "=err:" + String((e as Error).message).slice(0,60)); }
    }
    // есть ли у юзеров email/steam-метаданные (только флаги, не значения)
    try {
      const cols = await c.query(`SELECT column_name FROM information_schema.columns WHERE table_schema='public' AND table_name='users'`);
      const names = new Set(cols.rows.map((r:{column_name:string})=>r.column_name));
      console.log("users_has_email=" + String(names.has("email")));
      console.log("users_has_steam=" + String([...names].some(n=>/steam/i.test(n))));
      console.log("users_has_name=" + String(names.has("name")));
      console.log("users_has_image=" + String([...names].some(n=>/image|avatar/i.test(n))));
    } catch {}
    await c.end();
    console.log("NEON_PROBE_OK");
  } catch (e) {
    console.log("NEON_PROBE_FAIL=" + String((e as Error).message).replace(/(postgres(?:ql)?:\/\/[^:\s]+:)[^@\s]+(@)/gi, "$1***$2").slice(0,160));
    try { await c.end(); } catch {}
  }
}
main();