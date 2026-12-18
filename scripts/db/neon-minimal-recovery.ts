import { config } from "dotenv"; config({ path: ".env.local" });
import fs from "node:fs"; import path from "node:path";
import { Client } from "pg";
function norm(v: string) { const i = v.indexOf("?"); if (i < 0) return v; const b = v.slice(0, i); const p = v.slice(i + 1).split("&").filter(x => x && !/^sslmode=/i.test(x)); return p.length ? b + "?" + p.join("&") : b; }
function findNeon(): string {
  const d = (process.env.NEON_RESTORE_URL ?? "").trim(); if (d) return d;
  const files: string[] = [];
  if (fs.existsSync(".env.local")) files.push(".env.local");
  const bd = ".gameport-backups/env";
  if (fs.existsSync(bd)) for (const n of fs.readdirSync(bd)) files.push(path.join(bd, n));
  for (const n of fs.readdirSync(".")) if (/^\.env.*backup/i.test(n)) files.push(n);
  const re = /postgres(?:ql)?:\/\/[^\s"'`]*neon\.tech[^\s"'`]*/;
  for (const f of files) { try { const m = re.exec(fs.readFileSync(f, "utf8")); if (m) return m[0]; } catch {} }
  return "";
}
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));
async function connectNeon(url: string): Promise<Client | null> {
  for (let i = 1; i <= 6; i++) {
    const c = new Client({ connectionString: norm(url), ssl: { rejectUnauthorized: false }, connectionTimeoutMillis: 20000 });
    try { await c.connect(); await c.query("SELECT 1"); console.log("NEON_CONNECTED attempt=" + i); return c; }
    catch (e: any) {
      const m = String(e?.message ?? e);
      console.log("NEON_TRY_" + i + "=" + m.replace(/(postgres(?:ql)?:\/\/[^:\s]+:)[^@\s]+(@)/gi, "$1***$2").slice(0, 130));
      try { await c.end(); } catch {}
      if (/quota/i.test(m)) return null;
      await sleep(15000);
    }
  }
  return null;
}
async function cols(c: Client, t: string): Promise<string[]> {
  const r = await c.query("SELECT column_name FROM information_schema.columns WHERE table_schema='public' AND table_name=$1", [t]);
  return r.rows.map((x: any) => x.column_name);
}
async function main() {
  const nurl = findNeon(); if (!nurl) { console.log("NO_NEON_URL"); return; }
  const surl = (process.env.DIRECT_URL ?? process.env.DATABASE_URL ?? "");
  const neon = await connectNeon(nurl); if (!neon) { console.log("NEON_UNAVAILABLE"); return; }
  const supa = new Client({ connectionString: norm(surl), ssl: { rejectUnauthorized: false } }); await supa.connect();
  const uc = await cols(neon, "users");
  const uw = ["id","steam_id","email","name","image","role","is_pro","balance","credits","boosters","created_at"].filter(c => uc.includes(c));
  let off = 0, ui = 0;
  while (true) {
    let rows: any[];
    try { rows = (await neon.query(`SELECT ${uw.map(c => '"' + c + '"').join(",")} FROM users ORDER BY id LIMIT 200 OFFSET ${off}`)).rows; }
    catch (e: any) { console.log("USERS_STOP=" + String(e?.message ?? e).slice(0, 120)); break; }
    if (!rows.length) break;
    for (const u of rows) {
      const steam = (String(u.steam_id ?? "").match(/7656\d{11}/) || [""])[0];
      const email = String(u.email ?? "").toLowerCase();
      const id = steam ? "steam:" + steam : email ? "email:" + email : "legacy:" + u.id;
      const role = (u.role === "owner" || u.role === "admin") ? u.role : "user";
      try {
        await supa.query(
          `INSERT INTO users (id,steam_id,email,name,image,role,is_pro,balance,credits,boosters,created_at)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
           ON CONFLICT (id) DO UPDATE SET
             email=COALESCE(users.email,EXCLUDED.email), name=COALESCE(users.name,EXCLUDED.name),
             image=COALESCE(users.image,EXCLUDED.image),
             role=CASE WHEN users.role IN ('admin','owner') THEN users.role ELSE EXCLUDED.role END,
             is_pro=users.is_pro OR EXCLUDED.is_pro,
             balance=GREATEST(users.balance,EXCLUDED.balance), credits=GREATEST(users.credits,EXCLUDED.credits),
             boosters=GREATEST(users.boosters,EXCLUDED.boosters)`,
          [id, steam || null, email || null, u.name ?? null, u.image ?? null, role, !!u.is_pro, u.balance ?? 0, u.credits ?? 0, u.boosters ?? 0, u.created_at ?? new Date()]);
        ui++;
      } catch (e: any) { console.log("USER_ROW_ERR=" + String(e?.message ?? e).slice(0, 100)); }
    }
    off += rows.length; console.log("USERS_PROGRESS=" + ui);
    if (rows.length < 200) break;
  }
  console.log("USERS_IMPORTED=" + ui);
  const bc = await cols(neon, "blog_posts");
  const bw = ["slug","title","excerpt","content","cover_image","category","tags","published","published_at","created_at"].filter(c => bc.includes(c));
  let boff = 0, bi = 0;
  while (bw.length) {
    let rows: any[];
    try { rows = (await neon.query(`SELECT ${bw.map(c => '"' + c + '"').join(",")} FROM blog_posts ORDER BY slug LIMIT 50 OFFSET ${boff}`)).rows; }
    catch (e: any) { console.log("BLOGS_STOP=" + String(e?.message ?? e).slice(0, 120)); break; }
    if (!rows.length) break;
    for (const b of rows) {
      try {
        await supa.query(
          `INSERT INTO blog_posts (slug,title,excerpt,content,cover_image,author_id,category,tags,published,published_at,created_at)
           VALUES ($1,$2,$3,$4,$5,NULL,$6,$7,$8,$9,$10)
           ON CONFLICT (slug) DO UPDATE SET title=EXCLUDED.title,content=EXCLUDED.content,excerpt=EXCLUDED.excerpt,
             cover_image=EXCLUDED.cover_image,published=EXCLUDED.published,published_at=EXCLUDED.published_at`,
          [b.slug, b.title, b.excerpt ?? null, b.content ?? "", b.cover_image ?? null, b.category ?? null, JSON.stringify(b.tags ?? []), !!b.published, b.published_at ?? null, b.created_at ?? new Date()]);
        bi++;
      } catch (e: any) { console.log("BLOG_ROW_ERR=" + String(e?.message ?? e).slice(0, 100)); }
    }
    boff += rows.length; console.log("BLOGS_PROGRESS=" + bi);
    if (rows.length < 50) break;
  }
  console.log("BLOGS_IMPORTED=" + bi);
  await neon.end(); await supa.end();
}
main().catch(e => { console.error("RECOVERY_FAIL=" + String(e?.message ?? e).slice(0, 180)); process.exit(1); });
