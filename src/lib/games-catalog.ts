import { desc, eq, sql } from "drizzle-orm";
import { db } from "../../packages/db/src/client";
import { games, servers } from "../../packages/db/src/schema";
export type GameCard = {
  id: string; slug: string; name: string; description: string | null;
  cover: string | null; genre: string | null; featured: boolean;
  servers: number; players: number;
};
export async function loadGamesCatalog(): Promise<{ rows: GameCard[]; tier: number; error: string | null }> {
  const counts = new Map<string, { servers: number; players: number }>();
  try {
    const agg = await db
      .select({
        gameId: servers.gameId,
        c: sql<number>`count(*)::int`,
        p: sql<number>`coalesce(sum(${servers.currentPlayers}),0)::int`,
      })
      .from(servers)
      .groupBy(servers.gameId);
    for (const a of agg) counts.set(a.gameId, { servers: Number(a.c ?? 0), players: Number(a.p ?? 0) });
  } catch {}
  const attempts: Array<{ tier: number; sel: Record<string, unknown> }> = [
    { tier: 1, sel: { id: games.id, slug: games.slug, name: games.name, description: games.description, cover: games.coverImage, genre: games.genre, featured: games.isFeatured } },
    { tier: 2, sel: { id: games.id, slug: games.slug, name: games.name } },
  ];
  let lastError: string | null = null;
  for (const a of attempts) {
    try {
      const rows = await db.select(a.sel as any).from(games).orderBy(desc(games.isFeatured), games.name).limit(100);
      const mapped: GameCard[] = (rows as any[]).map((r) => {
        const c = counts.get(r.id) ?? { servers: 0, players: 0 };
        return {
          id: r.id, slug: r.slug, name: r.name,
          description: r.description ?? null, cover: r.cover ?? null,
          genre: r.genre ?? null, featured: !!r.featured,
          servers: c.servers, players: c.players,
        };
      });
      mapped.sort((x, y) => y.servers - x.servers || y.players - x.players);
      return { rows: mapped, tier: a.tier, error: null };
    } catch (e: any) {
      lastError = String(e?.message ?? e);
      console.error("[games] tier " + a.tier + " failed: " + lastError);
    }
  }
  return { rows: [], tier: 0, error: lastError };
}