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
  "FACEPUNCH",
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
const SOCIAL_DOMAINS = new Set([
  "discord.gg",
  "discord.com",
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
]);
const BAD_PROJECT_NAMES = new Set([
  "DISCORD.GG",
  "DISCORD",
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
  "YOUTUBE",
  "TWITCH",
  "TELEGRAM",
  "VK",
]);
function slugify(value: string) {
  return String(value)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 70);
}
function brandOf(name: string): string | null {
  const upper = String(name || "").toUpperCase();
  for (const brand of KNOWN_BRANDS) {
    if (upper.includes(brand)) return brand;
  }
  const domainMatch = String(name || "").match(/([A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.(?:gg|com|ru|net|org|io|club|fun|space|cloud))/i);
  if (domainMatch) {
    const domain = domainMatch[1].toLowerCase();
    if (!SOCIAL_DOMAINS.has(domain)) return domainMatch[1].toUpperCase();
  }
  return null;
}
async function main() {
  const c = new Client({
    connectionString: norm(process.env.DIRECT_URL ?? ""),
    ssl: { rejectUnauthorized: false },
  });
  await c.connect();
  // Repair: удаляем мусорные сети, которые мог создать старый heuristic-seed.
  const delServers = await c.query(`
    DELETE FROM servers s
    USING projects p
    WHERE s.project_id = p.id
      AND (
        lower(p.slug) IN ('discord-gg', 'discord', 'magic', 'public', 'server', 'community', 'clan', 'team', 'youtube', 'twitch', 'telegram', 'vk')
        OR upper(p.name) IN ('DISCORD.GG', 'DISCORD', 'MAGIC', 'PUBLIC', 'SERVER', 'COMMUNITY', 'CLAN', 'TEAM', 'YOUTUBE', 'TWITCH', 'TELEGRAM', 'VK')
        OR p.name ILIKE 'DISCORD%'
      )
  `);
  const delProjects = await c.query(`
    DELETE FROM projects
    WHERE
      lower(slug) IN ('discord-gg', 'discord', 'magic', 'public', 'server', 'community', 'clan', 'team', 'youtube', 'twitch', 'telegram', 'vk')
      OR upper(name) IN ('DISCORD.GG', 'DISCORD', 'MAGIC', 'PUBLIC', 'SERVER', 'COMMUNITY', 'CLAN', 'TEAM', 'YOUTUBE', 'TWITCH', 'TELEGRAM', 'VK')
      OR name ILIKE 'DISCORD%'
  `);
  console.log(`REPAIR unlinked_servers=${delServers.rowCount} deleted_projects=${delProjects.rowCount}`);
  const rows = (await c.query(`
    SELECT s.id::text AS id, s.name, s.current_players, g.name AS game_name
    FROM servers s
    JOIN games g ON g.id = s.game_id
    WHERE s.status = 'online'
      AND NOT s.players_suspect
      AND COALESCE(s.current_players, 0) > 0
    ORDER BY s.current_players DESC
    LIMIT 2000
  `)).rows;
  const groups = new Map<string, { ids: string[]; players: number; games: Set<string> }>();
  for (const r of rows) {
    const brand = brandOf(String(r.name ?? ""));
    if (!brand || BAD_PROJECT_NAMES.has(brand.toUpperCase())) continue;
    const g = groups.get(brand) ?? { ids: [], players: 0, games: new Set<string>() };
    g.ids.push(String(r.id));
    g.players += Number(r.current_players ?? 0);
    g.games.add(String(r.game_name ?? "Игра"));
    groups.set(brand, g);
  }
  const eligible = [...groups.entries()]
    .filter(([, g]) => g.ids.length >= 2 && g.players >= 20)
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
        AND NOT players_suspect
    `, [projectId, g.ids]);
    linked += Number(upd.rowCount ?? 0);
    console.log(`PROJECT ${brand}: servers=${g.ids.length} players=${g.players} linked=${upd.rowCount}`);
  }
  const totals = await c.query(`SELECT COUNT(*)::int AS projects FROM projects`);
  const linkedTotals = await c.query(`SELECT COUNT(*)::int AS servers FROM servers WHERE project_id IS NOT NULL`);
  const badLeft = await c.query(`
    SELECT COUNT(*)::int AS n FROM projects
    WHERE lower(slug) IN ('discord-gg','magic') OR name ILIKE 'DISCORD%' OR upper(name) = 'MAGIC'
  `);
  console.log(`SEED_RESULT created=${created} updated=${updated} linked=${linked}`);
  console.log(`PROJECTS_TOTAL=${totals.rows[0].projects} SERVERS_WITH_PROJECT=${linkedTotals.rows[0].servers} BAD_LEFT=${badLeft.rows[0].n}`);
  await c.end();
}
main().catch(e => {
  console.error("SEED_PROJECTS_FAIL:", e.message.slice(0, 240));
  process.exit(1);
});