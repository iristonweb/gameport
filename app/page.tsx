import { sql } from "drizzle-orm";
import { db } from "../packages/db/src/client";
import LiveNumber from "@/components/motion/LiveNumber";
import LiveActivityFeed from "@/components/layout/LiveActivityFeed";
import HomeWipeTeaser from "@/components/layout/HomeWipeTeaser";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;
export const metadata = {
  title: "GAMEPORT - живой мониторинг игровых серверов",
  description: "Rust, DayZ, CS2, Zomboid и 50+ игр. Реальный онлайн, пинг и история - без фейков.",
};
export default async function Home() {
  // Читаем из кэша
  const statsRows = await db.execute(sql`
    SELECT total_servers, total_players, active_servers, updated_at
    FROM home_stats_cache
    WHERE id = 1
  `);
  const stats = (statsRows as any).rows?.[0] || {
    total_servers: 0,
    total_players: 0,
    active_servers: 0,
  };
  // Читаем топ игр
  const gamesRows = await db.execute(sql`
    SELECT game_id, name, slug, cover_image, server_count, total_players
    FROM game_catalog_cache
    WHERE server_count > 0
    ORDER BY total_players DESC, server_count DESC
    LIMIT 8
  `);
  const games = (gamesRows as any).rows || [];
  // Читаем топ серверов
  const serversRows = await db.execute(sql`
    SELECT payload
    FROM server_catalog_cache
    ORDER BY rank ASC
    LIMIT 12
  `);
  const servers = ((serversRows as any).rows || [])
    .map((r: any) => r.payload)
    .filter((p: any) => p && typeof p === "object");
  const fmt = (n: number) => n.toLocaleString("ru-RU");
  return (
    <div data-home="1" className="min-h-screen bg-[#0A0A0B] text-white">
      <section className="relative overflow-hidden border-b border-white/10">
        <div
          className="absolute inset-0 bg-cover bg-center"
          style={{
            backgroundImage:
              "linear-gradient(90deg, rgba(10,10,11,0.88) 0%, rgba(10,10,11,0.55) 48%, rgba(10,10,11,0.12) 100%), url('/hero-survival.png'), linear-gradient(135deg,#1A1208 0%,#121214 55%,#0A0A0B 100%)",
          }}
        />
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_18%_20%,rgba(255,106,0,0.16),transparent_55%)]" />
        <div className="relative mx-auto max-w-[1400px] px-4 py-20 sm:px-6 lg:py-28">
          <div className="max-w-3xl">
            <div>
              <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-[#FF6A00]/30 bg-[#FF6A00]/10 px-3 py-1 text-xs font-bold uppercase tracking-[0.16em] text-[#FF6A00]">
                <span className="relative flex h-2 w-2">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#FF6A00] opacity-60" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-[#FF6A00]" />
                </span>
                Живой мониторинг
              </div>
              <h1 className="font-display text-4xl font-black leading-[1.05] tracking-tight sm:text-5xl lg:text-6xl">
                <span className="block text-xl font-medium italic tracking-normal text-[#9A9186] sm:text-2xl">Костёр уже горит.</span>
                <span className="mt-2 block">Осталось найти <span className="text-[#FF6A00]">своих</span>.</span>
              </h1>
              <p className="mt-6 max-w-xl text-base leading-relaxed text-[#B8AFA4] sm:text-lg">
                Честный мониторинг серверов Rust, DayZ, CS2 и ещё 50 миров: реальный онлайн, пинг и история без подмен. Место у огня найдётся каждому - выбирай мир и возвращайся к своим.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <a
                  href="/servers"
                  className="inline-flex min-h-[48px] items-center justify-center rounded-lg bg-[#FF6A00] px-6 text-sm font-black uppercase tracking-wide text-black transition hover:bg-[#FF8A3D]"
                >
                  Открыть мониторинг
                </a>
                <a
                  href="/games"
                  className="inline-flex min-h-[48px] items-center justify-center rounded-lg border border-white/15 bg-white/5 px-6 text-sm font-bold text-white transition hover:border-[#FF6A00]/40 hover:bg-white/10"
                >
                  Выбрать мир
                </a>
              </div>
              <div data-hero-stats="pill" className="mt-8 inline-flex flex-wrap items-center gap-x-5 gap-y-3 rounded-full border border-white/10 bg-black/30 px-6 py-3 backdrop-blur-md">
                <span className="flex items-baseline gap-2">
                  <span className="font-display text-xl font-black text-white"><LiveNumber value={Number(stats.total_servers || 0)} intro /></span>
                  <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#9A9186]">серверов</span>
                </span>
                <span className="h-4 w-px bg-white/15" />
                <span className="flex items-baseline gap-2">
                  <span className="font-display text-xl font-black text-[#FF6A00]"><LiveNumber value={Number(stats.total_players || 0)} intro /></span>
                  <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#9A9186]">игроков онлайн</span>
                </span>
                <span className="h-4 w-px bg-white/15" />
                <span className="flex items-baseline gap-2">
                  <span className="font-display text-xl font-black text-[#FF8A3D]"><LiveNumber value={Number(stats.active_servers || 0)} intro /></span>
                  <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#9A9186]">активных</span>
                </span>
              </div>
            </div>

          </div>
        </div>
      </section>
      <LiveActivityFeed />
      <HomeWipeTeaser />
      <section className="mx-auto max-w-[1400px] px-4 py-16 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="mb-2 text-xs font-bold uppercase tracking-wide text-[#9A9186]">01 / все игры</p>
            <h2 className="font-display text-3xl font-black sm:text-4xl">Выбери мир</h2>
          </div>
          <a href="/games" className="text-sm font-bold text-[#FF6A00] transition hover:text-[#FF8A3D]">
            смотреть все →
          </a>
        </div>
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {games.map((g: any, i: number) => (
            <a
              key={g.game_id}
              href={`/games/${g.slug}`}
              className="gp-tilt group block overflow-hidden rounded-xl border border-white/10 bg-[#121214] transition hover:border-[#FF6A00]/40"
              style={{ animationDelay: `${i * 70}ms` }}
            >
              <div className="relative aspect-[16/10] overflow-hidden">
                {g.cover_image && (
                  <div
                    className="absolute inset-0 bg-cover bg-center opacity-70 transition duration-500 group-hover:scale-105 group-hover:opacity-90"
                    style={{ backgroundImage: `url(${g.cover_image})` }}
                  />
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-[#0A0A0B] via-[#0A0A0B]/80 to-transparent p-4 flex flex-col justify-end">
                  <h3 className="font-display truncate text-xl font-black text-white">{g.name}</h3>
                  <p className="mt-1 text-xs font-bold uppercase tracking-wide text-[#9A9186]">
                    {fmt(g.server_count)} серверов
                  </p>
                </div>
              </div>
              <div className="flex items-center justify-between px-4 py-3 text-sm">
                <span className="text-[#9AA3AF]">Игроков</span>
                <span className="font-mono font-bold text-[#FF6A00]"><LiveNumber value={Number(g.total_players || 0)} /></span>
              </div>
            </a>
          ))}
        </div>
      </section>
      <section className="mx-auto max-w-[1400px] px-4 pb-20 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="mb-2 text-xs font-bold uppercase tracking-wide text-[#9A9186]">02 / непрерывный мониторинг 24/7</p>
            <h2 className="font-display text-3xl font-black sm:text-4xl">Проверенные сигналы</h2>
          </div>
          <a href="/servers" className="text-sm font-bold text-[#FF6A00] transition hover:text-[#FF8A3D]">
            смотреть все →
          </a>
        </div>
        <p className="mt-3 text-sm text-[#9A9186]">
          Рейтинг = онлайн 45%, голоса 30%, аптайм 25% + буст/VIP.{" "}
          <a href="/rating" className="text-[#FF6A00] hover:text-[#FF8A3D]">
            Как считается?
          </a>
        </p>
        <div className="mt-8 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {servers.length === 0 ? (
            <div className="rounded-xl border border-white/10 bg-[#121214]/80 p-6 text-sm text-[#9AA3AF] md:col-span-2 xl:col-span-3">
              Топ серверов временно недоступен. Как только мониторинг восстановится, карточки появятся здесь.
            </div>
          ) : (
            servers.map((s: any, i: number) => (
              <a
                key={s.id}
                href={`/servers/${s.id}`}
                className="gp-tilt group relative block overflow-hidden rounded-xl border border-white/10 bg-[#121214] transition hover:border-[#FF6A00]/40"
                style={{ animationDelay: `${i * 60}ms` }}
              >
                <div className="relative h-40 overflow-hidden">
                  {(s.banner || s.logo || s.game_cover) && (
                    <div
                      className="absolute inset-0 bg-cover bg-center opacity-70 transition duration-500 group-hover:scale-105"
                      style={{ backgroundImage: `url(${s.banner || s.logo || s.game_cover})` }}
                    />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-[#0A0A0B] via-[#0A0A0B]/55 to-transparent" />
                  <div className="absolute left-4 top-4 flex gap-2">
                    {s.players_suspect && (
                      <span title="Сервер сообщает аномально высокий онлайн - возможен бот-фарм. Значение не учитывается в общей статистике." className="rounded-md border border-[#FFB020]/40 bg-[#FFB020]/15 px-2 py-1 text-[10px] font-black uppercase text-[#FFB020]">
                        боты?
                      </span>
                    )}
                    {s.is_vip && (
                      <span className="rounded-md bg-[#FFB020] px-2 py-1 text-[10px] font-black uppercase text-black">
                        VIP
                      </span>
                    )}
                    <span className="rounded-md border border-white/10 bg-black/45 px-2 py-1 text-[10px] font-black uppercase tracking-wide text-white backdrop-blur">
                      {s.game_name || "ИГРА"}
                    </span>
                  </div>
                  <div className="absolute right-4 top-4">
                    <span
                      className={`inline-flex items-center gap-2 rounded-md border px-2 py-1 text-[10px] font-black uppercase backdrop-blur ${
                        s.status === "online"
                          ? "border-[#FF6A00]/30 bg-[#FF6A00]/10 text-[#FF6A00]"
                          : "border-red-500/30 bg-red-500/10 text-red-400"
                      }`}
                    >
                      <span className={`h-1.5 w-1.5 rounded-full ${s.status === "online" ? "bg-[#FF6A00]" : "bg-red-500"}`} />
                      {s.status === "online" ? "Online" : "Offline"}
                    </span>
                  </div>
                  <div className="absolute bottom-4 left-4 right-4">
                    <h3 className="font-display line-clamp-1 text-lg font-black text-white transition group-hover:text-[#FF6A00]">
                      {s.name}
                    </h3>
                    <p className="mt-1 truncate font-mono text-xs text-[#9A9186]">
                      {s.address}:{s.port} · {s.map || "-"} · {s.game_mode || "-"}
                    </p>
                  </div>
                </div>
                <div className="p-4">
                  <div className="grid grid-cols-4 gap-2 border-b border-white/10 pb-4">
                    <div>
                      <p className="mb-1 text-[10px] font-bold uppercase tracking-wide text-[#9A9186]">Рейтинг</p>
                      <p className="truncate font-mono text-sm font-bold text-[#FF6A00]">{s.activity_score || s.rating || 0}</p>
                    </div>
                    <div>
                      <p className="mb-1 text-[10px] font-bold uppercase tracking-wide text-[#9A9186]">Игроки</p>
                      <p className="truncate font-mono text-sm font-bold text-white">
                        {s.current_players || s.players || 0}/{s.max_players || s.maxPlayers || 0}
                      </p>
                    </div>
                    <div>
                      <p className="mb-1 text-[10px] font-bold uppercase tracking-wide text-[#9A9186]">Пинг</p>
                      <p className="truncate font-mono text-sm font-bold text-white">
                        {(s.ping_ms ?? s.ping) == null ? "-" : `${s.ping_ms ?? s.ping} мс`}
                      </p>
                    </div>
                    <div>
                      <p className="mb-1 text-[10px] font-bold uppercase tracking-wide text-[#9A9186]">Голоса</p>
                      <p className="truncate font-mono text-sm font-bold text-[#FFB020]">{s.votes || 0}</p>
                    </div>
                  </div>
                  <div className="mt-4">
                    <div className="mb-2 flex items-center justify-between text-xs">
                      <span className="text-xs font-bold uppercase tracking-wide text-[#9A9186]">Заполненность</span>
                      <span className="font-mono font-bold text-[#FF6A00]">
                        {Math.round(((s.current_players || s.players || 0) / (s.max_players || s.maxPlayers || 1)) * 100)}%
                      </span>
                    </div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#FF6A00] to-[#FF8A3D] transition-all"
                        style={{
                          width: `${Math.min(100, ((s.current_players || s.players || 0) / (s.max_players || s.maxPlayers || 1)) * 100)}%`,
                        }}
                      />
                    </div>
                  </div>
                </div>
              </a>
            ))
          )}
        </div>
      </section>
      <section className="mx-auto max-w-[1400px] px-4 pb-24 sm:px-6">
        <div className="gp-glow relative overflow-hidden rounded-2xl border border-[#FF6A00]/25 bg-gradient-to-br from-[#0A0A0B] via-[#121214] to-[#0A0A0B] px-6 py-14 text-center sm:px-12">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_0%,rgba(255,176,32,0.16),transparent_45%)]" />
          <div className="relative">
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#FF6A00]">GAMEPORT PRO</p>
            <h2 className="mt-3 font-display text-3xl font-black sm:text-4xl">
              Приоритет, аналитика и без рекламы
            </h2>
            <p className="mx-auto mt-4 max-w-2xl text-sm text-[#9AA3AF] sm:text-base">
              Автоголоса, бонусные голоса, бусты, значок владельца и скидки в автодонате. Для владельцев - продажа игровых товаров за реальные деньги.
            </p>
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              <a
                href="/dashboard/subscriptions"
                className="inline-flex min-h-[48px] items-center justify-center rounded-lg bg-[#FF6A00] px-7 text-sm font-black uppercase tracking-wide text-black transition hover:bg-[#FF8A3D]"
              >
                Оформить PRO
              </a>
              <a
                href="/dashboard/credits-shop"
                className="inline-flex min-h-[48px] items-center justify-center rounded-lg border border-white/15 bg-white/5 px-7 text-sm font-bold text-white transition hover:border-[#FF6A00]/40"
              >
                Магазин товаров
              </a>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

