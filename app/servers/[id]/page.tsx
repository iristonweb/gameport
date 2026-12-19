import { notFound } from "next/navigation";
import Link from "next/link";
import { and, desc, eq, gte } from "drizzle-orm";
import { ArrowLeft, Trophy, Map, Clock, Shield, Activity, ShoppingBag } from "lucide-react";
import OnlineChart, { type Point } from "@/components/servers/OnlineChart";
import ServerActions from "@/components/servers/ServerActions";
import ServerVoteButton from "@/components/servers/ServerVoteButton";
import { loadServerSafe } from "@/lib/catalog";
import { db } from "../../../packages/db/src/client";
import { serverStatusSnapshots } from "../../../packages/db/src/schema";
export const metadata = { title: "Сервер - GAMEPORT" };
export const dynamic = "force-dynamic";
export default async function ServerPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { server: s } = await loadServerSafe(id);
  if (!s) notFound();
  let points: Point[] = [];
  try {
    const snaps = await db
      .select({ timestamp: serverStatusSnapshots.timestamp, players: serverStatusSnapshots.players })
      .from(serverStatusSnapshots)
      .where(and(eq(serverStatusSnapshots.serverId, id), gte(serverStatusSnapshots.timestamp, new Date(Date.now() - 24 * 3600000))))
      .orderBy(desc(serverStatusSnapshots.timestamp))
      .limit(288);
    points = snaps.reverse().map((p) => ({
      t: new Date(p.timestamp).toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" }),
      players: p.players,
    }));
  } catch {}
  const peak = points.length ? Math.max(...points.map((p) => p.players)) : 0;
  const pct = s.maxPlayers ? Math.min(100, (s.players / s.maxPlayers) * 100) : 0;
  return (
    <div className="mx-auto max-w-[1400px] px-4 py-10 sm:px-6">
      <Link href="/servers" className="label mb-6 inline-flex min-h-[44px] items-center gap-2 text-[#9AA3AF] transition hover:text-[#FF6A00]">
        <ArrowLeft className="h-4 w-4" />Назад к мониторингу
      </Link>
      <div className="relative mb-8 overflow-hidden rounded-2xl border border-white/10 bg-[#121214]">
        {s.banner ? (
          <img src={s.banner} alt="" className="absolute inset-0 h-full w-full object-cover opacity-35" />
        ) : (
          <div className="absolute inset-0 bg-gradient-to-br from-[#0D1110] via-[#121214] to-[#0D1110]" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-[#0D1110] via-[#0D1110]/70 to-transparent" />
        <div className="relative flex flex-wrap items-end justify-between gap-6 p-6 md:p-8">
          <div className="flex min-w-0 items-center gap-4">
            {s.logo ? (
              <img src={s.logo} alt="" className="h-20 w-20 shrink-0 rounded-xl object-cover ring-1 ring-white/20" />
            ) : (
              <span className="grid h-20 w-20 shrink-0 place-items-center rounded-xl bg-[#16241C] font-display text-3xl font-black text-[#F59E0B] ring-1 ring-white/20">
                {(s.name ?? "S").slice(0, 1).toUpperCase()}
              </span>
            )}
            <div className="min-w-0">
              <div className="mb-2 flex flex-wrap items-center gap-2">
                <span className={`h-2.5 w-2.5 rounded-full ${s.online ? "bg-[#FF6A00]" : "bg-[#6B7268]/40"}`} />
                <p className="label text-[#9AA3AF]">{(s.gameName ?? "Игра").toUpperCase()} · {s.mode}</p>
                {Boolean((s as any).suspect) && (
                <span title="Аномальный онлайн - возможен бот-фарм. Не учитывается в статистике и рейтинге." className="rounded-full bg-[#F59E0B]/15 px-2.5 py-1 text-xs font-black text-[#F59E0B]">
                  боты?
                </span>
              )}
              {s.vip && <span className="rounded-full bg-[#F59E0B]/15 px-2.5 py-1 text-xs font-black text-[#F59E0B]">VIP</span>}
              </div>
              <h1 className="font-display truncate text-4xl font-black text-white md:text-5xl">{s.name ?? "Сервер"}</h1>
              <p className="label mt-2 text-[#6B7268]">Проверен: {s.checked}</p>
            </div>
          </div>
          <ServerActions address={s.address} port={s.port} />
        </div>
      </div>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="rounded-xl border border-white/10 bg-[#121214] p-6 lg:col-span-2">
          <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="label mb-1 text-[#9AA3AF]">01 / Активность</p>
              <h2 className="font-display text-2xl font-black text-white">Онлайн за 24 часа</h2>
            </div>
            <p className="label text-[#6B7268]">Пик: {peak} игроков</p>
          </div>
          <OnlineChart points={points} />
          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            <ServerVoteButton serverId={s.id} />
            <Link href={`/servers/${s.id}/credits-shop`} className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-md border border-[#F59E0B]/40 bg-[#F59E0B]/10 px-5 py-3 text-base font-black text-[#F59E0B] transition hover:bg-[#F59E0B]/20">
              <ShoppingBag className="h-4 w-4" /> Магазин за кредиты
            </Link>
          </div>
        </div>
        <div className="space-y-4">
          <div className="rounded-xl border border-white/10 bg-[#121214] p-6">
            <p className="label mb-4 text-[#9AA3AF]">Сигнал</p>
            <div className="space-y-3">
              <Meta icon={<Trophy className="h-4 w-4" />} k="Голоса" v={String(s.votes)} />
              <Meta icon={<Map className="h-4 w-4" />} k="Карта" v={s.map} />
              <Meta icon={<Clock className="h-4 w-4" />} k="Онлайн" v={`${s.players} / ${s.maxPlayers}`} />
              <Meta icon={<Activity className="h-4 w-4" />} k="Задержка" v={s.pingMs != null ? `${s.pingMs} мс` : "-"} />
              <Meta icon={<Shield className="h-4 w-4" />} k="Статус" v={s.vip ? "VIP · Проверен" : "Проверен"} />
            </div>
            <div className="mt-4 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
              <div className="h-full rounded-full bg-gradient-to-r from-[#FF6A00] to-[#F59E0B]" style={{ width: `${pct}%` }} />
            </div>
          </div>
          <div className="rounded-xl border border-white/10 bg-[#121214] p-6">
            <p className="label mb-3 text-[#9AA3AF]">Описание</p>
            <p className="text-sm leading-relaxed text-[#9AA3AF]">{s.description}</p>
          </div>
          <div className="rounded-xl border border-[#FF6A00]/30 bg-[#0D1110] p-6">
            <p className="label mb-2 text-[#F59E0B]">Автодонат</p>
            <p className="text-sm leading-relaxed text-[white]/70">VIP, киты и транспорт выдаются через RCON сразу после оплаты.</p>
            <Link href={`/servers/${s.id}/shop`} className="mt-4 inline-flex min-h-[44px] items-center rounded-md bg-[#F59E0B] px-4 py-2 text-sm font-bold text-[#0D1110] transition hover:bg-[#d8ff5e]">Открыть магазин</Link>
          </div>
        </div>
      </div>
    </div>
  );
}
function Meta({ icon, k, v }: { icon: React.ReactNode; k: string; v: string }) {
  return (
    <div className="flex items-center justify-between border-b border-white/5 pb-2 last:border-0">
      <span className="flex items-center gap-2 text-sm text-[#9AA3AF]">{icon}{k}</span>
      <span className="font-mono text-sm font-semibold text-white">{v}</span>
    </div>
  );
}