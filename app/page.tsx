import Link from "next/link";
import { ArrowUpRight, Shield, Flame } from "lucide-react";
import { count, desc, eq, sql } from "drizzle-orm";
import { db } from "../packages/db/src/client";
import { games, servers, giveaways } from "../packages/db/src/schema";
import { steamCover } from "@/lib/steam/cdn";
import Reveal from "@/components/motion/Reveal";
import AnimatedNumber from "@/components/motion/AnimatedNumber";
import { existsSync } from "node:fs";
import path from "node:path";

const heroRaster = [".png", ".jpg", ".jpeg", ".webp"].map((e) => "/hero-survival" + e).find((u) => existsSync(path.join(process.cwd(), "public", u.slice(1)))) ?? null;

const MARQUEE = ["RUST", "DAYZ", "COUNTER-STRIKE 2", "S.T.A.L.K.E.R. 2", "7 DAYS TO DIE", "ARK", "PROJECT ZOMBOID", "SQUAD", "VALHEIM", "GARRY'S MOD", "UNTURNED", "CONAN EXILES"];
function pickPerGame<T extends { s: { gameId: string } }>(rows: T[], perGame: number, max: number): T[] { const seen = new Map<string, number>(); const out: T[] = []; for (const r of rows) { const k = r.s.gameId; const n = seen.get(k) ?? 0; if (n >= perGame) continue; seen.set(k, n + 1); out.push(r); if (out.length >= max) break; } return out; }
async function getData() {
  try {
    const [totalRow, playersRow, perGame, gRows, sRows, wRows] = await Promise.all([
      db.select({ n: count() }).from(servers),
      db.select({ s: sql<number>`coalesce(sum(${servers.currentPlayers}), 0)::int` }).from(servers),
      db.select({ gameId: servers.gameId, n: count() }).from(servers).groupBy(servers.gameId),
      db.select().from(games).where(eq(games.isFeatured, true)).limit(4),
      db.select({ s: servers, g: games }).from(servers).leftJoin(games, eq(servers.gameId, games.id)).orderBy(desc(servers.currentPlayers)).limit(60),
      db.select().from(giveaways).where(eq(giveaways.status, "active")).limit(3),
    ]);
    const gm = new Map(perGame.map((r) => [r.gameId, r.n]));
    return {
      games: gRows.map((x) => ({ id: x.id, slug: x.slug, name: x.name, img: x.coverImage ?? steamCover(x.steamAppId), count: gm.get(x.id) ?? 0 })),
      servers: pickPerGame(sRows, 2, 6).map(({ s, g }) => ({ id: s.id, name: s.name, game: (g?.name ?? "Game").toUpperCase(), img: g?.coverImage ?? steamCover(g?.steamAppId), players: s.currentPlayers ?? 0, max: s.maxPlayers ?? 0, online: s.status === "online", ping: s.pingMs })),
      giveaways: wRows.map((x) => ({ id: x.id, title: x.title, prize: x.prize, joined: x.participants ?? 0 })),
      totalPlayers: playersRow[0]?.s ?? 0,
      totalServers: totalRow[0]?.n ?? 0,
    };
  } catch { return { games: [], servers: [], giveaways: [], totalPlayers: 0, totalServers: 0 }; }
}
export default async function Home() {
  const d = await getData();
  return (
    <div className="pt-16">
      <section className="relative overflow-hidden">
        {heroRaster && <div className="absolute inset-0 bg-cover bg-center" style={{ backgroundImage: "url(" + heroRaster + ")" }} />}
        <div className="absolute inset-0 bg-gradient-to-r from-[#0A0A0B] via-[#0A0A0B]/60 to-transparent" />
        <div className="pointer-events-none absolute inset-0" style={{ background: "radial-gradient(60% 50% at 18% 0%, rgba(255,106,0,0.16), transparent 60%), radial-gradient(45% 45% at 60% 95%, rgba(76,195,255,0.05), transparent 60%)" }} />
        <div className="relative mx-auto max-w-[1400px] px-6 pb-14 pt-24">
          <Reveal>
            <p className="label mb-6 flex items-center gap-3 text-[#FF6A00]"><Flame className="h-4 w-4" />Живой мониторинг survival-серверов</p>
            <h1 className="font-display text-5xl font-black leading-[1.02] text-white drop-shadow-[0_4px_24px_rgba(0,0,0,0.8)] md:text-7xl">Найди свою<br /><span className="text-[#FF6A00]">точку сбора.</span></h1>
            <p className="mt-6 max-w-xl text-base text-[#C7CDD6] drop-shadow-[0_2px_12px_rgba(0,0,0,0.9)]">Реальные серверы Rust, DayZ, CS2 и других. Онлайн, пинг и история - без фейков и без подмены данных.</p>
          </Reveal>
          <Reveal delay={120}>
            <div className="mt-10 flex flex-wrap items-end gap-10 border-t border-white/10 pt-8">
              <div><p className="font-display text-4xl font-black text-white"><AnimatedNumber value={d.totalServers} /></p><p className="label mt-1">серверов в каталоге</p></div>
              <div><p className="font-display text-4xl font-black text-[#FF6A00]"><AnimatedNumber value={d.totalPlayers} /></p><p className="label mt-1">игроков онлайн</p></div>
              <Link href="/servers" className="shine ml-auto inline-flex items-center gap-2 rounded-md bg-[#FF6A00] px-6 py-3 text-sm font-bold text-black hover:bg-[#FF8A3D]">Открыть мониторинг <ArrowUpRight className="h-4 w-4" /></Link>
            </div>
          </Reveal>
        </div>
        <div className="marquee relative border-y border-white/10 bg-[#0d0d10]/90 py-3">
          <div className="marquee-track">
            {[0, 1].map((k) => (
              <span key={k} className="font-display text-sm font-bold tracking-widest text-[#6B7280]">
                {MARQUEE.map((m) => <span key={m} className="mx-6">{m} <span className="text-[#FF6A00]">/</span></span>)}
              </span>
            ))}
          </div>
        </div>
      </section>
      <section className="mx-auto max-w-[1400px] px-6 py-14">
        <Reveal><div className="hairline mb-8 flex items-end justify-between pb-4"><div><p className="label mb-2">01 / Выбери мир</p><h2 className="font-display text-4xl font-bold text-white">Игры</h2></div><Link href="/games" className="label hover:text-[#FF6A00]">Все игры</Link></div></Reveal>
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {d.games.map((g, i) => (
            <Reveal key={g.id} delay={i * 80}>
              <Link href={"/games/" + g.slug} className="lift group relative block aspect-[4/3] overflow-hidden rounded-lg border border-white/10 bg-[#121214]">
                {g.img && <div className="absolute inset-0 bg-cover bg-center transition-transform duration-500 group-hover:scale-105" style={{ backgroundImage: "url(" + g.img + ")" }} />}
                <div className="absolute inset-0 bg-gradient-to-t from-black via-black/30 to-transparent" />
                <div className="absolute bottom-0 p-5"><p className="font-display text-2xl font-bold text-white">{g.name}</p><p className="label mt-1 text-[#FF8A3D]">{g.count} серверов</p></div>
              </Link>
            </Reveal>
          ))}
        </div>
      </section>
      <section className="mx-auto max-w-[1400px] px-6 pb-14">
        <Reveal><div className="hairline mb-8 flex items-end justify-between pb-4"><div><p className="label mb-2">02 / На связи</p><h2 className="font-display text-4xl font-bold text-white">Проверенные сигналы</h2></div><p className="label">обновление каждые 5 минут</p></div></Reveal>
        <div className="grid gap-5 lg:grid-cols-2">
          {d.servers.map((s, i) => (
            <Reveal key={s.id} delay={i * 60}>
              <Link href={"/servers/" + s.id} className="lift card-shadow flex overflow-hidden rounded-lg border border-white/10 bg-[#121214]">
                <div className="relative w-2/5 shrink-0 bg-[#17171A]">{s.img && <div className="absolute inset-0 bg-cover bg-center" style={{ backgroundImage: "url(" + s.img + ")" }} />}<div className="absolute inset-0 bg-gradient-to-t from-black/70 to-transparent" /><span className="label absolute bottom-3 left-3 text-white">{s.game}</span></div>
                <div className="flex-1 p-5">
                  <h3 className="font-display truncate text-lg font-bold text-white">{s.name}</h3>
                  <div className="mt-3 flex items-center gap-2 text-xs text-[#9AA3AF]"><span className={"live-dot h-1.5 w-1.5 rounded-full " + (s.online ? "bg-[#34D399] text-[#34D399]" : "bg-[#6B7280] text-[#6B7280]")} />{s.online ? "Онлайн" : "Оффлайн"}</div>
                  <div className="mt-4 grid grid-cols-3 gap-2 border-y border-white/10 py-3 text-sm">
                    <div><p className="label mb-1">Игроки</p><p className="font-semibold text-white">{s.players}/{s.max}</p></div>
                    <div><p className="label mb-1">Пинг</p><p className="font-semibold text-white">{s.ping != null ? s.ping + " мс" : "-"}</p></div>
                    <div><p className="label mb-1">Статус</p><p className="font-semibold text-[#FF6A00]">{s.online ? "Live" : "Down"}</p></div>
                  </div>
                </div>
              </Link>
            </Reveal>
          ))}
        </div>
      </section>
      <section className="mx-auto max-w-[1400px] px-6 pb-20">
        <Reveal>
          <div className="shine relative overflow-hidden rounded-xl border border-[#FF6A00]/30 bg-gradient-to-br from-[#1A1208] to-[#0A0A0B] px-10 py-14 text-center">
            <Shield className="mx-auto mb-4 h-8 w-8 text-[#FF6A00]" />
            <h2 className="font-display text-4xl font-black text-white">GAMEPORT <span className="text-[#FF6A00]">PRO</span></h2>
            <p className="mx-auto mt-3 max-w-lg text-sm text-[#9AA3AF]">Без рекламы, приоритет в мониторинге, значок владельца и скидки в автодонате.</p>
            <Link href="/dashboard/subscriptions" className="mt-8 inline-flex items-center gap-2 rounded-md bg-[#FF6A00] px-6 py-3 text-sm font-bold text-black hover:bg-[#FF8A3D]">Оформить PRO <ArrowUpRight className="h-4 w-4" /></Link>
          </div>
        </Reveal>
      </section>
    </div>
  );
}