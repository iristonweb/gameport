import Link from "next/link";
import { sql, type SQL } from "drizzle-orm";
import { db } from "../../packages/db/src/client";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;
export const metadata = {
  title: "Рейтинг GAMEPORT - как работает топ серверов",
  description: "Прозрачная формула рейтинга: онлайн, голоса, аптайм, бусты и VIP. Топ по каждой игре.",
};
type AnyRow = Record<string, unknown>;
function num(v: unknown): number {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}
function txt(v: unknown, fallback = ""): string {
  if (v == null) return fallback;
  const s = String(v);
  return s.length > 0 ? s : fallback;
}
async function run(query: SQL): Promise<AnyRow[]> {
  const res = await db.execute(query);
  const wrapped = res as unknown as { rows?: AnyRow[] };
  return wrapped.rows ?? (res as unknown as AnyRow[]);
}
function fmt(n: number): string {
  return n.toLocaleString("ru-RU");
}
export default async function RatingPage() {
  const rows = await run(sql`
    WITH ranked AS (
      SELECT
        s.id,
        s.name,
        s.current_players,
        s.max_players,
        s.votes,
        s.activity_score,
        s.players_suspect,
        s.status,
        g.name AS game_name,
        g.slug AS game_slug,
        ROW_NUMBER() OVER (
          PARTITION BY s.game_id
          ORDER BY
            CASE WHEN COALESCE(s.players_suspect,false) THEN 1 ELSE 0 END,
        CASE WHEN s.status = 'online' THEN 0 ELSE 1 END,
            COALESCE(s.activity_score, 0) DESC,
            COALESCE(s.current_players, 0) DESC,
            COALESCE(s.votes, 0) DESC
        ) AS rn
      FROM servers s
      JOIN games g ON g.id = s.game_id
    )
    SELECT * FROM ranked
    WHERE rn <= 3
    ORDER BY game_name, rn
    LIMIT 90
  `);
  const games: { name: string; slug: string; servers: AnyRow[] }[] = [];
  for (const r of rows) {
    const name = txt(r.game_name, "Игра");
    let g = games.find((x) => x.name === name);
    if (!g) {
      g = { name, slug: txt(r.game_slug), servers: [] };
      games.push(g);
    }
    g.servers.push(r);
  }
  return (
    <main className="min-h-screen bg-[#0D1110] text-white">
      <section className="mx-auto max-w-[1400px] px-4 py-16 sm:px-6">
        <Link href="/" className="label text-[#FF6A00] hover:text-[#FF8533]">
          ← назад на главную
        </Link>
        <h1 className="mt-6 font-display text-4xl font-black sm:text-5xl">
          Как работает <span className="text-[#FF6A00]">рейтинг</span>
        </h1>
        <p className="mt-4 max-w-3xl text-base text-[#9AA3AF] sm:text-lg">
          Рейтинг сервера - это не просто онлайн. Он показывает, насколько сервер живой, стабильный и востребованный игроками.
          Владелец может влиять на позицию через голоса, аптайм, VIP и бусты.
        </p>
        <div data-rc="1" className="mt-10 grid gap-4 md:grid-cols-4">
          <FormulaCard
            title="Онлайн"
            value="45%"
            text="Заполненность: игроки / слоты."
          />
          <FormulaCard
            title="Голоса"
            value="30%"
            text="Голоса за 7 дней. 1 голос в день на игрока. PRO даёт бонусные голоса и автоголоса."
          />
          <FormulaCard
            title="Аптайм"
            value="25%"
            text="Доля online-проверок за 7 дней. Сервер, который часто падает, теряет позицию."
          />
          <FormulaCard
            title="Буст/VIP"
            value="+8..+15"
            text="VIP даёт +8, активный буст +15. Суммарный бонус не выше +20 к рейтингу."
          />
        </div>
        <div className="hairline mt-12">
          <h2 className="font-display text-3xl font-black">Топ по играм</h2>
          <p className="mt-2 text-sm text-[#6B7268]">
            По 3 лучших сервера в каждой игре, отсортировано по рейтингу.
          </p>
        </div>
        <div data-rt="1" className="mt-8 grid gap-6 lg:grid-cols-2">
          {games.map((g) => (
            <div key={g.name} className="card-shadow rounded-xl border border-white/10 bg-[#121214] p-5">
              <div className="mb-4 flex items-center justify-between gap-4">
                <h3 className="font-display truncate text-xl font-black text-white">{g.name}</h3>
                <Link
                  href={g.slug ? `/games/${g.slug}` : "/games"}
                  className="shrink-0 text-sm font-bold text-[#FF6A00] transition hover:text-[#FF8533]"
                >
                  все серверы →
                </Link>
              </div>
              <div className="space-y-3">
                {g.servers.map((s, i) => {
                  const rating = num(s.activity_score);
                  const players = num(s.max_players) > 0 ? Math.min(num(s.current_players), num(s.max_players)) : num(s.current_players);
                  const max = num(s.max_players);
                  const votes = num(s.votes);
                  const online = txt(s.status) === "online";
                  return (
                    <Link
                      key={txt(s.id)}
                      href={`/servers/${txt(s.id)}`}
                      className="lift flex items-center gap-4 rounded-lg border border-white/10 bg-[#17171A] p-3 transition hover:border-[#FF6A00]/40"
                    >
                      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-[#1A1208] font-display text-sm font-black text-[#FF6A00]">
                        {i + 1}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-bold text-white">{txt(s.name, "Без названия")}</p>
                        <p className="mt-1 truncate font-mono text-xs text-[#6B7268]">
                          {fmt(players)}/{fmt(max)} · голоса {fmt(votes)} · {online ? "online" : "offline"}
                        </p>
                      </div>
                      <div className="w-20 shrink-0 text-right">
                        <p className="font-mono text-lg font-black text-[#FF6A00]">{rating}</p>
                        <p className="label text-[#6B7268]">рейтинг</p>
                      </div>
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}
function FormulaCard({ title, value, text }: { title: string; value: string; text: string }) {
  return (
    <div className="card-shadow rounded-xl border border-white/10 bg-[#121214] p-5">
      <p className="label text-[#6B7268]">{title}</p>
      <p className="mt-2 font-display text-3xl font-black text-[#FF6A00]">{value}</p>
      <p className="mt-3 text-sm leading-relaxed text-[#9AA3AF]">{text}</p>
    </div>
  );
}
