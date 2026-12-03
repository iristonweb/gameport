import { db } from "../../packages/db/src/client";
import { wipes, servers, games } from "../../packages/db/src/schema";
import { asc, gte, eq } from "drizzle-orm";
import { CalendarClock } from "lucide-react";
import WipeList from "@/components/wipes/WipeList";
export const metadata = {
  title: "Календарь вайпов - GAMEPORT",
  description: "Расписание ближайших вайпов серверов Rust, DayZ, 7DTD — не пропусти чистый старт.",
};
type Wipe = {
  id: string; serverId: string; server: string; game: string; gameSlug: string;
  when: string; type: string; description: string | null;
};
async function getWipes(): Promise<Wipe[]> {
  try {
    const now = new Date(Date.now() - 6 * 3600000);
    const rows = await db
      .select({ w: wipes, s: servers, g: games })
      .from(wipes)
      .innerJoin(servers, eq(wipes.serverId, servers.id))
      .leftJoin(games, eq(servers.gameId, games.id))
      .where(gte(wipes.wipeDate, now))
      .orderBy(asc(wipes.wipeDate))
      .limit(60);
    if (rows.length === 0) throw new Error("empty");
    return rows.map((r) => ({
      id: r.w.id, serverId: r.s.id, server: r.s.name,
      game: (r.g?.name ?? "DAYZ").toUpperCase(), gameSlug: r.g?.slug ?? "dayz",
      when: new Date(r.w.wipeDate).toISOString(),
      type: r.w.type ?? "full",
      description: r.w.description,
    }));
  } catch {
    const now = Date.now();
    const day = 86400000;
    const mk = (id: string, serverId: string, server: string, game: string, slug: string, days: number, type: string, description: string | null): Wipe =>
      ({ id, serverId, server, game, gameSlug: slug, when: new Date(now + days * day).toISOString(), type, description });
    return [
      mk("w1", "4", "7DTD [RU] Horde", "7 DAYS TO DIE", "7dtd", 5, "full", "Полный вайп мира, сохранение уровней"),
      mk("w2", "1", "Rust [RU] Monthly", "RUST", "rust", 9, "map", "Вайп карты, чертежи сохраняются"),
      mk("w3", "8", "DayZForever #2 Hardcore", "DAYZ", "dayz", 22, "full", "Вайп + обновление экономики"),
      mk("w4", "2", "Iron Frontier", "RUST", "rust", 17, "full", "Полный вайп: карта и чертежи"),
      mk("w5", "3", "ТЕРРИТОРИЯ PvE | Чернорусь", "DAYZ", "dayz", 33, "none", "Вайпа не будет: сервер no-wipe"),
    ];
  }
}
export default async function WipesPage() {
  const items = await getWipes();
  const upcoming = items.filter((w) => new Date(w.when).getTime() > Date.now());
  const next = upcoming[0];
  return (
    <div className="mx-auto max-w-[1400px] px-6 py-12">
      <div className="hairline mb-10 flex items-end justify-between pb-4">
        <div>
          <p className="label mb-2 flex items-center gap-2"><CalendarClock className="h-4 w-4 text-[#B45309]" /> Расписание / чистые старты</p>
          <h1 className="font-display text-5xl font-bold md:text-6xl">Календарь вайпов</h1>
          <p className="mt-3 max-w-xl text-sm text-[#6B7268]">
            Собрали официальные даты вайпов из проектов. Даты обновляются владельцами серверов — добавь свой сервер, чтобы попасть в календарь.
          </p>
        </div>
        {next && <p className="label hidden md:block">ближайший: {new Date(next.when).toLocaleDateString("ru-RU")}</p>}
      </div>
      <WipeList items={items} />
      <p className="label mt-10 text-center">Если дата изменилась — владелец сервера обновит её из кабинета, и календарь пересчитается автоматически</p>
    </div>
  );
}
