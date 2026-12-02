import { db } from "../../../packages/db/src/client";
import { games, servers } from "../../../packages/db/src/schema";
import { eq, desc } from "drizzle-orm";
import Link from "next/link";
import { ArrowLeft, Users, Server, Trophy, Map } from "lucide-react";
const IMG: Record<string, string> = {
  dayz: "https://images.unsplash.com/photo-1441974231531-c6227da05d13?w=1600&q=70&auto=format&fit=crop",
  rust: "https://images.unsplash.com/photo-1504280390367-361c6d9f38f4?w=1600&q=70&auto=format&fit=crop",
  cs2: "https://images.unsplash.com/photo-1542751371-adc38448a05e?w=1600&q=70&auto=format&fit=crop",
  stalker2: "https://images.unsplash.com/photo-1519501025264-65ba15a82391?w=1600&q=70&auto=format&fit=crop",
  "7dtd": "https://images.unsplash.com/photo-1505144808419-1957a94ca61e?w=1600&q=70&auto=format&fit=crop",
  ark: "https://images.unsplash.com/photo-1454496522488-7a8e488de8ff?w=1600&q=70&auto=format&fit=crop",
  "project-zomboid": "https://images.unsplash.com/photo-1477959858617-67f85cf4f1df?w=1600&q=70&auto=format&fit=crop",
};
const GENRE_LABEL: Record<string, string> = {
  survival: "Выживание", fps: "Шутер", mmo: "MMO", sandbox: "Песочница", strategy: "Стратегия", rpg: "RPG",
};
type GameData = {
  id: string; slug: string; name: string; genre: string; description: string | null;
  servers: Array<{
    id: string; name: string; address: string; port: number;
    players: number; maxPlayers: number; map: string; mode: string;
    votes: number; online: boolean; vip: boolean;
  }>;
};
async function getGame(slug: string): Promise<GameData | null> {
  try {
    const g = await db.select().from(games).where(eq(games.slug, slug)).limit(1);
    if (g.length === 0) return null;
    const s = await db.select().from(servers).where(eq(servers.gameId, g[0].id)).orderBy(desc(servers.votes)).limit(50);
    return {
      ...g[0],
      servers: s.map((x) => ({
        id: x.id, name: x.name, address: x.address, port: x.port,
        players: x.currentPlayers ?? 0, maxPlayers: x.maxPlayers ?? 0,
        map: x.map ?? "-", mode: x.gameMode ?? "-",
        votes: x.votes ?? 0, online: x.status === "online", vip: !!x.isVip,
      })),
    };
  } catch {
    return null;
  }
}
export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const g = await getGame(slug);
  return { title: g ? `${g.name} - GAMEPORT` : "Игра не найдена" };
}
export default async function GamePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const g = await getGame(slug);
  if (!g) {
    return (
      <div className="mx-auto max-w-[1400px] px-6 py-24 text-center">
        <p className="label mb-4">404</p>
        <h1 className="font-display text-5xl font-bold">Мир не найден</h1>
        <Link href="/games" className="label mt-6 inline-flex items-center gap-2 hover:text-[#0E2A1F]">
          <ArrowLeft className="h-4 w-4" /> Вернуться к каталогу
        </Link>
      </div>
    );
  }
  const totalOnline = g.servers.reduce((a, s) => a + s.players, 0);
  const img = IMG[g.slug] ?? IMG.dayz;
  return (
    <div>
      {/* Hero игры */}
      <section className="relative overflow-hidden bg-[#0E2A1F]">
        <div className="absolute inset-0 bg-cover bg-center opacity-30" style={{ backgroundImage: `url(${img})` }} />
        <div className="absolute inset-0 bg-gradient-to-r from-[#0E2A1F] via-[#0E2A1F]/90 to-[#0E2A1F]/30" />
        <div className="relative mx-auto max-w-[1400px] px-6 py-16">
          <Link href="/games" className="label mb-6 inline-flex items-center gap-2 text-[#F2F1EA]/60 hover:text-[#F2F1EA]">
            <ArrowLeft className="h-4 w-4" /> Все игры
          </Link>
          <p className="label mb-3 text-[#C9F24D]">{GENRE_LABEL[g.genre] ?? g.genre}</p>
          <h1 className="font-display text-6xl font-bold text-[#F2F1EA] md:text-7xl">{g.name}</h1>
          {g.description && <p className="mt-4 max-w-2xl text-lg text-[#F2F1EA]/70">{g.description}</p>}
          <div className="mt-10 grid grid-cols-2 gap-6 md:grid-cols-4">
            <Stat icon={<Server className="h-5 w-5 text-[#C9F24D]" />} value={String(g.servers.length)} label="Серверов" />
            <Stat icon={<Users className="h-5 w-5 text-[#C9F24D]" />} value={totalOnline.toLocaleString("ru-RU")} label="Игроков online" />
            <Stat icon={<Trophy className="h-5 w-5 text-[#C9F24D]" />} value={String(Math.max(...g.servers.map((s) => s.votes), 0))} label="Топ голосов" />
            <Stat icon={<Map className="h-5 w-5 text-[#C9F24D]" />} value={String(new Set(g.servers.map((s) => s.map)).size)} label="Карт" />
          </div>
        </div>
      </section>
      {/* Серверы игры */}
      <section className="mx-auto max-w-[1400px] px-6 py-12">
        <div className="hairline mb-6 flex items-end justify-between pb-4">
          <div>
            <p className="label mb-2">01 / Серверы</p>
            <h2 className="font-display text-3xl font-bold">Активные сообщества {g.name}</h2>
          </div>
          <p className="label">{g.servers.length} серверов</p>
        </div>
        <div className="grid grid-cols-1 gap-4">
          {g.servers.map((s) => (
            <Link
              key={s.id}
              href={`/servers/${s.id}`}
              className="card-shadow flex items-center gap-6 rounded-lg border border-[#161A17]/10 bg-white p-5 transition-colors hover:bg-[#F2F1EA]/60"
            >
              <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${s.online ? "bg-[#C9F24D]" : "bg-[#6B7268]/40"}`} />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <h3 className="font-display truncate text-lg font-bold">{s.name}</h3>
                  {s.vip && <span className="rounded bg-[#C9F24D] px-1.5 py-0.5 text-[10px] font-bold text-[#0E2A1F]">VIP</span>}
                </div>
                <p className="label mt-0.5">{s.map} · {s.mode}</p>
              </div>
              <div className="w-32 shrink-0">
                <p className="font-mono text-sm font-semibold">{s.players}<span className="text-[#6B7268]">/{s.maxPlayers}</span></p>
                <div className="mt-1 h-1 w-full rounded-full bg-[#161A17]/10">
                  <div className="h-full rounded-full bg-[#0E2A1F]" style={{ width: `${s.maxPlayers ? (s.players / s.maxPlayers) * 100 : 0}%` }} />
                </div>
              </div>
              <div className="hidden w-24 shrink-0 text-right md:block">
                <p className="label">Рейтинг</p>
                <p className="font-mono text-sm font-bold">{s.votes}</p>
              </div>
              <div className="hidden w-32 shrink-0 font-mono text-xs text-[#6B7268] lg:block">
                {s.address}:{s.port}
              </div>
            </Link>
          ))}
          {g.servers.length === 0 && (
            <div className="rounded-lg border border-dashed border-[#161A17]/20 p-16 text-center">
              <p className="font-display text-2xl font-bold">Пока нет сигналов</p>
              <p className="label mt-2">Первые серверы появятся скоро</p>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
function Stat({ icon, value, label }: { icon: React.ReactNode; value: string; label: string }) {
  return (
    <div>
      <div className="flex items-center gap-2">{icon}<span className="font-display text-3xl font-bold text-[#F2F1EA]">{value}</span></div>
      <p className="label mt-1 text-[#F2F1EA]/50">{label}</p>
    </div>
  );
}