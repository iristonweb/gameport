import Link from "next/link";
import { sql, type SQL } from "drizzle-orm";
import { db } from "../../packages/db/src/client";
import RatingClient, { type RatingRow } from "@/components/rating/RatingClient";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;
export const metadata = {
  title: "Рейтинг GAMEPORT - как работает топ серверов",
  description: "Прозрачная формула рейтинга: онлайн, голоса, аптайм, бусты и VIP. Топ по каждой игре.",
};
async function run(query: SQL): Promise<RatingRow[]> {
  const res = await db.execute(query);
  const wrapped = res as unknown as { rows?: RatingRow[] };
  return wrapped.rows ?? (res as unknown as RatingRow[]);
}
export default async function RatingPage() {
  const rows = await run(sql`
    WITH ranked AS (
      SELECT
        s.id, s.name, s.current_players, s.max_players, s.votes,
        s.activity_score, s.players_suspect, s.status,
        g.name AS game_name, g.slug AS game_slug,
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
  return (
    <main className="min-h-screen bg-[#121214] text-white">
      <section className="mx-auto max-w-[1400px] px-4 py-16 sm:px-6">
        <Link href="/" className="label text-[#FF6A00] hover:text-[#FF8533]">← назад на главную</Link>
        <h1 className="mt-6 font-display text-4xl font-black sm:text-5xl">Как работает <span className="text-[#FF6A00]">рейтинг</span></h1>
        <p className="mt-4 max-w-3xl text-base text-[#9AA3AF] sm:text-lg">
          Рейтинг сервера - это не просто онлайн. Он показывает, насколько сервер живой, стабильный и востребованный игроками. Владелец может влиять на позицию через голос, аптайм, VIP и бусты.
        </p>
        <div data-rc="1" className="mt-10 grid gap-4 md:grid-cols-4">
          <FormulaCard title="Онлайн" value="45%" text="Заполненность: игроки / слоты." />
          <FormulaCard title="Голоса" value="30%" text="Голоса за 7 дней. 1 голос в день на игрока. PRO даёт бонусные голоса и автоголоса." />
          <FormulaCard title="Аптайм" value="25%" text="Доля online-проверок за 7 дней. Сервер, который часто падает, теряет позицию." />
          <FormulaCard title="Буст/VIP" value="+8..+15" text="VIP даёт +8, активный буст +15. Суммарный бонус не выше +20 к рейтингу." />
        </div>
        <RatingClient rows={rows} />
      </section>
    </main>
  );
}
function FormulaCard({ title, value, text }: { title: string; value: string; text: string }) {
  return (
    <div className="card-shadow rounded-xl border border-white/10 bg-[#121214] p-5">
      <p className="label text-[#9A9186]">{title}</p>
      <p className="mt-2 font-display text-3xl font-black text-[#FF6A00]">{value}</p>
      <p className="mt-3 text-sm leading-relaxed text-[#9AA3AF]">{text}</p>
    </div>
  );
}