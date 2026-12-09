import Link from "next/link";
import { ArrowUpRight, Star, Check, Heart, Users, Shield } from "lucide-react";
import { db } from "../packages/db/src/client";
import { games, servers, giveaways } from "../packages/db/src/schema";
import { desc, eq } from "drizzle-orm";
import { steamCover } from "@/lib/steam/cdn";
type GameCard = { id: string; slug: string; name: string; count: number; img: string | null };
type ServerCard = { id: string; name: string; mode: string; game: string; img: string | null; verified: boolean; players: number; maxPlayers: number; online: boolean; pingMs: number | null; votes: number; map: string; checked: string };
type GiveawayCard = { id: string; title: string; prize: string; ends: string; joined: number };
async function getData() {
  try {
    const [gRows, sRows, wRows] = await Promise.all([
      db.select().from(games).where(eq(games.isFeatured, true)).limit(8),
      db.select({ s: servers, g: games }).from(servers).leftJoin(games, eq(servers.gameId, games.id)).orderBy(desc(servers.currentPlayers), desc(servers.votes)).limit(60),
      db.select().from(giveaways).where(eq(giveaways.status, "active")).limit(3),
    ]);
    const gameCards: GameCard[] = gRows.map((g) => ({ id: g.id, slug: g.slug, name: g.name, count: sRows.filter((x) => x.s.gameId === g.id).length, img: g.coverImage ?? steamCover(g.steamAppId) }));
    const serverCards: ServerCard[] = sRows.slice(0, 6).map(({ s, g }) => ({
      id: s.id, name: s.name, mode: s.gameMode ?? "Vanilla", game: (g?.name ?? "Игра").toUpperCase(),
      img: g?.coverImage ?? steamCover(g?.steamAppId), verified: !!s.isVip,
      players: s.currentPlayers ?? 0, maxPlayers: s.maxPlayers ?? 0, online: s.status === "online",
      pingMs: s.pingMs ?? null, votes: s.votes ?? 0, map: s.map ?? "-",
      checked: s.updatedAt ? `Проверено ${s.updatedAt.toLocaleString("ru-RU", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })}` : "Ещё не проверялся",
    }));
    const giveawayCards: GiveawayCard[] = wRows.map((w) => ({ id: w.id, title: w.title, prize: w.prize, ends: new Date(w.endDate).toLocaleDateString("ru-RU"), joined: w.participants ?? 0 }));
    const totalPlayers = sRows.reduce((a, x) => a + (x.s.currentPlayers ?? 0), 0);
    return { gameCards, serverCards, giveawayCards, totalPlayers, totalServers: sRows.length, dbError: false };
  } catch {
    return { gameCards: [], serverCards: [], giveawayCards: [], totalPlayers: 0, totalServers: 0, dbError: true };
  }
}
export default async function HomePage() {
  const d = await getData();
  return (
    <div>
      <section className="relative overflow-hidden bg-[#0E2A1F]">
        <div className="absolute inset-0 bg-cover bg-center" style={{ backgroundImage: "url(/hero.jpg)" }} />
        <div className="relative mx-auto flex max-w-[1400px] flex-col justify-end px-6 pb-10 pt-24 md:min-h-[520px]">
          <p className="label mb-6 flex items-center gap-3 text-[#C9F24D] drop-shadow-md"><span className="h-px w-10 bg-[#C9F24D]" />Не просто список серверов</p>
          <h1 className="font-display text-6xl font-bold leading-[0.95] text-[#F2F1EA] md:text-8xl drop-shadow-2xl">Найди свою<br /><span className="text-[#C9F24D]">точку сбора.</span></h1>
          <p className="mt-8 max-w-xl text-base leading-relaxed text-[#F2F1EA]/90 drop-shadow-lg">Сообщества с понятными правилами и прозрачной историей. Выбирай мир по ощущениям - мы покажем, что за ним стоит.</p>
          <div className="mt-12 flex flex-wrap items-end justify-between gap-8 border-t border-white/10 pt-8">
            <div className="flex items-baseline gap-3"><span className="font-display text-4xl font-bold text-[#F2F1EA]">{d.totalServers.toLocaleString("ru-RU")}</span><span className="label text-[#F2F1EA]/50">серверов · {d.totalPlayers.toLocaleString("ru-RU")} игроков онлайн</span></div>
            <div className="text-right"><p className="label text-[#C9F24D]">Сигнал получен</p><p className="mt-1 font-mono text-sm text-[#F2F1EA]/60">RU / 55°45'</p></div>
          </div>
        </div>
        <p className="border-t border-white/10 bg-[#0E2A1F] px-6 py-3 text-center text-xs text-[#F2F1EA]/40">Онлайн, доступность и задержка обновляются по ответам игровых серверов каждые 5 минут.</p>
      </section>
      <section className="mx-auto max-w-[1400px] px-6 py-16">
        <div className="hairline mb-8 flex items-end justify-between pb-4"><div><p className="label mb-2">01 / Выбери мир</p><h2 className="font-display text-4xl font-bold md:text-5xl">Сообщества по играм</h2></div><p className="label hidden md:block">Каталог / {d.totalServers} серверов</p></div>
        {d.gameCards.length === 0 && <p className="label">Каталог игр пуст - запусти pnpm db:seed</p>}
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {d.gameCards.slice(0, 4).map((g) => (
            <Link key={g.id} href={`/games/${g.slug}`} className="group relative aspect-[4/3] overflow-hidden rounded-lg bg-[#0E2A1F]">
              {g.img && <div className="absolute inset-0 bg-cover bg-center transition-transform duration-500 group-hover:scale-105" style={{ backgroundImage: `url(${g.img})` }} />}
              <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
              <ArrowUpRight className="absolute right-4 top-4 h-5 w-5 text-white/70" />
              <div className="absolute bottom-0 left-0 right-0 p-5"><p className="font-display text-2xl font-bold text-white">{g.name}</p><p className="label mt-1 text-white/60">{g.count} серверов</p></div>
            </Link>
          ))}
        </div>
      </section>
      <section className="mx-auto max-w-[1400px] px-6 pb-16">
        <div className="hairline mb-6 flex items-end justify-between pb-4"><div><p className="label mb-2">02 / На связи</p><h2 className="font-display text-4xl font-bold md:text-5xl">Проверенные сигналы</h2><p className="mt-2 text-sm text-[#6B7268]">Сортировка по активности - живые игроки сейчас.</p></div><Link href="/servers" className="label hidden items-center gap-1 text-[#0E2A1F] hover:underline md:flex">Весь мониторинг <ArrowUpRight className="h-4 w-4" /></Link></div>
        {d.dbError && <p className="label mb-4 text-[#B45309]">БД недоступна - данные не показаны (без подмены).</p>}
        {!d.dbError && d.serverCards.length === 0 && <div className="rounded-lg border border-dashed border-[#161A17]/20 p-16 text-center"><p className="font-display text-2xl font-bold">Каталог наполняется</p><p className="label mt-2">Запусти pnpm db:import - реальные серверы появятся здесь</p></div>}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {d.serverCards.map((s) => (
            <Link key={s.id} href={`/servers/${s.id}`} className="card-shadow flex overflow-hidden rounded-lg border border-[#161A17]/10 bg-white transition-transform hover:-translate-y-0.5">
              <div className="relative w-2/5 shrink-0 bg-[#0E2A1F]">
                {s.img && <div className="absolute inset-0 bg-cover bg-center" style={{ backgroundImage: `url(${s.img})` }} />}
                <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
                <span className="absolute bottom-3 left-3 label text-white">{s.game}</span>
              </div>
              <div className="flex-1 p-5">
                <div className="flex items-start justify-between"><div><h3 className="font-display text-xl font-bold">{s.name}</h3><p className="mt-0.5 text-xs text-[#6B7268]">{s.mode} · {s.map}</p></div><Heart className="h-5 w-5 text-[#161A17]/20" /></div>
                <div className="mt-3 flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-xs text-[#6B7268]"><span className={`h-1.5 w-1.5 rounded-full ${s.online ? "bg-[#C9F24D]" : "bg-[#6B7268]/40"}`} />{s.online ? "Онлайн" : "Оффлайн"}</span>
                  {s.verified && <span className="flex items-center gap-1 text-xs font-semibold text-[#0E2A1F]"><Check className="h-3.5 w-3.5 rounded-full bg-[#C9F24D] p-0.5 text-[#0E2A1F]" />ПРОВЕРЕН</span>}
                </div>
                <div className="mt-4 grid grid-cols-3 gap-2 border-y border-[#161A17]/10 py-3">
                  <div><p className="label mb-1 text-[10px]">Игроки</p><p className="text-sm font-semibold">{s.players} / {s.maxPlayers}</p></div>
                  <div><p className="label mb-1 text-[10px]">Доступность</p><p className="text-sm font-semibold">{s.online ? "Доступен" : "Нет ответа"}</p></div>
                  <div><p className="label mb-1 text-[10px]">Задержка</p><p className="text-sm font-semibold">{s.pingMs != null ? `${s.pingMs} мс` : "-"}</p></div>
                </div>
                <div className="mt-3 flex items-center justify-between text-xs text-[#6B7268]"><span className="flex items-center gap-1"><Star className="h-3.5 w-3.5" />{s.votes} голосов</span><span>{s.checked}</span></div>
              </div>
            </Link>
          ))}
        </div>
      </section>
      {d.giveawayCards.length > 0 && (
        <section className="mx-auto max-w-[1400px] px-6 pb-20">
          <div className="hairline mb-8 flex items-end justify-between pb-4"><div><p className="label mb-2">03 / Добыча</p><h2 className="font-display text-4xl font-bold md:text-5xl">Активные розыгрыши</h2></div><Link href="/giveaways" className="label flex items-center gap-1 text-[#0E2A1F] hover:underline">Все розыгрыши <ArrowUpRight className="h-4 w-4" /></Link></div>
          <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
            {d.giveawayCards.map((g) => (
              <Link key={g.id} href="/giveaways" className="card-shadow rounded-lg border border-[#161A17]/10 bg-white p-5 transition-transform hover:-translate-y-0.5">
                <div className="flex items-center justify-between"><span className="label">до {g.ends}</span><span className="flex items-center gap-1 text-xs text-[#6B7268]"><Users className="h-3.5 w-3.5" />{g.joined}</span></div>
                <h3 className="font-display mt-3 text-xl font-bold">{g.title}</h3><p className="mt-1 text-sm text-[#6B7268]">{g.prize}</p>
              </Link>
            ))}
          </div>
        </section>
      )}
      <section className="mx-auto max-w-[1400px] px-6 pb-20">
        <div className="relative overflow-hidden rounded-xl bg-[#0E2A1F] px-10 py-14 text-center text-[#F2F1EA]">
          <Shield className="mx-auto mb-4 h-8 w-8 text-[#C9F24D]" />
          <h2 className="font-display text-4xl font-bold">GAMEPORT <span className="text-[#C9F24D]">PRO</span></h2>
          <p className="mx-auto mt-3 max-w-lg text-sm text-[#F2F1EA]/60">Без рекламы, приоритет в мониторинге, значок владельца и скидки в автодонате.</p>
          <Link href="/dashboard/subscriptions" className="mt-8 inline-flex items-center gap-2 rounded-md bg-[#C9F24D] px-6 py-3 text-sm font-bold text-[#0E2A1F] hover:bg-[#F2F1EA]">Оформить PRO от 299 ₽/мес <ArrowUpRight className="h-4 w-4" /></Link>
        </div>
      </section>
    </div>
  );
}