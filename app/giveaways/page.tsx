import Link from "next/link";
import { db } from "../../packages/db/src/client";
import { giveaways, giveawayEntries } from "../../packages/db/src/schema";
import { desc, eq } from "drizzle-orm";
import { Users, Gift, ArrowUpRight } from "lucide-react";
import GiveawayCard from "@/components/giveaways/GiveawayCard";
import { getSessionUser } from "@/lib/auth/session";
export const metadata = {
  title: "Розыгрыши - GAMEPORT",
  description: "Бесплатные розыгрыши: VIP-подписки, пополнения баланса, игровые предметы.",
};
type GW = { id: string; title: string; prize: string; endDate: string; participants: number; status: string; joined: boolean };
async function getGiveaways(): Promise<GW[]> {
  try {
    const rows = await db.select().from(giveaways).orderBy(desc(giveaways.endDate)).limit(12);
    if (rows.length === 0) throw new Error("empty");
    return rows.map((g) => ({
      id: g.id, title: g.title, prize: g.prize,
      endDate: new Date(g.endDate).toISOString(),
      participants: g.participants ?? 0,
      status: g.status ?? "active", joined: false,
    }));
  } catch {
    const now = Date.now();
    const day = 86400000;
    return [
      { id: "g1", title: "VIP-подписка PRO на год", prize: "12 месяцев PRO: без рекламы, приоритет, скидки", endDate: new Date(now + 6 * day).toISOString(), participants: 1247, status: "active", joined: false },
      { id: "g2", title: "5 000 ₽ на баланс", prize: "Пополнение GAMEPORT-баланса любым способом", endDate: new Date(now + 2 * day).toISOString(), participants: 2103, status: "active", joined: false },
      { id: "g3", title: "Rust Battle Pass сезона", prize: "Battle Pass + 500 монет на сервере Northstar", endDate: new Date(now + 4 * day).toISOString(), participants: 892, status: "active", joined: false },
      { id: "g4", title: "Приватная база на месяц", prize: "Слот 4x4 на ТЕРРИТОРИЯ PvE", endDate: new Date(now - 3 * day).toISOString(), participants: 741, status: "finished", joined: false },
    ];
  }
}
async function getJoinedIds(userId: string): Promise<Set<string>> {
  try {
    const rows = await db.select().from(giveawayEntries).where(eq(giveawayEntries.userId, userId));
    return new Set(rows.map((r) => r.giveawayId));
  } catch { return new Set(); }
}
export default async function GiveawaysPage() {
  const user = await getSessionUser();
  const items = await getGiveaways();
  const joined = user ? await getJoinedIds(user.id) : new Set<string>();
  const marked = items.map((g) => ({ ...g, joined: joined.has(g.id) }));
  const active = marked.filter((g) => g.status === "active");
  const finished = marked.filter((g) => g.status !== "active");
  return (
    <div className="mx-auto max-w-[1400px] px-6 py-12">
      <div className="hairline mb-10 flex items-end justify-between pb-4">
        <div>
          <p className="label mb-2 flex items-center gap-2"><Gift className="h-4 w-4 text-[#B45309]" /> Добыча / без ставок</p>
          <h1 className="font-display text-5xl font-bold md:text-6xl">Розыгрыши</h1>
          <p className="mt-3 max-w-xl text-sm text-[#6B7268]">
            Участие бесплатное. Победителей выбирает прозрачный рандомайзер по SteamID — результаты публикуются на этой странице.
          </p>
        </div>
        <p className="label hidden items-center gap-1.5 md:flex"><Users className="h-4 w-4" /> {items.reduce((a, g) => a + g.participants, 0).toLocaleString("ru-RU")} участников суммарно</p>
      </div>
      {!user && (
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4 rounded-lg border border-[#161A17]/10 bg-white px-5 py-4">
          <p className="text-sm">Для участия нужен вход через Steam — это занимает десять секунд.</p>
          <Link href="/login?next=/giveaways" className="rounded-md bg-[#0E2A1F] px-4 py-2 text-sm font-bold text-[#F2F1EA] hover:bg-[#143828]">
            Войти и участвовать
          </Link>
        </div>
      )}
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
        {active.map((g) => <GiveawayCard key={g.id} g={g} loggedIn={!!user} />)}
      </div>
      {finished.length > 0 && (
        <>
          <div className="hairline mb-6 mt-14 flex items-end justify-between pb-4">
            <h2 className="font-display text-3xl font-bold">Завершённые</h2>
            <p className="label">архив победителей</p>
          </div>
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
            {finished.map((g) => <GiveawayCard key={g.id} g={g} loggedIn={!!user} />)}
          </div>
        </>
      )}
      <div className="mt-14 rounded-xl bg-[#0E2A1F] px-8 py-10 text-center text-[#F2F1EA]">
        <p className="label mb-3 text-[#C9F24D]">Как это работает</p>
        <div className="mx-auto grid max-w-4xl grid-cols-1 gap-6 text-left sm:grid-cols-3">
          {[
            ["01 · Вход", "Авторизуйся через Steam — это твой единственный билет."],
            ["02 · Участие", "Жми «Участвовать» в любом активном розыгрыше. Один аккаунт — один шанс."],
            ["03 · Итоги", "По таймеру рандомайзер выбирает победителя, приз падает автоматически."],
          ].map(([t, d]) => (
            <div key={t}>
              <p className="font-display text-lg font-bold text-[#C9F24D]">{t}</p>
              <p className="mt-2 text-sm text-[#F2F1EA]/70">{d}</p>
            </div>
          ))}
        </div>
        <Link href="/blog/giveaway-rules" className="label mt-8 inline-flex items-center gap-1 text-[#F2F1EA]/50 hover:text-[#C9F24D]">
          Полные правила розыгрышей <ArrowUpRight className="h-3.5 w-3.5" />
        </Link>
      </div>
    </div>
  );
}
