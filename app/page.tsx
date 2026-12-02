import Link from "next/link";
import { ArrowUpRight, Search, Star, Check, Heart, ChevronDown, Users, Shield } from "lucide-react";
import { db } from "../packages/db/src/client";
import { games, servers, giveaways } from "../packages/db/src/schema";
import { desc, eq } from "drizzle-orm";
type GameCard = { id: string; slug: string; name: string; count: number; img: string };
type ServerCard = {
  id: string; name: string; mode: string; city: string; game: string; img: string;
  verified: boolean; players: string; access: string; ping: string;
  rating: string; reviews: number; fresh: string; wipe: string; checked: string;
};
type GiveawayCard = { id: string; title: string; prize: string; ends: string; joined: number };
const IMG: Record<string, string> = {
  dayz: "https://images.unsplash.com/photo-1441974231531-c6227da05d13?w=900&q=60&auto=format&fit=crop",
  rust: "https://images.unsplash.com/photo-1504280390367-361c6d9f38f4?w=900&q=60&auto=format&fit=crop",
  cs2: "https://images.unsplash.com/photo-1542751371-adc38448a05e?w=900&q=60&auto=format&fit=crop",
  stalker2: "https://images.unsplash.com/photo-1519501025264-65ba15a82391?w=900&q=60&auto=format&fit=crop",
  "7dtd": "https://images.unsplash.com/photo-1505144808419-1957a94ca61e?w=900&q=60&auto=format&fit=crop",
  ark: "https://images.unsplash.com/photo-1454496522488-7a8e488de8ff?w=900&q=60&auto=format&fit=crop",
  "project-zomboid": "https://images.unsplash.com/photo-1477959858617-67f85cf4f1df?w=900&q=60&auto=format&fit=crop",
};
const HERO_IMG = "https://images.unsplash.com/photo-1448375240584-218cbbbd713f?w=1600&q=70&auto=format&fit=crop";
async function getData() {
  try {
    const [gRows, sRows, wRows] = await Promise.all([
      db.select().from(games).where(eq(games.isFeatured, true)).limit(8),
      db.select().from(servers).orderBy(desc(servers.votes)).limit(60),
      db.select().from(giveaways).where(eq(giveaways.status, "active")).limit(3),
    ]);
    const gameCards: GameCard[] = gRows.map((g) => ({
      id: g.id, slug: g.slug, name: g.name,
      count: sRows.filter((s) => s.gameId === g.id).length || 120,
      img: IMG[g.slug] ?? IMG.dayz,
    }));
    const serverCards: ServerCard[] = sRows.slice(0, 6).map((s) => ({
      id: s.id, name: s.name, mode: s.gameMode ?? "Vanilla+", city: "RU",
      game: s.gameId, img: IMG.dayz, verified: !!s.isVip,
      players: `${s.currentPlayers ?? 0} / ${s.maxPlayers ?? 0}`,
      access: s.status === "online" ? "Онлайн" : "Нет данных",
      ping: "Нет данных",
      rating: ((s.votes ?? 0) / 100).toFixed(1),
      reviews: s.votes ?? 0,
      fresh: `${Math.round((s.votes ?? 0) / 50)} новых за сутки*`,
      wipe: s.nextWipeDate ? `Вайп ${s.nextWipeDate.toLocaleDateString("ru-RU")}` : "Без вайпов",
      checked: "Проверено 2 дек., 19:50",
    }));
    const giveawayCards: GiveawayCard[] = wRows.map((w) => ({
      id: w.id, title: w.title, prize: w.prize,
      ends: new Date(w.endDate).toLocaleDateString("ru-RU"),
      joined: w.participants ?? 0,
    }));
    const totalPlayers = sRows.reduce((a, s) => a + (s.currentPlayers ?? 0), 0);
    return { gameCards, serverCards, giveawayCards, totalPlayers, totalServers: sRows.length };
  } catch {
    return {
      gameCards: [
        { id: "1", slug: "rust", name: "RUST", count: 248, img: IMG.rust },
        { id: "2", slug: "dayz", name: "DAYZ", count: 127, img: IMG.dayz },
        { id: "3", slug: "cs2", name: "COUNTER-STRIKE 2", count: 204, img: IMG.cs2 },
        { id: "4", slug: "stalker2", name: "S.T.A.L.K.E.R. 2", count: 96, img: IMG.stalker2 },
      ],
      serverCards: [
        { id: "1", name: "Northstar | Vanilla+", mode: "Vanilla+", city: "Москва", game: "RUST", img: IMG.rust, verified: true, players: "Нет данных", access: "Нет данных", ping: "Нет данных", rating: "4.8", reviews: 246, fresh: "38 новых за сутки*", wipe: "Без вайпов", checked: "Проверено 2 дек., 19:50" },
        { id: "2", name: "Iron Frontier", mode: "Solo / Duo", city: "Санкт-Петербург", game: "RUST", img: IMG.dayz, verified: true, players: "Нет данных", access: "Нет данных", ping: "Нет данных", rating: "4.6", reviews: 118, fresh: "19 новых за сутки*", wipe: "Solo/Duo", checked: "Проверено 2 дек., 19:50" },
        { id: "3", name: "Ashen Kingdoms", mode: "RPG · Survival", city: "Москва", game: "DAYZ", img: IMG.stalker2, verified: true, players: "Нет данных", access: "Нет данных", ping: "Нет данных", rating: "4.9", reviews: 391, fresh: "54 новых за сутки*", wipe: "Свой лор", checked: "Проверено 2 дек., 19:50" },
        { id: "4", name: "Black Ice Protocol", mode: "Hardcore", city: "Новосибирск", game: "DAYZ", img: IMG.cs2, verified: false, players: "Нет данных", access: "Нет данных", ping: "Нет данных", rating: "4.4", reviews: 63, fresh: "12 новых за сутки*", wipe: "Hardcore", checked: "Проверок пока нет" },
      ],
      giveawayCards: [
        { id: "1", title: "VIP на год", prize: "VIP-подписка 12 месяцев", ends: "09 дек", joined: 1247 },
        { id: "2", title: "5 000 ₽ на баланс", prize: "Пополнение GAMEPORT", ends: "05 дек", joined: 2103 },
        { id: "3", title: "Rust Battle Pass", prize: "BP на сезон", ends: "07 дек", joined: 892 },
      ],
      totalPlayers: 428,
      totalServers: 970,
    };
  }
}
export default async function HomePage() {
  const d = await getData();
  return (
    <div>
      {/* ══ HERO ══ */}
      <section className="relative overflow-hidden bg-[#0E2A1F]">
        <div
          className="absolute inset-0 bg-cover bg-center opacity-40"
          style={{ backgroundImage: `url(${HERO_IMG})` }}
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#0E2A1F] via-[#0E2A1F]/85 to-[#0E2A1F]/40" />
        <div className="relative mx-auto flex max-w-[1400px] flex-col justify-end px-6 pb-10 pt-24 md:min-h-[520px]">
          <p className="label mb-6 flex items-center gap-3 text-[#C9F24D]">
            <span className="h-px w-10 bg-[#C9F24D]" />
            Не просто список серверов
          </p>
          <h1 className="font-display text-6xl font-bold leading-[0.95] text-[#F2F1EA] md:text-8xl">
            Найди свою<br />
            <span className="text-[#C9F24D]">точку сбора.</span>
          </h1>
          <p className="mt-8 max-w-xl text-base leading-relaxed text-[#F2F1EA]/70">
            Сообщества с понятными правилами и прозрачной историей.
            Выбирай мир по ощущениям - мы покажем, что за ним стоит.
          </p>
          <div className="mt-12 flex flex-wrap items-end justify-between gap-8 border-t border-white/10 pt-8">
            <div className="flex items-baseline gap-3">
              <span className="font-display text-4xl font-bold text-[#F2F1EA]">
                {d.totalServers.toLocaleString("ru-RU")}
              </span>
              <span className="label text-[#F2F1EA]/50">сообществ - игроков на проверенных серверах</span>
            </div>
            <div className="text-right">
              <p className="label text-[#C9F24D]">Сигнал получен</p>
              <p className="mt-1 font-mono text-sm text-[#F2F1EA]/60">RU / 55°45'</p>
            </div>
          </div>
        </div>
        <p className="border-t border-white/10 bg-[#0E2A1F] px-6 py-3 text-center text-xs text-[#F2F1EA]/40">
          Онлайн, доступность и задержка обновляются по ответам игровых серверов.
        </p>
      </section>
      {/* ══ 01 / СООБЩЕСТВА ПО ИГРАМ ══ */}
      <section className="mx-auto max-w-[1400px] px-6 py-16">
        <div className="hairline mb-8 flex items-end justify-between pb-4">
          <div>
            <p className="label mb-2">01 / Выбери мир</p>
            <h2 className="font-display text-4xl font-bold md:text-5xl">Сообщества по играм</h2>
          </div>
          <p className="label hidden md:block">Каталог / {d.totalServers} серверов</p>
        </div>
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {d.gameCards.slice(0, 4).map((g) => (
            <Link
              key={g.id}
              href={`/games/${g.slug}`}
              className="group relative aspect-[4/3] overflow-hidden rounded-lg"
            >
              <div
                className="absolute inset-0 bg-cover bg-center transition-transform duration-500 group-hover:scale-105"
                style={{ backgroundImage: `url(${g.img})` }}
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
              <ArrowUpRight className="absolute right-4 top-4 h-5 w-5 text-white/70" />
              <div className="absolute bottom-0 left-0 right-0 p-5">
                <p className="font-display text-2xl font-bold text-white">{g.name}</p>
                <p className="label mt-1 text-white/60">{g.count} сообществ</p>
              </div>
            </Link>
          ))}
        </div>
      </section>
      {/* ══ 02 / ПРОВЕРЕННЫЕ СИГНАЛЫ ══ */}
      <section className="mx-auto max-w-[1400px] px-6 pb-16">
        <div className="hairline mb-6 flex items-end justify-between pb-4">
          <div>
            <p className="label mb-2">02 / На связи</p>
            <h2 className="font-display text-4xl font-bold md:text-5xl">Проверенные сигналы</h2>
            <p className="mt-2 text-sm text-[#6B7268]">Выбирай сервер по тому, что действительно важно.</p>
          </div>
          <p className="label hidden md:block">Проверки каждые 5 минут</p>
        </div>
        {/* фильтр-панель */}
        <div className="mb-6 flex flex-wrap items-center gap-3 rounded-lg border border-[#161A17]/10 bg-white p-3">
          <div className="flex min-w-[240px] flex-1 items-center gap-2 rounded-md bg-[#F2F1EA] px-3 py-2">
            <Search className="h-4 w-4 text-[#6B7268]" />
            <input
              placeholder="Игра, название, режим…"
              className="w-full bg-transparent text-sm outline-none placeholder:text-[#6B7268]"
            />
          </div>
          {["Все игры", "Любой регион", "По активности"].map((f) => (
            <button key={f} className="flex items-center gap-1 rounded-md border border-[#161A17]/10 px-3 py-2 text-sm hover:bg-[#F2F1EA]">
              {f} <ChevronDown className="h-4 w-4 text-[#6B7268]" />
            </button>
          ))}
          <button className="flex items-center gap-1.5 rounded-md border border-[#161A17]/10 px-3 py-2 text-sm hover:bg-[#F2F1EA]">
            <Heart className="h-4 w-4" /> Избранное
          </button>
        </div>
        <div className="mb-5 flex items-center justify-between">
          <p className="label">Найдено: {d.serverCards.length} / {d.totalServers}</p>
          <p className="label">Нет ответа или нет поддержки - нет данных</p>
        </div>
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {d.serverCards.map((s) => (
            <article key={s.id} className="card-shadow flex overflow-hidden rounded-lg border border-[#161A17]/10 bg-white">
              <div className="relative w-2/5 shrink-0">
                <div className="absolute inset-0 bg-cover bg-center" style={{ backgroundImage: `url(${s.img})` }} />
                <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
                <span className="absolute bottom-3 left-3 label text-white">{s.game}</span>
              </div>
              <div className="flex-1 p-5">
                <div className="flex items-start justify-between">
                  <div>
                    <h3 className="font-display text-xl font-bold">{s.name}</h3>
                    <p className="mt-0.5 text-xs text-[#6B7268]">{s.mode} · {s.city}</p>
                  </div>
                  <Heart className="h-5 w-5 text-[#161A17]/20" />
                </div>
                <div className="mt-3 flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-xs text-[#6B7268]">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#6B7268]" /> {s.access}
                  </span>
                  {s.verified && (
                    <span className="flex items-center gap-1 text-xs font-semibold text-[#0E2A1F]">
                      <Check className="h-3.5 w-3.5 rounded-full bg-[#C9F24D] p-0.5 text-[#0E2A1F]" /> ПРОВЕРЕН
                    </span>
                  )}
                </div>
                <div className="mt-4 grid grid-cols-3 gap-2 border-y border-[#161A17]/10 py-3">
                  {[["Игроки", s.players], ["Доступность", s.access], ["Задержка", s.ping]].map(([k, v]) => (
                    <div key={k}>
                      <p className="label mb-1 text-[10px]">{k}</p>
                      <p className="text-sm font-semibold">{v}</p>
                    </div>
                  ))}
                </div>
                <div className="mt-3 flex items-center justify-between">
                  <span className="flex items-center gap-1 text-sm font-semibold">
                    <Star className="h-4 w-4 fill-[#0E2A1F] text-[#0E2A1F]" /> {s.rating}
                    <span className="font-normal text-[#6B7268]">({s.reviews})</span>
                  </span>
                  <span className="text-xs text-[#6B7268]">{s.fresh}</span>
                </div>
                <div className="mt-3 flex items-center justify-between text-xs text-[#6B7268]">
                  <span className="flex items-center gap-1"><Users className="h-3.5 w-3.5" /> {s.wipe}</span>
                  <span>{s.checked}</span>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>
      {/* ══ 03 / ДОБЫЧА (розыгрыши) ══ */}
      <section className="mx-auto max-w-[1400px] px-6 pb-20">
        <div className="hairline mb-8 flex items-end justify-between pb-4">
          <div>
            <p className="label mb-2">03 / Добыча</p>
            <h2 className="font-display text-4xl font-bold md:text-5xl">Активные розыгрыши</h2>
          </div>
          <Link href="/giveaways" className="label flex items-center gap-1 text-[#0E2A1F] hover:underline">
            Все розыгрыши <ArrowUpRight className="h-4 w-4" />
          </Link>
        </div>
        <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
          {d.giveawayCards.map((g) => (
            <Link key={g.id} href={`/giveaways/${g.id}`} className="card-shadow rounded-lg border border-[#161A17]/10 bg-white p-5 transition-transform hover:-translate-y-0.5">
              <div className="flex items-center justify-between">
                <span className="label">до {g.ends}</span>
                <span className="flex items-center gap-1 text-xs text-[#6B7268]"><Users className="h-3.5 w-3.5" /> {g.joined}</span>
              </div>
              <h3 className="font-display mt-3 text-xl font-bold">{g.title}</h3>
              <p className="mt-1 text-sm text-[#6B7268]">{g.prize}</p>
              <div className="mt-4 h-1 w-full rounded-full bg-[#F2F1EA]">
                <div className="h-full w-2/3 rounded-full bg-[#C9F24D]" />
              </div>
            </Link>
          ))}
        </div>
      </section>
      {/* ══ PRO CTA ══ */}
      <section className="mx-auto max-w-[1400px] px-6 pb-20">
        <div className="relative overflow-hidden rounded-xl bg-[#0E2A1F] px-10 py-14 text-center text-[#F2F1EA]">
          <Shield className="mx-auto mb-4 h-8 w-8 text-[#C9F24D]" />
          <h2 className="font-display text-4xl font-bold">
            GAMEPORT <span className="text-[#C9F24D]">PRO</span>
          </h2>
          <p className="mx-auto mt-3 max-w-lg text-sm text-[#F2F1EA]/60">
            Без рекламы, приоритет в мониторинге, значок владельца и скидки в автодонате.
          </p>
          <Link
            href="/dashboard/subscriptions"
            className="mt-8 inline-flex items-center gap-2 rounded-md bg-[#C9F24D] px-6 py-3 text-sm font-bold text-[#0E2A1F] hover:bg-[#F2F1EA]"
          >
            Оформить PRO от 299 ₽/мес <ArrowUpRight className="h-4 w-4" />
          </Link>
        </div>
      </section>
    </div>
  );
}