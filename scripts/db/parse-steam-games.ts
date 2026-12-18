import { config } from "dotenv"; config({ path: ".env.local" });
import { Client } from "pg";
import https from "node:https";
function norm(v: string) {
  const i = v.indexOf("?"); if (i < 0) return v;
  const b = v.slice(0, i); const p = v.slice(i + 1).split("&").filter(x => x && !/^sslmode=/i.test(x));
  return p.length ? b + "?" + p.join("&") : b;
}
function getJson(url: string): Promise<any> {
  return new Promise((resolve, reject) => {
    https.get(url, (res) => {
      if (res.statusCode !== 200) { reject(new Error(`HTTP ${res.statusCode}`)); return; }
      let data = "";
      res.on("data", (chunk) => data += chunk);
      res.on("end", () => {
        try { resolve(JSON.parse(data)); } catch (e) { reject(e); }
      });
    }).on("error", reject);
  });
}
async function main() {
  const apiKey = process.env.AUTH_STEAM_API_KEY ?? "";
  // appdetails публичный, ключ не обязателен
  const url = norm(process.env.DIRECT_URL ?? process.env.DATABASE_URL ?? "");
  const c = new Client({ connectionString: url, ssl: { rejectUnauthorized: false } });
  await c.connect();
  console.log("\n=== ПАРСИНГ ТОП ИГР ИЗ STEAM ===");
  // Список популярных survival/fps/action игр
  const popularApps = [
    730, 570, 440, 10, 252490, 221100, 346110, 251570, 108600, 4000,
    304930, 892970, 440900, 513710, 1604030, 1203620, 1623730, 242760,
    1326470, 962130, 648800, 264710, 602960, 244850, 232090, 222880,
    418460, 35450, 736220, 362890, 22200, 224260, 225840, 4920, 322330,
    211820, 632360, 548430, 629760, 1824220, 686810, 107410, 550, 240,
    393380, 578080, 1172470, 230410, 236390, 386180, 1167630, 105600,
    427520, 526870, 289070, 1085660, 1091500, 1172470, 1174180, 1245620,
    1326470, 1366800, 1551360, 1623730, 1665460, 1938090, 1966720, 227300,
    239140, 252490, 261550, 282440, 291550, 301520, 304930, 322170, 322330,
    346110, 359550, 361280, 374320, 381210, 393380, 400080, 413150, 418460,
    427520, 433850, 440900, 457140, 460920, 489830, 504230, 513710, 526870,
    548430, 553850, 578080, 602960, 613100, 629760, 632360, 646570, 648800,
    686810, 736220, 761620, 776850, 816350, 892970, 917720, 962130, 1025490,
    1046930, 1056000, 1085660, 1091500, 1145350, 1167630, 1172470, 1174180,
    1203620, 1222670, 1245620, 1326470, 1366800, 1551360, 1604030, 1623730,
    1665460, 1824220, 1938090, 1966720
  ];
  const unique = [...new Set(popularApps)].slice(0, 100);
  console.log(`Парсим ${unique.length} игр из Steam...`);
  let added = 0, updated = 0, skipped = 0;
  for (const appId of unique) {
    try {
      const details = await getJson(`https://store.steampowered.com/api/appdetails?appids=${appId}`);
      const data = details[appId];
      if (!data || !data.success || data.data.type !== "game") { skipped++; continue; }
      const name = data.data.name;
      const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 50);
      const genres = data.data.genres?.map((g: any) => g.description).join(", ") || "";
      const coverImage = data.data.header_image || "";
      const isFeatured = ["survival", "action", "fps"].some(g => genres.toLowerCase().includes(g));
      const gl = genres.toLowerCase();
      const genreEnum = gl.includes("survival") ? "survival" : (gl.includes("fps") || gl.includes("shooter") || gl.includes("action")) ? "fps" : gl.includes("rpg") ? "rpg" : gl.includes("strategy") ? "strategy" : gl.includes("massively") ? "mmo" : "sandbox";
      const existing = await c.query(`SELECT id FROM games WHERE steam_app_id = $1`, [appId]);
      if (existing.rows.length === 0) {
        await c.query(`
          INSERT INTO games (name, slug, steam_app_id, genre, cover_image, is_featured, created_at, updated_at)
          VALUES ($1, $2, $3, $4, $5, $6, now(), now())
        `, [name, slug, appId, genreEnum, coverImage, isFeatured]);
        added++;
        console.log(`✅ Добавлена: ${name} (appid: ${appId})`);
      } else {
        await c.query(`
          UPDATE games SET name = $1, genre = $2, cover_image = $3, is_featured = $4, updated_at = now()
          WHERE steam_app_id = $5
        `, [name, genreEnum, coverImage, isFeatured, appId]);
        updated++;
      }
      await new Promise(r => setTimeout(r, 200)); // rate limit
    } catch (e: any) {
      console.log(`❌ Ошибка appid ${appId}: ${e.message}`);
      skipped++;
    }
  }
  console.log(`\n=== ИТОГ ===`);
  console.log(`Добавлено: ${added}`);
  console.log(`Обновлено: ${updated}`);
  console.log(`Пропущено: ${skipped}`);
  const final = await c.query(`SELECT COUNT(*)::int AS c FROM games`);
  console.log(`Всего игр в БД: ${final.rows[0].c}`);
  await c.end();
}
main().catch(e => { console.error("ОШИБКА:", e.message); process.exit(1); });

