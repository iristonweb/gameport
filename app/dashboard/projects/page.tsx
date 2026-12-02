import Link from "next/link";
import { Plus, Shield, Server as ServerIcon, Trophy } from "lucide-react";
import { SectionCard, EmptyState } from "@/components/dashboard/StatCard";
import { getSessionUser } from "@/lib/auth/session";
import { getProjects } from "@/lib/dashboard/data";
export const metadata = { title: "Проекты - GAMEPORT" };
const DEMO: Awaited<ReturnType<typeof getProjects>> = [
  { id: "demo-1", name: "Территория", verified: true, servers: 3, votes: 2590 },
  { id: "demo-2", name: "BLACKOUT", verified: true, servers: 2, votes: 1990 },
];
export default async function ProjectsPage() {
  const user = (await getSessionUser())!;
  const projects = await getProjects(user.id);
  const list = projects && projects.length > 0 ? projects : (projects ?? DEMO)!;
  return (
    <div className="space-y-6">
      <SectionCard
        title="Проекты"
        sub="Серверные сети, привязанные к твоему аккаунту"
        action={<Link href="/dashboard/projects" className="flex items-center gap-1.5 rounded-md bg-[#0E2A1F] px-4 py-2 text-sm font-bold text-[#F2F1EA] hover:bg-[#143828]"><Plus className="h-4 w-4" /> Добавить</Link>}
      >
        {list.length === 0 ? (
          <EmptyState title="Проектов пока нет" text="Добавь первый сервер — заявка на модерации до 24 часов" />
        ) : (
          <div className="space-y-3">
            {list.map((p) => (
              <Link key={p.id} href="/servers" className="flex items-center gap-4 rounded-lg border border-[#161A17]/10 p-4 transition-colors hover:bg-[#F2F1EA]/60">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-lg bg-[#0E2A1F] font-display text-lg font-bold text-[#C9F24D]">
                  {p.name.slice(0, 1).toUpperCase()}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <h3 className="font-display truncate text-lg font-bold">{p.name}</h3>
                    {p.verified && <Shield className="h-4 w-4 text-[#0E2A1F]" />}
                  </div>
                  <p className="label mt-0.5">{p.verified ? "проверенный проект" : "на модерации"}</p>
                </div>
                <div className="hidden items-center gap-6 sm:flex">
                  <div className="text-right"><p className="font-mono text-sm font-bold">{p.servers}</p><p className="label">серверов</p></div>
                  <div className="text-right"><p className="font-mono text-sm font-bold flex items-center gap-1"><Trophy className="h-3 w-3 text-[#B45309]" />{p.votes}</p><p className="label">голосов</p></div>
                </div>
                <ServerIcon className="h-4 w-4 text-[#6B7268]" />
              </Link>
            ))}
          </div>
        )}
      </SectionCard>
      <SectionCard title="Как добавить сервер" sub="Три шага до места в мониторинге">
        <ol className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          {[
            ["01", "Укажи адрес", "IP, query-порт и игра. Мы сами определим параметры сервера."],
            ["02", "Пройди проверку", "Модератор убеждается, что проект живой и правила честные."],
            ["03", "Получай игроков", "Сервер попадает в мониторинг с автодонатом и API."],
          ].map(([n, t, d]) => (
            <li key={n} className="rounded-lg border border-[#161A17]/10 p-4">
              <p className="font-display text-2xl font-bold text-[#C9F24D]">{n}</p>
              <h3 className="font-display mt-2 text-lg font-bold">{t}</h3>
              <p className="mt-1 text-sm text-[#6B7268]">{d}</p>
            </li>
          ))}
        </ol>
      </SectionCard>
    </div>
  );
}
