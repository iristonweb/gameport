import { config } from "dotenv"; config({ path: ".env.local" });
import { Client } from "pg";
function norm(v: string) {
  const i = v.indexOf("?"); if (i < 0) return v;
  const b = v.slice(0, i); const p = v.slice(i + 1).split("&").filter(x => x && !/^sslmode=/i.test(x));
  return p.length ? b + "?" + p.join("&") : b;
}
const PATCH: Record<string, { name?: string; slug?: string; genre?: string }> = {
  "1172470": { name: "Apex Legends" },
  "374320": { name: "DARK SOULS III", genre: "rpg" },
  "1222670": { name: "The Sims 4", genre: "sandbox" },
  "1245620": { name: "ELDEN RING", slug: "elden-ring", genre: "rpg" },
  "22200": { name: "Zeno Clash", slug: "zeno-clash" },
  "1167630": { name: "Teardown", slug: "teardown", genre: "sandbox" },
  "252490": { genre: "survival" }, "251570": { genre: "survival" }, "304930": { genre: "survival" },
  "108600": { genre: "survival" }, "346110": { genre: "survival" }, "1604030": { genre: "survival" },
  "1203620": { genre: "survival" }, "892970": { genre: "survival" }, "1326470": { genre: "survival" },
  "602960": { genre: "survival" }, "221100": { genre: "survival" }, "513710": { genre: "survival" },
  "440900": { genre: "survival" }, "1623730": { genre: "survival" }, "322330": { genre: "survival" },
  "648800": { genre: "survival" }, "264710": { genre: "survival" }, "242760": { genre: "survival" },
  "239140": { genre: "survival" }, "1966720": { genre: "survival" }, "381210": { genre: "survival" },
  "4000": { genre: "sandbox" }, "244850": { genre: "sandbox" }, "211820": { genre: "sandbox" },
  "105600": { genre: "sandbox" }, "301520": { genre: "sandbox" }, "613100": { genre: "sandbox" },
  "1366800": { genre: "sandbox" }, "322170": { genre: "sandbox" }, "816350": { genre: "sandbox" },
  "504230": { genre: "sandbox" }, "227300": { genre: "sandbox" },
  "427520": { genre: "strategy" }, "526870": { genre: "strategy" }, "570": { genre: "strategy" },
  "646570": { genre: "strategy" }, "761620": { genre: "strategy" }, "1046930": { genre: "strategy" },
  "261550": { genre: "strategy" }, "361280": { genre: "strategy" }, "457140": { genre: "strategy" },
  "400080": { genre: "strategy" },
  "917720": { genre: "rpg" }, "1145350": { genre: "rpg" }, "1174180": { genre: "rpg" },
  "489830": { genre: "rpg" }, "413150": { genre: "rpg" },
};
function slugify(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60);
}
async function main() {
  const c = new Client({ connectionString: norm(process.env.DIRECT_URL ?? ""), ssl: { rejectUnauthorized: false } });
  await c.connect();
  const rows = (await c.query(`
    SELECT g.id, g.slug, g.name, g.genre, g.is_featured, g.steam_app_id,
           (SELECT COUNT(*)::int FROM servers s WHERE s.game_id = g.id) AS cnt
    FROM games g
  `)).rows;
  let fixedName = 0, fixedSlug = 0, fixedGenre = 0, fixedFeat = 0;
  for (const r of rows) {
    const appid = String(r.steam_app_id ?? "");
    const p = PATCH[appid] ?? {};
    let name = String(p.name ?? r.name ?? "").replace(/тДв/g, "").replace(/\s+/g, " ").trim();
    if (!name) name = "Game " + appid;
    let slug = String(p.slug ?? r.slug ?? "");
    if (!slug || /[^a-z0-9-]/.test(slug)) slug = slugify(name) || ("game-" + appid);
    const genre = p.genre ?? r.genre ?? "sandbox";
    const featured = Number(r.cnt) > 0;
    const sets: string[] = []; const vals: unknown[] = [];
    if (name !== r.name) { sets.push(`name = $${vals.push(name)}`); fixedName++; }
    if (slug !== r.slug) { sets.push(`slug = $${vals.push(slug)}`); fixedSlug++; }
    if (genre !== r.genre) { sets.push(`genre = $${vals.push(genre)}`); fixedGenre++; }
    if (featured !== r.is_featured) { sets.push(`is_featured = $${vals.push(featured)}`); fixedFeat++; }
    if (sets.length) {
      vals.push(r.id);
      try { await c.query(`UPDATE games SET ${sets.join(", ")} WHERE id = $${vals.length}`, vals); }
      catch (e: any) { console.log("SKIP " + slug + ": " + e.message.slice(0, 80)); }
    }
  }
  console.log(`FIXED name=${fixedName} slug=${fixedSlug} genre=${fixedGenre} featured=${fixedFeat}`);
  const bad = await c.query(`SELECT COUNT(*)::int n FROM games WHERE slug IS NULL OR slug = '' OR name LIKE '%тДв%'`);
  const feat = await c.query(`SELECT COUNT(*)::int n FROM games WHERE is_featured = true`);
  console.log(`BAD_ROWS_LEFT=${bad.rows[0].n} FEATURED_WITH_SERVERS=${feat.rows[0].n}`);
  await c.end();
}
main().catch(e => { console.error("FIX_FAIL:", e.message.slice(0, 200)); process.exit(1); });
