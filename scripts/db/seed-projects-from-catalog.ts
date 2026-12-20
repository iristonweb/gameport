import { config } from "dotenv"; config({ path: ".env.local" });
import { Client } from "pg";
function norm(v: string) {
  const i = v.indexOf("?");
  if (i < 0) return v;
  const b = v.slice(0, i);
  const p = v.slice(i + 1).split("&").filter(x => x && !/^sslmode=/i.test(x));
  return p.length ? b + "?" + p.join("&") : b;
}
const KNOWN_BRANDS = [
  "WARBANDITS.GG",
  "WARBANDITS",
  "RUSTAFIED.COM",
  "RUSTAFIED",
  "SURVIVORS.GG",
  "SURVIVORS",
  "MIRAGE",
  "ATLAS",
  "RUST ROOM",
  "PIPEPUNCH",
  "CYANIDE",
  "KINGDOM",
  "ARGENTUM",
  "EXILED",
  "TADST",
  "TUNA",
  "ZBANS",
  "DAYZFOREVER",
  "BLACKOUT",
  "RASSVET",
  "TERRITORY",
];
const KNOWN_SET = new Set(KNOWN_BRANDS.map(x => x.toUpperCase()));
const BAD_EXPLICIT_SLUGS = new Set([
  "discord-gg",
  "discord",
  "magic",
  "public",
  "server",
  "community",
  "clan",
  "team",
  "youtube",
  "twitch",
  "telegram",
  "vk",
  "reddit-com",
  "facepunch",
  "rustburg-gg",
  "pbsgameteam-com",
]);
const BAD_EXPLICIT_NAMES = new Set([
  "DISCORD.GG",
  "DISCORD",
  "MAGIC",
  "PUBLIC",
  "SERVER",
  "COMMUNITY",
  "CLAN",
  "TEAM",
  "YOUTUBE",
  "TWITCH",
  "TELEGRAM",
  "VK",
  "REDDIT.COM",
  "REDDIT",
  "FACEPUNCH",
  "VALVE",
  "BOHEMIA",
  "STEAM",
  "RUSTBURG.GG",
  "PBSGAMETEAM.COM",
]);
const SOCIAL_OR_VENDOR_DOMAINS = new Set([
  "discord.gg",
  "discord.com",
  "discordapp.com",
  "t.me",
  "telegram.me",
  "vk.com",
  "youtube.com",
  "youtu.be",
  "twitch.tv",
  "tiktok.com",
  "instagram.com",
  "facebook.com",
  "x.com",
  "twitter.com",
  "reddit.com",
  "redd.it",
  "steamcommunity.com",
  "steampowered.com",
  "facepunch.com",
  "valvesoftware.com",
  "bohemiainteractive.com",
]);
const GENERIC_WORDS = new Set([
  "MAGIC",
  "PUBLIC",
  "SERVER",
  "COMMUNITY",
  "CLAN",
  "TEAM",
  "RP",
  "RPG",
  "PVE",
  "PVP",
  "VANILLA",
  "WIPE",
  "OFFICIAL",
  "BEST",
  "TOP",
  "NEW",
]);
const VENDOR_PREFIXES = [
  "DISCORD",
  "REDDIT",
  "FACEPUNCH",
  "VALVE",
  "BOHEMIA",
  "STEAM",
  "TWITCH",
  "YOUTUBE",
  "TELEGRAM",
  "INSTAGRAM",
  "FACEBOOK",
  "TWITTER",
];
function slugify(value: string) {
  return String(value)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 70);
}
function isBadBrand(brand: string): boolean {
  const u = brand.toUpperCase();
  const d = brand.toLowerCase();
  if (BAD_EXPLICIT_NAMES.has(u)) return true;
  if (GENERIC_WORDS.has(u)) return true;
  if (SOCIAL_OR_VENDOR_DOMAINS.has(d)) return true;
  return VENDOR_PREFIXES.some(p => u === p || u.startsWith(p + "."));
}
function brandOf(name: string): string | null {
  const upper = String(name || "").toUpperCase();
  for (const brand of KNOWN_BRANDS) {
    if (upper.includes(brand)) {
      const normalized = brand.toUpperCase();
      return isBadBrand(normalized) ? null : normalized;
    }
  }
  const domainMatch = String(name || "").match(
    /([A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.(?:gg|com|ru|net|org|io|club|fun|space|cloud|co|me|tv))/i
  );
  if (domainMatch) {
    const domain = domainMatch[1].toLowerCase();
    if (SOCIAL_OR_VENDOR_DOMAINS.has(domain)) return null;
    const upperDomain = domainMatch[1].toUpperCase();
    return isBadBrand(upperDomain) ? null : upperDomain;
  }
  return null;
}
async function main() {
  const c = new Client({
    connectionString: norm(process.env.DIRECT_URL ?? ""),
    ssl: { rejectUnauthorized: false },
  });
  await c.connect();
  // 1. Repair: удаляем мусорные сети и отвязываем серверы.
  const badSlugs = Array.from(BAD_EXPLICIT_SLUGS);
  const badNames = Array.from(BAD_EXPLICIT_NAMES);
  const unlink = await c.query(`
    DELETE FROM servers s
    USING projects p
    WHERE s.project_id = p.id
      AND (
        lower(p.slug) = ANY($1::text[])
        OR upper(p.name) = ANY($2::text[])
        OR p.name ILIKE '%DISCORD%'
        OR p.name ILIKE '%REDDIT%'
        OR p.name ILIKE '%FACEPUNCH%'
        OR p.name ILIKE '%TWITCH%'
        OR p.name ILIKE '%YOUTUBE%'
        OR p.name ILIKE '%TELEGRAM%'
      )
  `, [badSlugs, badNames]);
  const delProjects = await c.query(`
    DELETE FROM projects
    WHERE
      lower(slug) = ANY($1::text[])
      OR upper(name) = ANY($2::text[])
      OR name ILIKE '%DISCORD%'
      OR name ILIKE '%REDDIT%'
      OR name ILIKE '%FACEPUNCH%'
      OR name ILIKE '%TWITCH%'
      OR name ILIKE '%YOUTUBE%'
      OR name ILIKE '%TELEGRAM%'
  `, [badSlugs, badNames]);
  console.log(`REPAIR unlinked_servers=${unlink.rowCount} deleted_projects=${delProjects.rowCount}`);
  // 2. Берём только честные живые серверы.
  const rows = (await c.query(`
    SELECT s.id::text AS id, s.name, s.current_players, g.name AS game_name
    FROM servers s
    JOIN games g ON g.id = s.game_id
    WHERE s.status = 'online'
      AND NOT COALESCE(s.players_suspect, false)
      AND COALESCE(s.current_players, 0) > 0
    ORDER BY s.current_players DESC
    LIMIT 2000
  `)).rows;
  const groups = new Map<string, { ids: string[]; players: number; games: Set<string> }>();
  for (const r of rows) {
    const brand = brandOf(String(r.name ?? ""));
    if (!brand || isBadBrand(brand)) continue;
    const g = groups.get(brand) ?? { ids: [], players: 0, games: new Set<string>() };
    g.ids.push(String(r.id));
    g.players += Number(r.current_players ?? 0);
    g.games.add(String(r.game_name ?? "Игра"));
    groups.set(brand, g);
  }
  // 3. Пороги:
  //    - известные комьюнити-бренды: минимум 2 сервера и 20 игроков;
  //    - доменные сети: минимум 3 сервера и 50 игроков.
  const eligible = [...groups.entries()]
    .filter(([brand, g]) => {
      if (isBadBrand(brand)) return false;
      const known = KNOWN_SET.has(brand.toUpperCase());
      const minServers = known ? 2 : 3;
      const minPlayers = known ? 20 : 50;
      return g.ids.length >= minServers && g.players >= minPlayers;
    })
    .sort((a, b) => b[1].players - a[1].players)
    .slice(0, 12);
  const owner = (await c.query(`
    SELECT id FROM users WHERE role = 'owner' ORDER BY created_at LIMIT 1
  `)).rows[0]?.id ?? null;
  let created = 0;
  let updated = 0;
  let linked = 0;
  for (const [brand, g] of eligible) {
    const slug = slugify(brand);
    if (!slug) continue;
    const isDomain = /\.[a-z]{2,}$/i.test(brand);
    const website = isDomain ? "https://" + brand.toLowerCase() : null;
    const description = `Сеть ${brand}. Серверов в мониторинге: ${g.ids.length}. Игроков онлайн: ${g.players}. Игры: ${[...g.games].join(", ")}.`;
    const verified = g.ids.length >= 3;
    const existing = (await c.query(`SELECT id FROM projects WHERE slug = $1 LIMIT 1`, [slug])).rows[0];
    let projectId: string | null = null;
    if (existing?.id) {
      projectId = String(existing.id);
      await c.query(`
        UPDATE projects
        SET name = $2,
            description = $3,
            website = COALESCE($4, website),
            owner_id = COALESCE($5, owner_id),
            is_verified = $6
        WHERE id = $1::uuid
      `, [projectId, brand, description, website, owner, verified]);
      updated++;
    } else {
      const ins = await c.query(`
        INSERT INTO projects (slug, name, description, logo, website, discord, vk, owner_id, is_verified, created_at)
        VALUES ($1, $2, $3, NULL, $4, NULL, NULL, $5, $6, now())
        RETURNING id
      `, [slug, brand, description, website, owner, verified]);
      projectId = ins.rows[0]?.id ? String(ins.rows[0].id) : null;
      created++;
    }
    if (!projectId) continue;
    const upd = await c.query(`
      UPDATE servers
      SET project_id = $1::uuid
      WHERE id = ANY($2::uuid[])
        AND NOT COALESCE(players_suspect, false)
    `, [projectId, g.ids]);
    linked += Number(upd.rowCount ?? 0);
    console.log(`PROJECT ${brand}: servers=${g.ids.length} players=${g.players} linked=${upd.rowCount}`);
  }
  const totals = await c.query(`SELECT COUNT(*)::int AS projects FROM projects`);
  const linkedTotals = await c.query(`SELECT COUNT(*)::int AS servers FROM servers WHERE project_id IS NOT NULL`);
  const badLeft = await c.query(`
    SELECT COUNT(*)::int AS n
    FROM projects
    WHERE lower(slug) = ANY($1::text[])
       OR upper(name) = ANY($2::text[])
       OR name ILIKE '%DISCORD%'
       OR name ILIKE '%REDDIT%'
       OR name ILIKE '%FACEPUNCH%'
  `, [badSlugs, badNames]);
  const low = await c.query(`
    SELECT p.slug, p.name, COUNT(s.id)::int AS server_count
    FROM projects p
    LEFT JOIN servers s ON s.project_id = p.id
    GROUP BY p.id
    HAVING COUNT(s.id) < 2
    ORDER BY COUNT(s.id) ASC
    LIMIT 20
  `);
  console.log(`SEED_RESULT created=${created} updated=${updated} linked=${linked}`);
  console.log(`PROJECTS_TOTAL=${totals.rows[0].projects} SERVERS_WITH_PROJECT=${linkedTotals.rows[0].servers} BAD_LEFT=${badLeft.rows[0].n}`);
  console.log(`LOW_PROJECTS=${JSON.stringify(low.rows)}`);
  await c.end();
}
main().catch(e => {
  console.error("SEED_PROJECTS_FAIL:", e.message.slice(0, 240));
  process.exit(1);
});