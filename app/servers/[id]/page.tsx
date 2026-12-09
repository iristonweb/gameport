import { db } from "../../../packages/db/src/client";
import { servers, games, serverStatusSnapshots } from "../../../packages/db/src/schema";
import { eq, desc, gte, and } from "drizzle-orm";
import { notFound } from "next/navigation";
import OnlineChart, { type Point } from "@/components/servers/OnlineChart";
import ServerActions from "@/components/servers/ServerActions";
import { ArrowLeft, Trophy, Map, Clock, Shield, Activity } from "lucide-react";
import Link from "next/link";
export const metadata = { title: "Сервер - GAMEPORT" };
async function getServer(id: string) {
  const rows = await db.select({ s: servers, g: games }).from(servers).leftJoin(games, eq(servers.gameId, games.id)).where(eq(servers.id, id)).limit(1);
  if (rows.length === 0) return null;
  const snaps = await db.select({ timestamp: serverStatusSnapshots.timestamp, players: serverStatusSnapshots.players }).from(serverStatusSnapshots)
    .where(and(eq(serverStatusSnapshots.serverId, id), gte(serverStatusSnapshots.timestamp, new Date(Date.now() - 24 * 3600000)))).orderBy(desc(serverStatusSnapshots.timestamp)).limit(288);
  const points: Point[] = snaps.reverse().map((p) => ({ t: new Date(p.timestamp).toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" }), players: p.players }));
  const { s, g } = rows[0];
  return { id: s.id, name: s.name, address: s.address, port: s.port, gameName: g?.name ?? "Игра", map: s.map ?? "-", mode: s.gameMode ?? "-", players: s.currentPlayers ?? 0, maxPlayers: s.maxPlayers ?? 0, votes: s.votes ?? 0, online: s.status === "online", vip: !!s.isVip, pingMs: s.pingMs ?? null, description: s.description ?? "Описание сервера пока не добавлено владельцем.", checked: s.updatedAt ? s.updatedAt.toLocaleString("ru-RU") : "ещё не проверялся", points };
}
export default async function ServerPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const s = await getServer(id);
  if (!s) notFound();
  const peak = s.points.length ? Math.max(...s.points.map((p) => p.players)) : 0;
  return (
    <div className="mx-auto max-w-[1400px] px-6 py-10">
      <Link href="/servers" className="label mb-6 inline-flex items-center gap-2 hover:text-[#0E2A1F]"><ArrowLeft className="h-4 w-4" />Назад к мониторингу</Link>
      <div className="hairline mb-8 flex flex-wrap items-end justify-between gap-6 pb-6">
        <div><div className="mb-2 flex items-center gap-2"><span className={`h-2.5 w-2.5 rounded-full ${s.online ? "bg-[#C9F24D]" : "bg-[#6B7268]/40"}`} /><p className="label">{s.gameName.toUpperCase()} · {s.mode}</p></div><h1 className="font-display text-5xl font-bold md:text-6xl">{s.name}</h1><p className="label mt-2">Проверен: {s.checked}</p></div>
        <ServerActions address={s.address} port={s.port} />
      </div>
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
        <div className="rounded-lg border border-[#161A17]/10 bg-white p-6 lg:col-span-2">
          <div className="mb-6 flex items-end justify-between"><div><p className="label mb-1">01 / Активность</p><h2 className="font-display text-2xl font-bold">Онлайн за 24 часа</h2></div><p className="label">Пик: {peak} игроков</p></div>
          <OnlineChart points={s.points} />
        </div>
        <div className="space-y-4">
          <div className="rounded-lg border border-[#161A17]/10 bg-white p-6"><p className="label mb-4">Сигнал</p><div className="space-y-3">
            <Meta icon={<Trophy className="h-4 w-4" />} k="Голоса" v={String(s.votes)} />
            <Meta icon={<Map className="h-4 w-4" />} k="Карта" v={s.map} />
            <Meta icon={<Clock className="h-4 w-4" />} k="Онлайн" v={`${s.players} / ${s.maxPlayers}`} />
            <Meta icon={<Activity className="h-4 w-4" />} k="Задержка" v={s.pingMs != null ? `${s.pingMs} мс` : "-"} />
            <Meta icon={<Shield className="h-4 w-4" />} k="Статус" v={s.vip ? "VIP · Проверен" : "Проверен"} />
          </div></div>
          <div className="rounded-lg border border-[#161A17]/10 bg-white p-6"><p className="label mb-3">Описание</p><p className="text-sm leading-relaxed text-[#6B7268]">{s.description}</p></div>
          <div className="rounded-lg border border-[#0E2A1F]/20 bg-[#0E2A1F] p-6 text-[#F2F1EA]"><p className="label mb-2 text-[#C9F24D]">Автодонат</p><p className="text-sm leading-relaxed text-[#F2F1EA]/70">VIP, киты и транспорт выдаются через RCON сразу после оплаты.</p><Link href="/dashboard/shop" className="mt-4 inline-block rounded-md bg-[#C9F24D] px-4 py-2 text-sm font-bold text-[#0E2A1F]">Открыть магазин</Link></div>
        </div>
      </div>
    </div>
  );
}
function Meta({ icon, k, v }: { icon: React.ReactNode; k: string; v: string }) { return (<div className="flex items-center justify-between border-b border-[#161A17]/8 pb-2 last:border-0"><span className="flex items-center gap-2 text-sm text-[#6B7268]">{icon}{k}</span><span className="font-mono text-sm font-semibold">{v}</span></div>); }