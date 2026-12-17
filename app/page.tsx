import Link from "next/link";
import { sql, type SQL } from "drizzle-orm";
import { db } from "../packages/db/src/client";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const metadata = {
  title: "GAMEPORT - живой мониторинг игровых серверов",
  description: "Rust, DayZ, CS2, Zomboid и 50+ игр. Реальный онлайн, пинг, голоса и рейтинг без фейков.",
};

type AnyRow = Record<string, unknown>;

function num(v: unknown): number {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

function txt(v: unknown, f = ""): string {
  if (v == null) return f;
  const s = String(v);
  return s.length > 0 ? s : f;
}

function flag(v: unknown): boolean {
  return v === true || v === "true" || v === 1 || v === "1";
}

function sanitizeError(error: unknown): string {
  const raw = error instanceof Error ? error.message : String(error);
  return raw
    .replace(/(postgres(?:ql)?:\/\/[^:\s]+:)[^@\s]+(@)/gi, "$1***$2")
    .replace(/password\s*=\s*[^\s&]+/gi, "password=***")
    .slice(0, 180);
}

async function runRaw(q: SQL): Promise<AnyRow[]> {
  const r = await db.execute(q);
  const w = r as unknown as { rows?: AnyRow[] };
  return w.rows ?? (r as unknown as AnyRow[]);
}

function fmt(n: number): string {
  return n.toLocaleString("ru-RU");
}

function bgStyle(url: string, extra = ""): React.CSSProperties {
  const layers: string[] = [];
  if (extra) layers.push(extra);
  if (url) layers.push(`url("${url}")`);
  layers.push("linear-gradient(135deg,#1A1208 0%,#121214 55%,#0D1110 100%)");
  return {
    backgroundImage: layers.join(","),
    backgroundSize: "cover",
    backgroundPosition: "center",
  };
}

export default async function Home() {
  const dbState = { unavailable: false };

  function markUnavailable(error: unknown): void {
    dbState.unavailable = true;
    console.error("[home] db query failed", sanitizeError(error));
  }

  async function run(q: SQL): Promise<AnyRow[]> {
    try {
      return await runRaw(q);
    } catch (error) {
      markUnavailable(error);
      return [];
    }
  }

  const statsRows = await run(sql`
    SELECT COUNT(*)::int AS total_servers,
           COALESCE(SUM(current_players),0)::int AS total_players,
           COUNT(*) FILTER (WHERE status='online')::int AS active_servers
    FROM servers
  `);

  const stats = statsRows[0] ?? {};

  let gameRows: AnyRow[] = [];
  try {
    gameRows = await runRaw(sql`
      SELECT g.id,g.name,g.slug,g.cover_image,
             COUNT(s.id)::int AS server_count,
             COALESCE(SUM(s.current_players),0)::int AS total_players
      FROM games g LEFT JOIN servers s ON s.game_id=g.id
      GROUP BY g.id ORDER BY total_players DESC, server_count DESC, g.is_featured DESC NULLS LAST, g.name ASC LIMIT 8
    `);
  } catch {
    try {
      gameRows = await runRaw(sql`
        SELECT g.id,g.name,g.slug,
               COUNT(s.id)::int AS server_count,
               COALESCE(SUM(s.current_players),0)::int AS total_players
        FROM games g LEFT JOIN servers s ON s.game_id=g.id
        GROUP BY g.id ORDER BY total_players DESC, server_count DESC, g.is_featured DESC NULLS LAST, g.name ASC LIMIT 8
      `);
    } catch (error) {
      markUnavailable(error);
      gameRows = [];
    }
  }

  const serverRows = await run(sql`
    WITH ranked AS (
      SELECT s.id,s.name,s.address,s.port,s.status,s.current_players,s.max_players,
             s.map,s.game_mode,s.votes,s.ping_ms,s.is_vip,s.logo,s.banner,s.activity_score,
             g.name AS game_name, g.cover_image AS game_cover,
             ROW_NUMBER() OVER (PARTITION BY s.game_id
               ORDER BY CASE WHEN s.status='online' THEN 0 ELSE 1 END,
                        COALESCE(s.activity_score,0) DESC,
                        COALESCE(s.current_players,0) DESC,
                        COALESCE(s.votes,0) DESC) AS rn
      FROM servers s JOIN games g ON g.id=s.game_id
    )
    SELECT * FROM ranked WHERE rn<=2
    ORDER BY CASE WHEN status='online' THEN 0 ELSE 1 END,
             COALESCE(activity_score,0) DESC, COALESCE(current_players,0) DESC
    LIMIT 12
  `);

  const totalServers = num(stats.total_servers);
  const totalPlayers = num(stats.total_players);
  const activeServers = num(stats.active_servers);
  const dbUnavailable = dbState.unavailable;

  return (
    <main
      data-home="1"
      data-db-unavailable={dbUnavailable ? "1" : "0"}
      className="min-h-screen bg-[#0D1110] text-white"
    >
      <section className="relative overflow-hidden border-b border-white/10">
        <div
          className="absolute inset-0"
          style={bgStyle(
            "",
            "radial-gradient(circle at 18% 22%,rgba(255,106,0,0.20),transparent 38%),radial-gradient(circle at 82% 12%,rgba(16,185,129,0.12),transparent 32%)"
          )}
        />
        <div className="absolute inset-0" style={bgStyle("/hero-survival.png")} />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0D1110] via-[#0D1110]/40 to-[#0D1110]/70" />
        <div className="absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-[#FF6A00]/60 to-transparent" />

        <div className="relative mx-auto max-w-[1400px] px-4 py-20 sm:px-6 lg:py-28">
          <div className="grid gap-12 lg:grid-cols-[1.1fr_0.9fr] lg:items-center">
            <div>
              <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-[#FF6A00]/30 bg-[#FF6A00]/10 px-3 py-1 text-xs font-bold uppercase tracking-[0.16em] text-[#FF6A00]">
                <span className="relative flex h-2 w-2">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#FF6A00] opacity-60" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-[#FF6A00]" />
                </span>
                Живой мониторинг
              </div>

              <h1 className="font-display text-5xl font-black leading-[0.95] tracking-tight sm:text-6xl lg:text-7xl">
                Найди свою<br />
                <span className="text-[#FF6A00]">точку сбора.</span>
              </h1>

              <p className="mt-6 max-w-xl text-base leading-relaxed text-[#C7CDD6] sm:text-lg">
                Реальные серверы Rust, DayZ, CS2 и других игр. Онлайн, пинг, голоса и рейтинг - без подмены данных.
              </p>

              <div className="mt-8 flex flex-wrap gap-3">
                <Link
                  href="/servers"
                  className="shine inline-flex min-h-[48px] items-center justify-center rounded-lg bg-[#FF6A00] px-6 text-sm font-black uppercase tracking-wide text-black transition hover:bg-[#FF8533]"
                >
                  Открыть мониторинг
                </Link>
                <Link
                  href="/games"
                  className="inline-flex min-h-[48px] items-center justify-center rounded-lg border border-white/15 bg-white/5 px-6 text-sm font-bold text-white transition hover:border-[#FF6A00]/40 hover:bg-white/10"
                >
                  Каталог игр
                </Link>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-3 lg:grid-cols-1">
              <Stat label="Серверов в каталоге" value={fmt(totalServers)} tone="white" />
              <Stat label="Игроков онлайн" value={fmt(totalPlayers)} tone="orange" />
              <Stat label="Активных" value={fmt(activeServers)} tone="emerald" />
            </div>
          </div>
        </div>
      </section>

      {dbUnavailable && (
        <section className="mx-auto max-w-[1400px] px-4 pt-6 sm:px-6">
          <div className="rounded-xl border border-[#F59E0B]/30 bg-[#F59E0B]/10 px-4 py-3 text-sm text-[#F59E0B]">
            Мониторинг временно недоступен: база данных не отвечает или превышен лимит подключений.
            Hero и навигация работают, каталог и топ серверов будут пусты до восстановления источника данных.
          </div>
        </section>
      )}

      <section className="mx-auto max-w-[1400px] px-4 py-16 sm:px-6">
        <SectionHead index="01" title="Выбери мир" hint="все игры" href="/games" />

        {gameRows.length === 0 ? (
          <div className="mt-8 rounded-xl border border-white/10 bg-[#121214]/70 px-5 py-8 text-sm text-[#9AA3AF]">
            Список игр временно недоступен. Попробуй позже или проверь статус базы данных.
          </div>
        ) : (
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {gameRows.map((g, i) => (
              <GameCard key={txt(g.id)} row={g} index={i} />
            ))}
          </div>
        )}
      </section>

      <section className="mx-auto max-w-[1400px] px-4 pb-20 sm:px-6">
        <SectionHead index="02" title="Проверенные сигналы" hint="обновление каждые 5 минут" href="/servers" />
        <p className="mt-3 text-sm text-[#6B7268]">
          Рейтинг = онлайн 45%, голоса 30%, аптайм 25% + буст/VIP.{" "}
          <Link href="/rating" className="text-[#FF6A00] hover:text-[#FF8533]">
            Как считается?
          </Link>
        </p>

        {serverRows.length === 0 ? (
          <div className="mt-8 rounded-xl border border-white/10 bg-[#121214]/70 px-5 py-8 text-sm text-[#9AA3AF]">
            Топ серверов временно недоступен. Как только мониторинг восстановится, карточки появятся здесь.
          </div>
        ) : (
          <div className="mt-8 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {serverRows.map((s, i) => (
              <ServerCard key={txt(s.id)} row={s} index={i} />
            ))}
          </div>
        )}
      </section>

      <section className="mx-auto max-w-[1400px] px-4 pb-24 sm:px-6">
        <div className="card-shadow shine relative overflow-hidden rounded-2xl border border-[#FF6A00]/25 bg-gradient-to-br from-[#1A1208] via-[#111312] to-[#0D1110] px-6 py-14 text-center sm:px-12">
          <div
            className="absolute inset-0"
            style={bgStyle("", "radial-gradient(circle at 50% 0%,rgba(255,106,0,0.16),transparent 45%)")}
          />
          <div className="relative">
            <p className="label text-[#FF6A00]">GAMEPORT PRO</p>
            <h2 className="mt-3 font-display text-3xl font-black sm:text-4xl">
              Приоритет, аналитика и без рекламы
            </h2>
            <p className="mx-auto mt-4 max-w-2xl text-sm text-[#9AA3AF] sm:text-base">
              Автоголоса, бонусные голоса, бусты, значок владельца и скидки в автодонате.
              Для владельцев - продажа игровых товаров за реальные деньги.
            </p>

            <div className="mt-8 flex flex-wrap justify-center gap-3">
              <Link
                href="/dashboard/subscriptions"
                className="inline-flex min-h-[48px] items-center justify-center rounded-lg bg-[#FF6A00] px-7 text-sm font-black uppercase tracking-wide text-black transition hover:bg-[#FF8533]"
              >
                Оформить PRO
              </Link>
              <Link
                href="/dashboard/credits-shop"
                className="inline-flex min-h-[48px] items-center justify-center rounded-lg border border-white/15 bg-white/5 px-7 text-sm font-bold text-white transition hover:border-[#FF6A00]/40"
              >
                Магазин товаров
              </Link>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}

function Stat({ label, value, tone }: { label: string; value: string; tone: "white" | "orange" | "emerald" }) {
  const color =
    tone === "orange"
      ? "text-[#FF6A00]"
      : tone === "emerald"
        ? "text-[#10B981]"
        : "text-white";

  return (
    <div className="card-shadow rounded-xl border border-white/10 bg-[#121214]/80 p-5 backdrop-blur">
      <p className={`font-display text-3xl font-black ${color}`}>{value}</p>
      <p className="label mt-2 text-[#6B7268]">{label}</p>
    </div>
  );
}

function SectionHead({ index, title, hint, href }: { index: string; title: string; hint: string; href: string }) {
  return (
    <div className="hairline flex flex-wrap items-end justify-between gap-4">
      <div>
        <p className="label mb-2 text-[#6B7268]">{index} / {hint}</p>
        <h2 className="font-display text-3xl font-black sm:text-4xl">{title}</h2>
      </div>
      <Link href={href} className="text-sm font-bold text-[#FF6A00] transition hover:text-[#FF8533]">
        смотреть все →
      </Link>
    </div>
  );
}

function GameCard({ row, index }: { row: AnyRow; index: number }) {
  const name = txt(row.name, "Игра");
  const slug = txt(row.slug);
  const servers = num(row.server_count);
  const players = num(row.total_players);
  const cover = txt(row.cover_image);
  const initial = name.slice(0, 1).toUpperCase();

  return (
    <Link
      href={slug ? `/games/${slug}` : "/games"}
      className="lift card-shadow group block animate-fade-in overflow-hidden rounded-xl border border-white/10 bg-[#121214]"
      style={{ animationDelay: `${index * 70}ms` }}
    >
      <div className="relative aspect-[16/10] overflow-hidden">
        <div className="absolute inset-0" style={bgStyle(cover)} />
        <div className="absolute inset-0 grid place-items-center">
          <span className="font-display text-6xl font-black text-white/10 transition group-hover:scale-110">
            {initial}
          </span>
        </div>
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#0D1110] via-[#0D1110]/80 to-transparent p-4">
          <h3 className="font-display truncate text-xl font-black text-white">{name}</h3>
          <p className="label mt-1 text-[#6B7268]">{fmt(servers)} серверов</p>
        </div>
      </div>

      <div className="flex items-center justify-between px-4 py-3 text-sm">
        <span className="text-[#9AA3AF]">Игроков</span>
        <span className="font-mono font-bold text-[#10B981]">{fmt(players)}</span>
      </div>
    </Link>
  );
}

function ServerCard({ row, index }: { row: AnyRow; index: number }) {
  const id = txt(row.id);
  const name = txt(row.name, "Без названия");
  const game = txt(row.game_name, "ИГРА").toUpperCase();
  const address = txt(row.address);
  const port = num(row.port);
  const players = num(row.current_players);
  const max = num(row.max_players);
  const votes = num(row.votes);
  const rating = num(row.activity_score);
  const ping = row.ping_ms == null ? null : num(row.ping_ms);
  const online = txt(row.status) === "online";
  const vip = flag(row.is_vip);
  const banner = txt(row.banner);
  const logo = txt(row.logo);
  const gameCover = txt(row.game_cover);
  const map = txt(row.map, "-");
  const mode = txt(row.game_mode, "-");

  const pct = max > 0 ? Math.min(100, (players / max) * 100) : 0;
  const img = banner || logo || gameCover;

  return (
    <Link
      href={`/servers/${id}`}
      className="lift card-shadow group relative block animate-fade-in overflow-hidden rounded-xl border border-white/10 bg-[#121214]"
      style={{ animationDelay: `${index * 60}ms` }}
    >
      <div className="relative h-40 overflow-hidden">
        <div className="absolute inset-0" style={bgStyle(img)} />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0D1110] via-[#0D1110]/55 to-transparent" />

        <div className="absolute left-4 top-4 flex gap-2">
          {vip && (
            <span className="rounded-md bg-[#F59E0B] px-2 py-1 text-[10px] font-black uppercase text-black">
              VIP
            </span>
          )}
          <span className="rounded-md border border-white/10 bg-black/45 px-2 py-1 text-[10px] font-black uppercase tracking-wide text-white backdrop-blur">
            {game}
          </span>
        </div>

        <div className="absolute right-4 top-4">
          <span
            className={`inline-flex items-center gap-2 rounded-md border px-2 py-1 text-[10px] font-black uppercase backdrop-blur ${
              online
                ? "border-[#10B981]/30 bg-[#10B981]/10 text-[#10B981]"
                : "border-red-500/30 bg-red-500/10 text-red-400"
            }`}
          >
            <span className={`h-1.5 w-1.5 rounded-full ${online ? "bg-[#10B981]" : "bg-red-500"}`} />
            {online ? "Online" : "Offline"}
          </span>
        </div>

        <div className="absolute bottom-4 left-4 right-4">
          <h3 className="font-display line-clamp-1 text-lg font-black text-white transition group-hover:text-[#FF6A00]">
            {name}
          </h3>
          <p className="mt-1 truncate font-mono text-xs text-[#6B7268]">
            {address}:{port} · {map} · {mode}
          </p>
        </div>
      </div>

      <div className="p-4">
        <div className="grid grid-cols-4 gap-2 border-b border-white/10 pb-4">
          <Metric label="Рейтинг" value={String(rating)} accent="orange" />
          <Metric label="Игроки" value={`${players}/${max}`} />
          <Metric label="Пинг" value={ping == null ? "-" : `${ping} мс`} accent={ping != null && ping < 80 ? "emerald" : "default"} />
          <Metric label="Голоса" value={String(votes)} accent="amber" />
        </div>

        <div className="mt-4">
          <div className="mb-2 flex items-center justify-between text-xs">
            <span className="label text-[#6B7268]">Заполненность</span>
            <span className="font-mono font-bold text-[#FF6A00]">{Math.round(pct)}%</span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#FF6A00] to-[#F59E0B] transition-all"
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>
      </div>
    </Link>
  );
}

function Metric({ label, value, accent = "default" }: { label: string; value: string; accent?: "default" | "orange" | "emerald" | "amber" }) {
  const color =
    accent === "orange"
      ? "text-[#FF6A00]"
      : accent === "emerald"
        ? "text-[#10B981]"
        : accent === "amber"
          ? "text-[#F59E0B]"
          : "text-white";

  return (
    <div>
      <p className="label mb-1 text-[#6B7268]">{label}</p>
      <p className={`truncate font-mono text-sm font-bold ${color}`}>{value}</p>
    </div>
  );
}