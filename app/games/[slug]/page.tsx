export const dynamic = "force-dynamic";
import { db } from "../../../packages/db/src/client";
import { games, servers } from "../../../packages/db/src/schema";
import { eq, desc } from "drizzle-orm";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Users, Server, Trophy, Map } from "lucide-react";
import { steamCover } from "@/lib/steam/cdn";
const GENRE_LABEL: Record<string, string> = { survival: "Выживание", fps: "Шутер", mmo: "MMO", sandbox: "Песочница", strategy: "Стратегия", rpg: "RPG" };
async function getGame(slug: string) {
  const g = await db.select().from(games).where(eq(games.slug, slug)).limit(1);
  if (g.length === 0) return null;
  const s = await db.select().from(servers).where(eq(servers.gameId, g[0].id)).orderBy(desc(servers.currentPlayers), desc(servers.votes)).limit(100);
  return { ...g[0], servers: s };
}
export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) { const { slug } = await params; const g = await getGame(slug); return { title: g ? `${g.name} - GAMEPORT` : "Игра не найдена" }; }
export default async function GamePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const g = await getGame(slug);
  if (!g) notFound();
  const totalOnline = g.servers.reduce((a, s) => a + (s.currentPlayers ?? 0), 0);
  const img = g.coverImage ?? steamCover(g.steamAppId);
  return (
    <div>
      <section className="relative overflow-hidden bg-[#0D1110]">
        {img && <div className="absolute inset-0 bg-cover bg-center opacity-30" style={{ backgroundImage: `url(${img})` }} />}
        <div className="absolute inset-0 bg-gradient-to-r from-[#0D1110] via-[#0D1110]/90 to-[#0D1110]/30" />
        <div className="relative mx-auto max-w-[1400px] px-6 py-16">
          <Link href="/games" className="label mb-6 inline-flex items-center gap-2 text-[white]/60 hover:text-[white]"><ArrowLeft className="h-4 w-4" />Все игры</Link>
          <p className="label mb-3 text-[#F59E0B]">{GENRE_LABEL[g.genre] ?? g.genre}</p>
          <h1 className="font-display text-6xl font-bold text-[white] md:text-7xl">{g.name}</h1>
          {g.description && <p className="mt-4 max-w-2xl text-lg text-[white]/70">{g.description}</p>}
          <div className="mt-10 grid grid-cols-2 gap-6 md:grid-cols-4">
            <Stat icon={<Server className="h-5 w-5 text-[#F59E0B]" />} value={String(g.servers.length)} label="Серверов" />
            <Stat icon={<Users className="h-5 w-5 text-[#F59E0B]" />} value={totalOnline.toLocaleString("ru-RU")} label="Игроков online" />
            <Stat icon={<Trophy className="h-5 w-5 text-[#F59E0B]" />} value={String(g.servers.reduce((a, s) => Math.max(a, s.votes ?? 0), 0))} label="Топ голосов" />
            <Stat icon={<Map className="h-5 w-5 text-[#F59E0B]" />} value={String(new Set(g.servers.map((s) => s.map)).size)} label="Карт" />
          </div>
        </div>
      </section>
      <section className="mx-auto max-w-[1400px] px-6 py-12">
        <div className="hairline mb-6 flex items-end justify-between pb-4"><div><p className="label mb-2">01 / Серверы</p><h2 className="font-display text-3xl font-bold">Активные сообщества {g.name}</h2></div><p className="label">{g.servers.length} серверов · по активности</p></div>
        <div className="grid grid-cols-1 gap-4">
          {g.servers.map((s) => (
            <Link key={s.id} href={`/servers/${s.id}`} className="card-shadow flex items-center gap-6 rounded-lg border border-[white]/10 bg-white p-5 hover:bg-[white]/60">
              <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${s.status === "online" ? "bg-[#F59E0B]" : "bg-[#6B7268]/40"}`} />
              <div className="min-w-0 flex-1"><div className="flex items-center gap-2"><h3 className="font-display truncate text-lg font-bold">{s.name}</h3>{s.isVip && <span className="rounded bg-[#F59E0B] px-1.5 py-0.5 text-[10px] font-bold text-[#0D1110]">VIP</span>}</div><p className="label mt-0.5">{s.map ?? "-"} · {s.gameMode ?? "-"}</p></div>
              <div className="w-32 shrink-0"><p className="font-mono text-sm font-semibold">{s.currentPlayers ?? 0}<span className="text-[#6B7268]">/{s.maxPlayers ?? 0}</span></p><div className="mt-1 h-1 w-full rounded-full bg-[white]/10"><div className="h-full rounded-full bg-[#0D1110]" style={{ width: `${s.maxPlayers ? ((s.currentPlayers ?? 0) / s.maxPlayers) * 100 : 0}%` }} /></div></div>
              <div className="hidden w-24 shrink-0 text-right md:block"><p className="label">Голоса</p><p className="font-mono text-sm font-bold">{s.votes ?? 0}</p></div>
              <div className="hidden w-32 shrink-0 font-mono text-xs text-[#6B7268] lg:block">{s.address}:{s.port}</div>
            </Link>
          ))}
          {g.servers.length === 0 && <div className="rounded-lg border border-dashed border-[white]/20 p-16 text-center"><p className="font-display text-2xl font-bold">Пока нет сигналов</p><p className="label mt-2">Запусти pnpm db:import</p></div>}
        </div>
      </section>
    </div>
  );
}
function Stat({ icon, value, label }: { icon: React.ReactNode; value: string; label: string }) { return (<div><div className="flex items-center gap-2">{icon}<span className="font-display text-3xl font-bold text-[white]">{value}</span></div><p className="label mt-1 text-[white]/50">{label}</p></div>); }