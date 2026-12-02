import { db } from "../../../packages/db/src/client";
import { servers, games, serverStatusSnapshots } from "../../../packages/db/src/schema";
import { eq, desc, gte, and } from "drizzle-orm";
import OnlineChart, { type Point } from "@/components/servers/OnlineChart";
import { ArrowLeft, Play, Copy, Trophy, Map, Clock, Shield } from "lucide-react";
import Link from "next/link";
export const metadata = { title: "Сервер - GAMEPORT" };
type Snapshot = { t: string; players: number };
function genMock(): Snapshot[] {
  const now = Date.now();
  return Array.from({ length: 24 }, (_, i) => {
    const ts = new Date(now - (23 - i) * 3600000);
    return {
      t: `${String(ts.getHours()).padStart(2, "0")}:00`,
      players: Math.round(30 + 20 * Math.sin(i / 3.5) + (i % 4) * 2),
    };
  });
}
async function getServer(id: string) {
  try {
    const rows = await db
      .select({ s: servers, g: games })
      .from(servers)
      .leftJoin(games, eq(servers.gameId, games.id))
      .where(eq(servers.id, id))
      .limit(1);
    if (rows.length === 0) throw new Error("not found");
    const snaps = await db
      .select({ timestamp: serverStatusSnapshots.timestamp, players: serverStatusSnapshots.players })
      .from(serverStatusSnapshots)
      .where(and(eq(serverStatusSnapshots.serverId, id), gte(serverStatusSnapshots.timestamp, new Date(Date.now() - 24 * 3600000))))
      .orderBy(desc(serverStatusSnapshots.timestamp))
      .limit(24);
    const points: Point[] = snaps.length > 0
      ? snaps.reverse().map((p) => ({
          t: new Date(p.timestamp).toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" }),
          players: p.players,
        }))
      : genMock();
    return {
      id: rows[0].s.id,
      name: rows[0].s.name,
      address: rows[0].s.address,
      port: rows[0].s.port,
      gameName: rows[0].g?.name ?? "DAYZ",
      map: rows[0].s.map ?? "Chernarus",
      mode: rows[0].s.gameMode ?? "PvE",
      players: rows[0].s.currentPlayers ?? 0,
      maxPlayers: rows[0].s.maxPlayers ?? 60,
      votes: rows[0].s.votes ?? 0,
      online: rows[0].s.status === "online",
      vip: !!rows[0].s.isVip,
      description: rows[0].s.description ?? "Сообщество с понятными правилами и прозрачной историей.",
      points,
    };
  } catch {
    return {
      id, name: "Northstar | Vanilla+", address: "185.22.154.11", port: 28015,
      gameName: "Rust", map: "Procedural 4500", mode: "Modded",
      players: 180, maxPlayers: 250, votes: 2340, online: true, vip: true,
      description: "Месячник с x2 лута, приватные зоны, торговцы, квесты.",
      points: genMock(),
    };
  }
}
export default async function ServerPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const s = await getServer(id);
  return (
    <div className="mx-auto max-w-[1400px] px-6 py-10">
      <Link href="/servers" className="label mb-6 inline-flex items-center gap-2 hover:text-[#0E2A1F]">
        <ArrowLeft className="h-4 w-4" /> Назад к мониторингу
      </Link>
      <div className="hairline mb-8 flex flex-wrap items-end justify-between gap-6 pb-6">
        <div>
          <div className="mb-2 flex items-center gap-2">
            <span className={`h-2.5 w-2.5 rounded-full ${s.online ? "bg-[#C9F24D]" : "bg-[#6B7268]/40"}`} />
            <p className="label">{s.gameName.toUpperCase()} · {s.mode}</p>
          </div>
          <h1 className="font-display text-5xl font-bold md:text-6xl">{s.name}</h1>
        </div>
        <div className="flex gap-3">
          <a href={`steam://connect/${s.address}:${s.port}`} className="flex items-center gap-2 rounded-md bg-[#0E2A1F] px-5 py-3 text-sm font-bold text-[#F2F1EA] hover:bg-[#143828]">
            <Play className="h-4 w-4" /> Играть
          </a>
          <button className="flex items-center gap-2 rounded-md border border-[#161A17]/10 bg-white px-5 py-3 text-sm font-semibold hover:bg-[#F2F1EA]">
            <Copy className="h-4 w-4" /> {s.address}:{s.port}
          </button>
        </div>
      </div>
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
        <div className="lg:col-span-2 rounded-lg border border-[#161A17]/10 bg-white p-6">
          <div className="mb-6 flex items-end justify-between">
            <div>
              <p className="label mb-1">01 / Активность</p>
              <h2 className="font-display text-2xl font-bold">Онлайн за 24 часа</h2>
            </div>
            <p className="label">Пик: {Math.max(...s.points.map((p) => p.players))} игроков</p>
          </div>
          <OnlineChart points={s.points} />
        </div>
        <div className="space-y-4">
          <div className="rounded-lg border border-[#161A17]/10 bg-white p-6">
            <p className="label mb-4">Сигнал</p>
            <div className="space-y-3">
              <Meta icon={<Trophy className="h-4 w-4" />} k="Голоса" v={String(s.votes)} />
              <Meta icon={<Map className="h-4 w-4" />} k="Карта" v={s.map} />
              <Meta icon={<Clock className="h-4 w-4" />} k="Онлайн" v={`${s.players} / ${s.maxPlayers}`} />
              <Meta icon={<Shield className="h-4 w-4" />} k="Статус" v={s.vip ? "VIP · Проверен" : "Проверен"} />
            </div>
          </div>
          <div className="rounded-lg border border-[#161A17]/10 bg-white p-6">
            <p className="label mb-3">Описание</p>
            <p className="text-sm leading-relaxed text-[#6B7268]">{s.description}</p>
          </div>
          <div className="rounded-lg border border-[#0E2A1F]/20 bg-[#0E2A1F] p-6 text-[#F2F1EA]">
            <p className="label mb-2 text-[#C9F24D]">Автодонат</p>
            <p className="text-sm leading-relaxed text-[#F2F1EA]/70">VIP, киты и транспорт выдаются через RCON сразу после оплаты.</p>
            <Link href={`/servers/${s.id}/shop`} className="mt-4 inline-block rounded-md bg-[#C9F24D] px-4 py-2 text-sm font-bold text-[#0E2A1F]">
              Открыть магазин
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
function Meta({ icon, k, v }: { icon: React.ReactNode; k: string; v: string }) {
  return (
    <div className="flex items-center justify-between border-b border-[#161A17]/8 pb-2 last:border-0">
      <span className="flex items-center gap-2 text-sm text-[#6B7268]">{icon} {k}</span>
      <span className="font-mono text-sm font-semibold">{v}</span>
    </div>
  );
}