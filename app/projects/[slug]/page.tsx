import Link from "next/link";
import { notFound } from "next/navigation";
import { sql } from "drizzle-orm";
import { ArrowLeft, ArrowUpRight, Globe, MessageSquare, Plug, Radar, Server, Shield, ShoppingCart, Trophy, Users } from "lucide-react";
import { db } from "../../../packages/db/src/client";
export const dynamic = "force-dynamic";
type Project = {
  id: string; slug: string; name: string; description: string | null; banner: string | null;
  website: string | null; discord: string | null; vk: string | null; verified: boolean;
};
type Agg = { total: number; online: number; players: number; votes: number };
type ServerItem = {
  id: string; name: string; endpoint: string; status: string;
  players: number; maxPlayers: number; map: string | null; mode: string | null;
  votes: number; ping: number | null; suspect: boolean; vip: boolean; game: string;
};
async function getProject(slug: string): Promise<Project | null> {
  try {
    const res = await db.execute(sql`
      SELECT id, slug, name, description, banner, website, discord, vk, is_verified AS verified
      FROM projects WHERE slug = ${slug} LIMIT 1
    `);
    const rows = ((res as any).rows ?? res) as any[];
    const r = rows[0];
    if (!r) return null;
    return {
      id: String(r.id), slug: String(r.slug), name: String(r.name),
      description: r.description ? String(r.description) : null,
      banner: r.banner ? String(r.banner) : null,
      website: r.website ? String(r.website) : null,
      discord: r.discord ? String(r.discord) : null,
      vk: r.vk ? String(r.vk) : null,
      verified: Boolean(r.verified),
    };
  } catch { return null; }
}
async function getAgg(projectId: string): Promise<Agg> {
  try {
    const res = await db.execute(sql`
      SELECT COUNT(*)::int AS total,
             COUNT(*) FILTER (WHERE status = 'online')::int AS online,
             COALESCE(SUM(current_players) FILTER (WHERE status='online' AND NOT COALESCE(players_suspect,false)),0)::int AS players,
             COALESCE(SUM(votes),0)::int AS votes
      FROM servers WHERE project_id = ${projectId}::uuid
    `);
    const r = (((res as any).rows ?? res) as any[])[0] ?? {};
    return { total: Number(r.total ?? 0), online: Number(r.online ?? 0), players: Number(r.players ?? 0), votes: Number(r.votes ?? 0) };
  } catch { return { total: 0, online: 0, players: 0, votes: 0 }; }
}
async function getServers(projectId: string): Promise<ServerItem[]> {
  try {
    const res = await db.execute(sql`
      SELECT s.id, s.name,
             (s.address || ':' || s.port::text) AS endpoint,
             s.status,
             COALESCE(s.current_players,0)::int AS players,
             COALESCE(s.max_players,0)::int AS "maxPlayers",
             s.map, s.game_mode AS mode,
             COALESCE(s.votes,0)::int AS votes,
             s.ping_ms AS ping,
             COALESCE(s.players_suspect,false) AS suspect,
             COALESCE(s.is_vip,false) AS vip,
             g.name AS game
      FROM servers s JOIN games g ON g.id = s.game_id
      WHERE s.project_id = ${projectId}::uuid
      ORDER BY CASE WHEN COALESCE(s.players_suspect,false) THEN 1 ELSE 0 END,
               COALESCE(s.current_players,0) DESC
      LIMIT 100
    `);
    const rows = ((res as any).rows ?? res) as any[];
    return rows.map((r) => ({
      id: String(r.id), name: String(r.name), endpoint: String(r.endpoint),
      status: String(r.status ?? "unknown"),
      players: Number(r.players ?? 0), maxPlayers: Number(r.maxPlayers ?? 0),
      map: r.map ? String(r.map) : null, mode: r.mode ? String(r.mode) : null,
      votes: Number(r.votes ?? 0), ping: r.ping == null ? null : Number(r.ping),
      suspect: Boolean(r.suspect), vip: Boolean(r.vip), game: String(r.game ?? "Игра"),
    }));
  } catch { return []; }
}
export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const p = await getProject(slug);
  if (!p) return { title: "Проект не найден - GAMEPORT" };
  return { title: `${p.name} - GAMEPORT`, description: p.description ?? `Серверная сеть ${p.name} в мониторинге GAMEPORT.` };
}
export default async function ProjectPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const project = await getProject(slug);
  if (!project) notFound();
  const [agg, servers] = await Promise.all([getAgg(project.id), getServers(project.id)]);
  return (
    <main className="min-h-screen bg-[#0A0A0B] text-white">
      <div className="mx-auto max-w-[1400px] px-4 py-10 sm:px-6">
        <Link href="/projects" className="label mb-6 inline-flex items-center gap-2 text-[#9AA3AF] transition hover:text-[#FF6A00]">
          <ArrowLeft className="h-4 w-4" /> Все проекты
        </Link>
        <div className="border-b border-white/10 pb-8">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0">
              <p className="label mb-2 text-[#FF6A00]">Проект</p>
              <h1 className="font-display text-4xl font-black md:text-5xl">{project.name}</h1>
              <p className="label mt-2 text-[#9A9186]">/{project.slug}</p>
            </div>
            {project.verified && (
              <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#FFB020]/15 px-3 py-1.5 text-sm font-black text-[#FFB020]">
                <Shield className="h-4 w-4" /> проверенная сеть
              </span>
            )}
          </div>
          <p className="mt-5 max-w-4xl text-sm leading-relaxed text-[#9AA3AF]">
            {project.banner && (
        <div className="mb-6 overflow-hidden rounded-xl border border-white/10 bg-black/20">
          <img src={project.banner} alt="" className="h-48 w-full object-cover md:h-72" />
        </div>
      )}
      {project.description ?? "Описание проекта пока не добавлено. GAMEPORT показывает только реальные серверы этой сети."}
          </p>
          <div className="mt-6 flex flex-wrap gap-2">
            <Link
              href={`/servers?project=${project.slug}`}
              className="inline-flex items-center gap-1.5 rounded-md bg-[#FF6A00] px-4 py-2 text-sm font-bold text-black transition hover:bg-[#FF8A3D]"
            >
              <Radar className="h-4 w-4" /> Открыть в мониторинге
            </Link>
            {project.website && (
              <a href={project.website} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 rounded-md border border-white/10 bg-white/5 px-4 py-2 text-sm font-bold text-[#9AA3AF] transition hover:border-[#FF6A00]/40 hover:text-white">
                <Globe className="h-4 w-4" /> Сайт проекта
              </a>
            )}
            {project.discord && (
              <a href={project.discord} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 rounded-md border border-white/10 bg-white/5 px-4 py-2 text-sm font-bold text-[#9AA3AF] transition hover:border-[#FF6A00]/40 hover:text-white">
                <MessageSquare className="h-4 w-4" /> Discord
              </a>
            )}
            {project.vk && (
              <a href={project.vk} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 rounded-md border border-white/10 bg-white/5 px-4 py-2 text-sm font-bold text-[#9AA3AF] transition hover:border-[#FF6A00]/40 hover:text-white">
                <ArrowUpRight className="h-4 w-4" /> VK
              </a>
            )}
          </div>
        </div>
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-white/10 bg-[#121214] p-5">
            <p className="label mb-1">Серверов</p>
            <p className="font-display text-3xl font-black text-[#FF6A00]">{agg.total}</p>
          </div>
          <div className="rounded-xl border border-white/10 bg-[#121214] p-5">
            <p className="label mb-1">Онлайн</p>
            <p className="font-display text-3xl font-black text-white">{agg.online}</p>
          </div>
          <div className="rounded-xl border border-white/10 bg-[#121214] p-5">
            <p className="label mb-1">Игроков</p>
            <p className="font-display text-3xl font-black text-[#FF6A00]">{agg.players.toLocaleString("ru-RU")}</p>
          </div>
          <div className="rounded-xl border border-white/10 bg-[#121214] p-5">
            <p className="label mb-1">Голосов</p>
            <p className="font-display inline-flex items-center gap-2 text-3xl font-black text-[#FFB020]">
              <Trophy className="h-6 w-6" /> {agg.votes.toLocaleString("ru-RU")}
            </p>
          </div>
        </div>
        <section className="mt-10">
          <div className="mb-4 flex items-center justify-between gap-3">
            <h2 className="font-display text-2xl font-black">Серверы сети</h2>
            <p className="label text-[#9A9186]">Показано {Math.min(servers.length, 100)} из {agg.total}</p>
          </div>
          {servers.length === 0 ? (
            <div data-project-detail="empty" className="rounded-xl border border-dashed border-white/15 bg-[#121214] p-12 text-center">
              <Server className="mx-auto h-8 w-8 text-[#9A9186]" />
              <p className="font-display mt-4 text-xl font-black text-white">Серверы пока не привязаны</p>
            </div>
          ) : (
            <div data-project-detail="ok" className="space-y-3">
              {servers.map((s) => (
                <div key={s.id} className="group rounded-xl border border-white/10 bg-[#121214] p-5 transition hover:border-[#FF6A00]/40">
                  <div className="flex flex-col gap-4 lg:flex-row lg:items-center">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link href={`/servers/${s.id}`} className="font-display truncate text-lg font-black text-white transition group-hover:text-[#FF6A00]">
                          {s.name}
                        </Link>
                        {s.vip && <span className="rounded border border-[#FFB020]/40 bg-[#FFB020]/15 px-1.5 py-0.5 text-[10px] font-black uppercase text-[#FFB020]">VIP</span>}
                        {s.suspect && <span title="Аномальный онлайн - возможен бот-фарм." className="rounded border border-[#FFB020]/40 bg-[#FFB020]/15 px-1.5 py-0.5 text-[10px] font-black uppercase text-[#FFB020]">боты?</span>}
                      </div>
                      <p className="label mt-1 text-[#9A9186]">{s.game} · <span className="font-mono">{s.endpoint}</span></p>
                      <p className="mt-2 truncate text-sm text-[#9AA3AF]">{s.map ?? "карта не определена"} · {s.mode ?? "режим не указан"}</p>
                    </div>
                    <div className="grid shrink-0 grid-cols-2 gap-4 text-sm sm:grid-cols-4">
                      <div>
                        <p className="label text-[#9A9186]">Статус</p>
                        <p className={"mt-1 font-mono font-bold " + (s.status === "online" ? "text-[#FF6A00]" : "text-[#FF4D4D]")}>{s.status}</p>
                      </div>
                      <div>
                        <p className="label text-[#9A9186]">Игроки</p>
                        <p className="mt-1 inline-flex items-center gap-1.5 font-mono font-bold text-white">
                          <Users className="h-3.5 w-3.5 text-[#FF6A00]" /> {s.players}/{s.maxPlayers}
                        </p>
                      </div>
                      <div>
                        <p className="label text-[#9A9186]">Голоса</p>
                        <p className="mt-1 font-mono font-bold text-[#FFB020]">{s.votes}</p>
                      </div>
                      <div>
                        <p className="label text-[#9A9186]">Пинг</p>
                        <p className="mt-1 font-mono font-bold text-white">{s.ping == null ? "-" : s.ping + " ms"}</p>
                      </div>
                    </div>
                  </div>
                  <div className="mt-4 flex flex-wrap gap-2 border-t border-white/10 pt-4">
                    <a
                      data-project-connect="1"
                      href={`steam://connect/${s.endpoint}`}
                      className="inline-flex items-center gap-1.5 rounded-md bg-[#FF6A00] px-3 py-2 text-xs font-bold text-black transition hover:bg-[#FF8A3D]"
                    >
                      <Plug className="h-3.5 w-3.5" /> Подключиться
                    </a>
                    <Link href={`/servers/${s.id}/shop`} className="inline-flex items-center gap-1.5 rounded-md border border-white/10 bg-white/5 px-3 py-2 text-xs font-bold text-[#9AA3AF] transition hover:border-[#FF6A00]/40 hover:text-white">
                      <ShoppingCart className="h-3.5 w-3.5" /> Магазин
                    </Link>
                    <Link href={`/servers/${s.id}`} className="ml-auto inline-flex items-center gap-1.5 rounded-md bg-[#FF6A00]/10 px-3 py-2 text-xs font-bold text-[#FF6A00] transition hover:bg-[#FF6A00]/20">
                      Карточка сервера <ArrowUpRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}