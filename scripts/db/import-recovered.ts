import { config } from "dotenv"; config({ path: ".env.local" });
import fs from "node:fs";
import { Client } from "pg";
function load(f: string): any[] {
  if (!fs.existsSync(f)) { console.log("MISSING_FILE=" + f); return []; }
  const t = fs.readFileSync(f, "utf8").trim();
  if (!t) return [];
  if (t.startsWith("[")) { try { return JSON.parse(t); } catch { return []; } }
  return t.split(/\r?\n/).map(l => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean);
}
async function main() {
  const url = (process.env.DIRECT_URL ?? process.env.DATABASE_URL ?? "").replace(/[?&]sslmode=[^&]*/g, "");
  const c = new Client({ connectionString: url, ssl: { rejectUnauthorized: false } });
  await c.connect();
  const users = load("logs/recover/users.json");
  let ui = 0;
  for (const u of users) {
    const steam = (String(u.steam_id ?? "").match(/7656\d{11}/) || [""])[0];
    const email = String(u.email ?? "").toLowerCase();
    const id = steam ? "steam:" + steam : email ? "email:" + email : "legacy:" + u.id;
    const role = (u.role === "owner" || u.role === "admin") ? u.role : "user";
    await c.query(
      `INSERT INTO users (id,steam_id,email,name,image,role,is_pro,balance,credits,boosters,created_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
       ON CONFLICT (id) DO UPDATE SET
         email=COALESCE(users.email,EXCLUDED.email), name=COALESCE(users.name,EXCLUDED.name),
         image=COALESCE(users.image,EXCLUDED.image),
         role=CASE WHEN users.role IN ('admin','owner') THEN users.role ELSE EXCLUDED.role END,
         is_pro=users.is_pro OR EXCLUDED.is_pro,
         balance=GREATEST(users.balance,EXCLUDED.balance), credits=GREATEST(users.credits,EXCLUDED.credits),
         boosters=GREATEST(users.boosters,EXCLUDED.boosters)`,
      [id, steam || null, email || null, u.name ?? null, u.image ?? null, role, !!u.is_pro, u.balance ?? 0, u.credits ?? 0, u.boosters ?? 0, u.created_at ?? new Date()]
    );
    ui++;
  }
  console.log("USERS_IMPORTED=" + ui);
  const blogs = load("logs/recover/blog_posts.json");
  let bi = 0;
  for (const b of blogs) {
    await c.query(
      `INSERT INTO blog_posts (slug,title,excerpt,content,cover_image,author_id,category,tags,published,published_at,created_at)
       VALUES ($1,$2,$3,$4,$5,NULL,$6,$7,$8,$9,$10)
       ON CONFLICT (slug) DO UPDATE SET title=EXCLUDED.title,content=EXCLUDED.content,excerpt=EXCLUDED.excerpt,
         cover_image=EXCLUDED.cover_image,published=EXCLUDED.published,published_at=EXCLUDED.published_at`,
      [b.slug, b.title, b.excerpt ?? null, b.content ?? "", b.cover_image ?? null, b.category ?? null, JSON.stringify(b.tags ?? []), !!b.published, b.published_at ?? null, b.created_at ?? new Date()]
    );
    bi++;
  }
  console.log("BLOGS_IMPORTED=" + bi);
  await c.end();
}
main().catch(e => { console.error("IMPORT_FAIL=" + String(e.message).slice(0, 200)); process.exit(1); });
