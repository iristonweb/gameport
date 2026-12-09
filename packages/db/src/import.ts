import { config } from 'dotenv';
config({ path: '.env.local' }); config({ path: '.env' });
import { z } from 'zod';
import { eq, and, inArray, sql } from 'drizzle-orm';
import pLimit from 'p-limit';
import { isIP } from 'node:net';
import { resolve4 } from 'node:dns/promises';
import ipaddr from 'ipaddr.js';
import { GameDig } from 'gamedig';
import { db } from './client';
import { games, servers } from './schema';
import { ensureCover } from './covers';
const KEY = process.env.AUTH_STEAM_API_KEY;
if (!KEY) { console.error('AUTH_STEAM_API_KEY is not set. Get it: https://steamcommunity.com/dev/apikey then add to .env.local and run: pnpm db:import'); process.exit(1); }
const CATALOG: Record<string, { appId: number; type: string | null }> = {
  rust: { appId: 252490, type: 'rust' }, dayz: { appId: 221100, type: 'dayz' },
  cs2: { appId: 730, type: 'cs2' }, '7dtd': { appId: 251570, type: '7d2d' },
  ark: { appId: 346110, type: 'arkse' }, 'project-zomboid': { appId: 108600, type: 'projectzomboid' },
  stalker2: { appId: 1643320, type: null },
};
const PER_GAME = Number(process.env.IMPORT_PER_GAME ?? 40);
const SEED_IPS = ['185.71.66.95','185.71.66.96','185.71.66.97','185.71.66.100','185.71.66.101','185.71.66.102','185.71.66.120','185.71.66.121','185.71.66.150','185.71.66.151','45.12.212.50','45.12.212.51','45.12.212.52','45.12.212.80','45.12.212.81','45.12.212.100','45.12.212.101','45.12.212.120','45.12.212.121','185.22.154.10','185.22.154.11','185.22.154.12','185.22.154.20','185.22.154.21','185.22.154.22'];
const Listed = z.object({ addr: z.string(), gameport: z.number(), name: z.string(), appid: z.number(), players: z.number(), max_players: z.number(), map: z.string().optional(), gametype: z.string().optional() });
const ListResp = z.object({ response: z.object({ servers: z.array(Listed).optional() }).optional() });
async function publicIp(host: string): Promise<string | null> {
  try { const c = isIP(host) ? [host] : await resolve4(host); for (const ip of c) if (ipaddr.parse(ip).range() === 'unicast') return ip; return null; } catch { return null; }
}
async function getList(appId: number) {
  const u = new URL('https://api.steampowered.com/IGameServersService/GetServerList/v1/');
  u.searchParams.set('key', KEY!); u.searchParams.set('filter', `\\appid\\${appId}`); u.searchParams.set('limit', '10000');
  const res = await fetch(u, { signal: AbortSignal.timeout(30000), cache: 'no-store' });
  if (!res.ok) throw new Error(`Steam API ${res.status}`);
  return ListResp.parse(await res.json()).response?.servers ?? [];
}
async function main() {
  console.log('import: removing fake seed servers...');
  await db.delete(servers).where(inArray(servers.address, SEED_IPS));
  const gameRows = await db.select().from(games);
  const limit = pLimit(8);
  let total = 0;
  for (const g of gameRows) {
    const cat = CATALOG[g.slug];
    if (!cat || !cat.type) { console.log(`skip ${g.slug} (no A2S)`); continue; }
    if (g.steamAppId) { const c = await ensureCover(g.steamAppId); if (c) await db.update(games).set({ coverImage: c }).where(eq(games.id, g.id)); }
    let list; try { list = await getList(cat.appId); } catch (e) { console.error(`list ${g.slug} failed:`, (e as Error).message); continue; }
    const byAddr = new Map(list.map((s) => [`${s.addr}:${s.gameport}`, s]));
    const top = [...byAddr.values()].filter((s) => s.players > 0 && s.name.trim()).sort((a, b) => b.players - a.players).slice(0, PER_GAME);
    console.log(`${g.slug}: steam=${list.length} import=${top.length}`);
    const rows = await Promise.all(top.map((s) => limit(async () => {
      const host = s.addr.slice(0, s.addr.lastIndexOf(':'));
      const ip = await publicIp(host); if (!ip) return null;
      const tags = (s.gametype ?? '').split(',').map((t) => t.trim()).filter((t) => t && t.length < 24).slice(0, 6);
      const base = { gameId: g.id, name: s.name.trim().slice(0, 120), address: host, port: s.gameport, queryPort: null as number | null, map: s.map ?? null, gameMode: tags[0] ?? null, tags, currentPlayers: s.players, maxPlayers: s.max_players, status: 'online' as 'online' | 'offline' | 'maintenance', pingMs: null as number | null, votes: 0, isVip: false };
      try {
        const st = await GameDig.query({ type: cat.type!, host: ip, port: s.gameport, maxRetries: 0, socketTimeout: 4000, attemptTimeout: 8000 });
        base.currentPlayers = Number(st.numplayers) || s.players; base.maxPlayers = Number(st.maxplayers) || s.max_players;
        base.map = st.map ?? base.map; base.pingMs = st.ping != null ? Math.round(st.ping) : null; base.queryPort = st.queryPort ?? null;
      } catch { base.status = 'offline'; base.pingMs = null; }
      return base;
    })));
    const valid = rows.filter((r): r is NonNullable<typeof r> => r !== null);
    if (valid.length) {
      await db.insert(servers).values(valid).onConflictDoUpdate({
        target: [servers.address, servers.port],
        set: { name: sql`excluded.name`, currentPlayers: sql`excluded.current_players`, maxPlayers: sql`excluded.max_players`, map: sql`excluded.map`, tags: sql`excluded.tags`, gameMode: sql`excluded.game_mode`, status: sql`excluded.status`, pingMs: sql`excluded.ping_ms`, queryPort: sql`excluded.query_port`, updatedAt: new Date() },
      });
      total += valid.length;
    }
  }
  console.log(`import done: ${total} real servers upserted`);
  process.exit(0);
}
main().catch((e) => { console.error(e); process.exit(1); });