import { db } from "../../packages/db/src/client";
import { games, servers } from "../../packages/db/src/schema";
import { eq } from "drizzle-orm";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { steamCover } from "@/lib/steam/cdn";
export const metadata = { title: "Игры - GAMEPORT", description: "Каталог игровых вселенных с реальным онлайном." };
const GENRE_LABEL: Record<string, string> = { survival: "Выживание", fps: "Шутер", mmo: "MMO", sandbox: "Песочница", strategy: "Стратегия", rpg: "RPG" };
type GameRow = { id: string; slug: string; name: string; genre: string; description: string | null; cover: string | null; count: number; online: number };
async function getGames(): Promise<GameRow[]> {
  try {
    const g = await db.select().from(games).orderBy(games.name);
    const s = await db.select().from(servers);
    return g.map((x) => ({ id: x.id, slug: x.slug, name: x.name, genre: x.genre, description: x.description, cover: x.coverImage ?? steamCover(x.steamAppId), count: s.filter((srv) => srv.gameId === x.id).length, online: s.filter((srv) => srv.gameId === x.id).reduce((a, srv) => a + (srv.currentPlayers ?? 0), 0) }));
  } catch { return []; }
}
export default async function GamesPage() {
  const list = await getGames();
  return (
    <div className="mx-auto max-w-[1400px] px-6 py-12">
      <div className="hairline mb-8 flex items-end justify-between pb-4"><div><p className="label mb-2">Каталог</p><h1 className="font-display text-5xl font-bold md:text-6xl">Игровые<br />вселенные</h1></div><p className="label hidden md:block">{list.length} миров / {list.reduce((a, g) => a + g.count, 0)} серверов</p></div>
      {list.length === 0 && <div className="rounded-lg border border-dashed border-[#161A17]/20 p-16 text-center"><p className="font-display text-2xl font-bold">Каталог пуст</p><p className="label mt-2">Запусти pnpm db:seed</p></div>}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
        {list.map((g) => (
          <Link key={g.id} href={`/games/${g.slug}`} className="group relative aspect-[4/3] overflow-hidden rounded-lg border border-[#161A17]/10 bg-[#0E2A1F]">
            {g.cover && <div className="absolute inset-0 bg-cover bg-center transition-transform duration-700 group-hover:scale-105" style={{ backgroundImage: `url(${g.cover})` }} />}
            <div className="absolute inset-0 bg-gradient-to-t from-black via-black/40 to-transparent" />
            <ArrowUpRight className="absolute right-4 top-4 h-5 w-5 text-white/70 transition-transform group-hover:translate-x-1 group-hover:-translate-y-1" />
            <div className="absolute bottom-0 left-0 right-0 p-6"><p className="label mb-2 text-white/60">{GENRE_LABEL[g.genre] ?? g.genre}</p><h2 className="font-display text-3xl font-bold text-white">{g.name}</h2>{g.description && <p className="mt-2 line-clamp-2 text-sm text-white/70">{g.description}</p>}
              <div className="mt-4 flex items-center gap-6 border-t border-white/10 pt-3"><div><p className="font-display text-xl font-bold text-[#C9F24D]">{g.count}</p><p className="label text-white/50">серверов</p></div><div><p className="font-display text-xl font-bold text-[#C9F24D]">{g.online.toLocaleString("ru-RU")}</p><p className="label text-white/50">игроков online</p></div></div>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}