import { config } from 'dotenv';
config({ path: '.env.local' }); config({ path: '.env' });
import { eq } from 'drizzle-orm';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { db } from './client';
import { games } from './schema';
const CDN = 'https://cdn.cloudflare.steamstatic.com/steam/apps';
const CANDIDATES = ['header.jpg', 'capsule_616x353.jpg', 'library_hero.jpg'];
export async function ensureCover(appId: number): Promise<string | null> {
  const rel = `/covers/${appId}/header.jpg`;
  const file = path.join(process.cwd(), 'public', rel);
  if (existsSync(file)) return rel;
  for (const name of CANDIDATES) {
    try {
      const res = await fetch(`${CDN}/${appId}/${name}`, { signal: AbortSignal.timeout(15000) });
      if (!res.ok) continue;
      const buf = Buffer.from(await res.arrayBuffer());
      if (buf.byteLength < 2048) continue;
      mkdirSync(path.dirname(file), { recursive: true });
      writeFileSync(file, buf);
      return rel;
    } catch { /* next candidate */ }
  }
  return null;
}
async function main() {
  const rows = await db.select().from(games);
  for (const g of rows) {
    if (!g.steamAppId) continue;
    const cover = await ensureCover(g.steamAppId);
    const url = cover ?? `https://cdn.cloudflare.steamstatic.com/steam/apps/${g.steamAppId}/header.jpg`;
    await db.update(games).set({ coverImage: url }).where(eq(games.id, g.id));
    console.log(`cover: ${g.slug} -> ${url}`);
  }
  console.log('covers done');
  process.exit(0);
}
if (process.argv[1] && process.argv[1].includes('covers')) main().catch((e) => { console.error(e); process.exit(1); });