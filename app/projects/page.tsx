import Link from "next/link";
import { desc, inArray } from "drizzle-orm";
import { ArrowUpRight, Globe, MessageSquare, Server, Shield, Trophy, Users } from "lucide-react";
import { db } from "../../packages/db/src/client";
import { projects, servers } from "../../packages/db/src/schema";
export const metadata = {
  title: "Проекты - GAMEPORT",
  description: "Проверенные серверные сети: реальные проекты из каталога GAMEPORT с прозрачной статистикой.",
};
export const dynamic = "force-dynamic";
type Proj = {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  verified: boolean;
  servers: number;
  online: number;
  players: number;
  votes: number;
  website: string | null;
  discord: string | null;
  vk: string | null;
};
async function getProjects(): Promise<Proj[]> {
  try {
    const projs = await db.select().from(projects).orderBy(desc(projects.createdAt)).limit(30);
    if (projs.length === 0) return [];
    const ids = projs.map((p) => p.id);
    const srvs = await db.select({
      projectId: servers.projectId,
      votes: servers.votes,
      status: servers.status,
      currentPlayers: servers.currentPlayers,
    }).from(servers).where(inArray(servers.projectId, ids));
    return projs.map((p) => {
      const mine = srvs.filter((s) => s.projectId === p.id);
      return {
        id: p.id,
        slug: p.slug,
        name: p.name,
        description: p.description,
        verified: !!p.isVerified,
        servers: mine.length,
        online: mine.filter((s) => s.status === "online").length,
        players: mine.reduce((a, s) => a + Number(s.currentPlayers ?? 0), 0),
        votes: mine.reduce((a, s) => a + Number(s.votes ?? 0), 0),
        website: p.website ?? null,
        discord: p.discord ?? null,
        vk: p.vk ?? null,
      };
    });
  } catch {
    return [];
  }
}
export default async function ProjectsPage() {
  const list = await getProjects();
  return (
    <main className="min-h-screen bg-[#0A0A0B] text-white">
      <div className="mx-auto max-w-[1400px] px-4 py-10 sm:px-6">
        <div className="mb-8 border-b border-white/10 pb-6">
          <p className="label mb-2 text-[#FF6A00]">Проекты</p>
          <h1 className="font-display text-4xl font-black md:text-5xl">Серверные сети из каталога</h1>
          <p className="mt-3 max-w-3xl text-sm text-[#9AA3AF]">
            Здесь показываются реальные объединения серверов, которые GAMEPORT видит в мониторинге.
            Никаких выдуманных витрин: только проекты, привязанные к живым адресам и актуальному онлайну.
          </p>
        </div>
        {list.length === 0 ? (
          <div data-projects-state="empty" className="rounded-xl border border-dashed border-white/15 bg-[#121214] p-14 text-center">
            <Server className="mx-auto h-8 w-8 text-[#6B7268]" />
            <p className="font-display mt-4 text-2xl font-black text-white">Проекты пока не сформированы</p>
            <p className="mx-auto mt-2 max-w-xl text-sm text-[#9AA3AF]">
              Как только в каталоге появятся серверы, относящиеся к одной сети, GAMEPORT соберёт их в проект автоматически.
              Владелец сервера может начать с добавления сервера в мониторинг.
            </p>
            <Link
              href="/dashboard/add-server"
              className="mt-6 inline-flex min-h-[44px] items-center gap-2 rounded-md bg-[#FF6A00] px-5 py-2.5 text-sm font-bold text-black transition hover:bg-[#FF8A3D]"
            >
              Добавить сервер <ArrowUpRight className="h-4 w-4" />
            </Link>
          </div>
        ) : (
          <div data-projects-state="ok" className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {list.map((p) => (
              <article key={p.id} className="group flex flex-col rounded-xl border border-white/10 bg-[#121214] p-5 transition hover:border-[#FF6A00]/40">
                <div className="mb-4 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="font-display truncate text-xl font-black text-white group-hover:text-[#FF6A00]">{p.name}</h2>
                    <p className="label mt-1 text-[#6B7268]">/{p.slug}</p>
                  </div>
                  {p.verified && (
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#F59E0B]/15 px-2.5 py-1 text-xs font-black text-[#F59E0B]">
                      <Shield className="h-3.5 w-3.5" /> проверен
                    </span>
                  )}
                </div>
                <p className="line-clamp-3 text-sm text-[#9AA3AF]">{p.description ?? "Описание проекта пока не добавлено."}</p>
                <div className="mt-5 grid grid-cols-2 gap-3 border-t border-white/10 pt-4 text-sm">
                  <div>
                    <p className="label text-[#6B7268]">Серверов</p>
                    <p className="mt-1 inline-flex items-center gap-1.5 font-mono font-bold text-white">
                      <Server className="h-3.5 w-3.5 text-[#FF6A00]" /> {p.servers}
                    </p>
                  </div>
                  <div>
                    <p className="label text-[#6B7268]">Онлайн</p>
                    <p className="mt-1 inline-flex items-center gap-1.5 font-mono font-bold text-white">
                      <Users className="h-3.5 w-3.5 text-[#FF6A00]" /> {p.online}
                    </p>
                  </div>
                  <div>
                    <p className="label text-[#6B7268]">Игроков</p>
                    <p className="mt-1 font-mono font-bold text-[#FF6A00]">{p.players.toLocaleString("ru-RU")}</p>
                  </div>
                  <div>
                    <p className="label text-[#6B7268]">Голосов</p>
                    <p className="mt-1 inline-flex items-center gap-1.5 font-mono font-bold text-[#F59E0B]">
                      <Trophy className="h-3.5 w-3.5" /> {p.votes.toLocaleString("ru-RU")}
                    </p>
                  </div>
                </div>
                <div className="mt-5 flex flex-wrap gap-2 border-t border-white/10 pt-4">
                  {p.website && (
                    <a href={p.website} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 rounded-md border border-white/10 bg-white/5 px-3 py-2 text-xs font-bold text-[#9AA3AF] transition hover:border-[#FF6A00]/40 hover:text-white">
                      <Globe className="h-3.5 w-3.5" /> Сайт
                    </a>
                  )}
                  {p.discord && (
                    <a href={p.discord} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 rounded-md border border-white/10 bg-white/5 px-3 py-2 text-xs font-bold text-[#9AA3AF] transition hover:border-[#FF6A00]/40 hover:text-white">
                      <MessageSquare className="h-3.5 w-3.5" /> Discord
                    </a>
                  )}
                  {p.vk && (
                    <a href={p.vk} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 rounded-md border border-white/10 bg-white/5 px-3 py-2 text-xs font-bold text-[#9AA3AF] transition hover:border-[#FF6A00]/40 hover:text-white">
                      <ArrowUpRight className="h-3.5 w-3.5" /> VK
                    </a>
                  )}
                  <Link href="/servers" className="ml-auto inline-flex items-center gap-1.5 rounded-md bg-[#FF6A00]/10 px-3 py-2 text-xs font-bold text-[#FF6A00] transition hover:bg-[#FF6A00]/20">
                    Серверы <ArrowUpRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}