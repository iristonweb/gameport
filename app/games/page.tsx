import { db } from "../../packages/db/src/client";
import { games, servers } from "../../packages/db/src/schema";
import { eq } from "drizzle-orm";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
export const metadata = {
  title: "Игры - GAMEPORT",
  description: "Каталог игровых вселенных: DayZ, Rust, CS2, STALKER 2, 7DTD, ARK, Project Zomboid.",
};
const IMG: Record<string, string> = {
  dayz: "https://images.unsplash.com/photo-1441974231531-c6227da05d13?w=900&q=60&auto=format&fit=crop",
  rust: "https://images.unsplash.com/photo-1504280390367-361c6d9f38f4?w=900&q=60&auto=format&fit=crop",
  cs2: "https://images.unsplash.com/photo-1542751371-adc38448a05e?w=900&q=60&auto=format&fit=crop",
  stalker2: "https://images.unsplash.com/photo-1519501025264-65ba15a82391?w=900&q=60&auto=format&fit=crop",
  "7dtd": "https://images.unsplash.com/photo-1505144808419-1957a94ca61e?w=900&q=60&auto=format&fit=crop",
  ark: "https://images.unsplash.com/photo-1454496522488-7a8e488de8ff?w=900&q=60&auto=format&fit=crop",
  "project-zomboid": "https://images.unsplash.com/photo-1477959858617-67f85cf4f1df?w=900&q=60&auto=format&fit=crop",
};
const GENRE_LABEL: Record<string, string> = {
  survival: "Выживание", fps: "Шутер", mmo: "MMO", sandbox: "Песочница", strategy: "Стратегия", rpg: "RPG",
};
type GameRow = { id: string; slug: string; name: string; genre: string; description: string | null; count: number; online: number };
async function getGames(): Promise<GameRow[]> {
  try {
    const g = await db.select().from(games).orderBy(games.name);
    const s = await db.select().from(servers);
    return g.map((x) => ({
      id: x.id, slug: x.slug, name: x.name, genre: x.genre,
      description: x.description,
      count: s.filter((srv) => srv.gameId === x.id).length,
      online: s.filter((srv) => srv.gameId === x.id).reduce((a, srv) => a + (srv.currentPlayers ?? 0), 0),
    }));
  } catch {
    return [
      { id: "1", slug: "rust", name: "Rust", genre: "survival", description: "Хардкорное выживание с крафтом, рейдами и PvP.", count: 248, online: 12480 },
      { id: "2", slug: "dayz", name: "DayZ", genre: "survival", description: "Выживание в зомби-апокалипсисе на просторах Черноруссии.", count: 127, online: 6340 },
      { id: "3", slug: "cs2", name: "Counter-Strike 2", genre: "fps", description: "Тактический шутер от Valve.", count: 204, online: 4890 },
      { id: "4", slug: "stalker2", name: "S.T.A.L.K.E.R. 2", genre: "survival", description: "Зона отчуждения, аномалии и артефакты.", count: 96, online: 2140 },
      { id: "5", slug: "7dtd", name: "7 Days to Die", genre: "survival", description: "Строительство базы и защита от орд зомби.", count: 84, online: 1680 },
      { id: "6", slug: "ark", name: "ARK: Survival Evolved", genre: "survival", description: "Приручение динозавров и выживание на островах.", count: 62, online: 1240 },
      { id: "7", slug: "project-zomboid", name: "Project Zomboid", genre: "survival", description: "Изометрическое выживание с глубокой механикой.", count: 49, online: 820 },
    ];
  }
}
export default async function GamesPage() {
  const games = await getGames();
  return (
    <div className="mx-auto max-w-[1400px] px-6 py-12">
      <div className="hairline mb-8 flex items-end justify-between pb-4">
        <div>
          <p className="label mb-2">Каталог</p>
          <h1 className="font-display text-5xl font-bold md:text-6xl">Игровые<br />вселенные</h1>
        </div>
        <p className="label hidden md:block">{games.length} миров / {games.reduce((a, g) => a + g.count, 0)} серверов</p>
      </div>
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
        {games.map((g) => (
          <Link
            key={g.id}
            href={`/games/${g.slug}`}
            className="group relative aspect-[4/3] overflow-hidden rounded-lg border border-[#161A17]/10"
          >
            <div
              className="absolute inset-0 bg-cover bg-center transition-transform duration-700 group-hover:scale-105"
              style={{ backgroundImage: `url(${IMG[g.slug] ?? IMG.dayz})` }}
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black via-black/40 to-transparent" />
            <ArrowUpRight className="absolute right-4 top-4 h-5 w-5 text-white/70 transition-transform group-hover:translate-x-1 group-hover:-translate-y-1" />
            <div className="absolute bottom-0 left-0 right-0 p-6">
              <p className="label mb-2 text-white/60">{GENRE_LABEL[g.genre] ?? g.genre}</p>
              <h2 className="font-display text-3xl font-bold text-white">{g.name}</h2>
              {g.description && <p className="mt-2 line-clamp-2 text-sm text-white/70">{g.description}</p>}
              <div className="mt-4 flex items-center gap-6 border-t border-white/10 pt-3">
                <div>
                  <p className="font-display text-xl font-bold text-[#C9F24D]">{g.count}</p>
                  <p className="label text-white/50">серверов</p>
                </div>
                <div>
                  <p className="font-display text-xl font-bold text-[#C9F24D]">{g.online.toLocaleString("ru-RU")}</p>
                  <p className="label text-white/50">игроков online</p>
                </div>
              </div>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}