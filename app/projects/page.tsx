import Link from "next/link";
import { db } from "../../packages/db/src/client";
import { projects, servers } from "../../packages/db/src/schema";
import { desc } from "drizzle-orm";
import { ArrowUpRight, Shield, Globe, MessageSquare } from "lucide-react";
export const metadata = {
  title: "Проекты - GAMEPORT",
  description: "Проверенные серверные проекты: сети серверов с прозрачной историей и честной администрацией.",
};
type Proj = { id: string; slug: string; name: string; description: string | null; verified: boolean; servers: number; votes: number; website: string | null; discord: string | null };
async function getProjects(): Promise<Proj[]> {
  try {
    const projs = await db.select().from(projects).orderBy(desc(projects.createdAt)).limit(30);
    const srvs = await db.select().from(servers);
    if (projs.length === 0) throw new Error("empty");
    return projs.map((p) => {
      const mine = srvs.filter((s) => s.projectId === p.id);
      return {
        id: p.id, slug: p.slug, name: p.name, description: p.description,
        verified: !!p.isVerified, servers: mine.length,
        votes: mine.reduce((a, s) => a + (s.votes ?? 0), 0),
        website: p.website, discord: p.discord,
      };
    });
  } catch {
    return [
      { id: "1", slug: "territory", name: "Территория", description: "Сеть PvE серверов DayZ с торговцами и квестами. Работает с 2021 года.", verified: true, servers: 3, votes: 2590, website: "https://territory-pve.ru", discord: "https://discord.gg/territory" },
      { id: "2", slug: "rassvet", name: "Рассвет", description: "Кластер Rust/DayZ: от спокойного PvE до хардкорных вайпов каждую неделю.", verified: true, servers: 3, votes: 4940, website: "https://rassvet.gg", discord: null },
      { id: "3", slug: "blackout", name: "BLACKOUT", description: "DayZ Vanilla++: минимум модов, максимум атмосферы. Хардкор без милосердия.", verified: true, servers: 3, votes: 1990, website: "https://blackout-dayz.ru", discord: null },
      { id: "4", slug: "forever", name: "DayZForever", description: "PvE-платформа с no-wipe серверами: строй, исследуй, не бойся потерять базу.", verified: true, servers: 2, votes: 2680, website: "https://dayzforever.ru", discord: null },
      { id: "5", slug: "mindgames", name: "Mind Games", description: "STALKER 2: арены, кооперативные вылазки и ивенты от команды бывалых сталкеров.", verified: false, servers: 2, votes: 410, website: null, discord: null },
    ];
  }
}
export default async function ProjectsPage() {
  const items = await getProjects();
  return (
    <div className="mx-auto max-w-[1400px] px-6 py-12">
      <div className="hairline mb-10 flex items-end justify-between pb-4">
        <div>
          <p className="label mb-2">Партнёры / проверенные сети</p>
          <h1 className="font-display text-5xl font-bold md:text-6xl">Проекты</h1>
          <p className="mt-3 max-w-xl text-sm text-[#6B7268]">
            Проекты проходят модерацию: мы проверяем историю администрации, скорость выдачи доната и отзывы игроков. Значок щита — знак доверия.
          </p>
        </div>
        <Link href="/dashboard/projects" className="label flex items-center gap-1 hover:text-[#0E2A1F]">
          Стать партнёром <ArrowUpRight className="h-4 w-4" />
        </Link>
      </div>
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        {items.map((p) => (
          <article key={p.id} className="card-shadow flex flex-col rounded-xl border border-[#161A17]/10 bg-white p-6 transition-transform hover:-translate-y-0.5">
            <div className="flex items-start justify-between">
              <span className="grid h-12 w-12 place-items-center rounded-lg bg-[#0E2A1F] font-display text-xl font-bold text-[#C9F24D]">
                {p.name.slice(0, 1).toUpperCase()}
              </span>
              {p.verified && (
                <span className="flex items-center gap-1.5 rounded bg-[#C9F24D] px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-[#0E2A1F]">
                  <Shield className="h-3 w-3" /> Проверен
                </span>
              )}
            </div>
            <h2 className="font-display mt-4 text-3xl font-bold">{p.name}</h2>
            {p.description && <p className="mt-2 text-sm leading-relaxed text-[#6B7268]">{p.description}</p>}
            <div className="mt-5 flex items-center gap-6 border-t border-[#161A17]/10 pt-4">
              <div><p className="font-display text-xl font-bold">{p.servers}</p><p className="label">серверов</p></div>
              <div><p className="font-display text-xl font-bold">{p.votes.toLocaleString("ru-RU")}</p><p className="label">голосов</p></div>
              <div className="ml-auto flex gap-2">
                {p.website && <a href={p.website} target="_blank" rel="noreferrer" className="grid h-8 w-8 place-items-center rounded-md border border-[#161A17]/10 hover:bg-[#F2F1EA]" title="Сайт проекта"><Globe className="h-4 w-4 text-[#6B7268]" /></a>}
                {p.discord && <a href={p.discord} target="_blank" rel="noreferrer" className="grid h-8 w-8 place-items-center rounded-md border border-[#161A17]/10 hover:bg-[#F2F1EA]" title="Discord"><MessageSquare className="h-4 w-4 text-[#6B7268]" /></a>}
              </div>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
