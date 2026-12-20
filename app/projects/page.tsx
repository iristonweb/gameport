import Link from "next/link";
import { sql } from "drizzle-orm";
import { ArrowUpRight, Globe, MessageSquare, Server, Shield, Trophy, Users } from "lucide-react";
import { db } from "../../packages/db/src/client";
export const metadata = {
  title: "Проекты - GAMEPORT",
  description: "Реальные серверные сети из мониторинга GAMEPORT: онлайн, игроки, голоса и связи проектов.",
};
export const dynamic = "force-dynamic";
type ProjectRow = {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  logo: string | null;
  website: string | null;
  discord: string | null;
  vk: string | null;
  verified: boolean;
  serverCount: number;
  onlineCount: number;
  players: number;
  votes: number;
};
async function getProjects(): Promise<ProjectRow[]> {
  try {
    const res = await db.execute(sql`
      SELECT
        p.id,
        p.slug,
        p.name,
        p.description,
        p.logo,
        p.website,
        p.discord,
        p.vk,
        p.is_verified AS verified,
        COUNT(s.id)::int AS "serverCount",
        COUNT(s.id) FILTER (WHERE s.status = 'online')::int AS "onlineCount",
        COALESCE(SUM(s.current_players) FILTER (WHERE s.status = 'online' AND NOT COALESCE(s.players_suspect, false)), 0)::int AS players,
        COALESCE(SUM(s.votes), 0)::int AS votes
      FROM projects p
      LEFT JOIN servers s ON s.project_id = p.id
      GROUP BY p.id
      HAVING COUNT(s.id) > 0
      ORDER BY players DESC, COUNT(s.id) DESC
      LIMIT 30
    `);
    const rows = ((res as any).rows ?? res) as any[];
    return rows.map((r) => ({
      id: String(r.id),
      slug: String(r.slug),
      name: String(r.name),
      description: r.description ? String(r.description) : null,
      logo: r.logo ? String(r.logo) : null,
      website: r.website ? String(r.website) : null,
      discord: r.discord ? String(r.discord) : null,
      vk: r.vk ? String(r.vk) : null,
      verified: Boolean(r.verified),
      serverCount: Number(r.serverCount ?? 0),
      onlineCount: Number(r.onlineCount ?? 0),
      players: Number(r.players ?? 0),
      votes: Number(r.votes ?? 0),
    }));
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
            GAMEPORT собирает проекты только из реальных серверов мониторинга. Никаких выдуманных витрин:
            сеть появляется, когда в каталоге есть несколько живых серверов одного бренда или домена.
          </p>
        </div>
        {list.length === 0 ? (
          <div data-projects-state="empty" className="rounded-xl border border-dashed border-white/15 bg-[#121214] p-14 text-center">
            <Server className="mx-auto h-8 w-8 text-[#6B7268]" />
            <p className="font-display mt-4 text-2xl font-black text-white">Проекты пока не сформированы</p>
            <p className="mx-auto mt-2 max-w-xl text-sm text-[#9AA3AF]">
              Как только в каталоге появится достаточно живых серверов одной сети, GAMEPORT соберёт проект автоматически.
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
                    <h2 className="font-display truncate text-xl font-black text-white">
                      <Link href={`/projects/${p.slug}`} className="transition group-hover:text-[#FF6A00]">
                        {p.name}
                      </Link>
                    </h2>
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
                      <Server className="h-3.5 w-3.5 text-[#FF6A00]" /> {p.serverCount}
                    </p>
                  </div>
                  <div>
                    <p className="label text-[#6B7268]">Онлайн</p>
                    <p className="mt-1 inline-flex items-center gap-1.5 font-mono font-bold text-white">
                      <Users className="h-3.5 w-3.5 text-[#FF6A00]" /> {p.onlineCount}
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
                  <Link href={`/projects/${p.slug}`} className="ml-auto inline-flex items-center gap-1.5 rounded-md bg-[#FF6A00]/10 px-3 py-2 text-xs font-bold text-[#FF6A00] transition hover:bg-[#FF6A00]/20">
                    Открыть проект <ArrowUpRight className="h-3.5 w-3.5" />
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