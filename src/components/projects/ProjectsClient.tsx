"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { motion, MotionConfig } from "framer-motion";
import {
  ArrowUpRight,
  Globe,
  MessageSquare,
  RotateCcw,
  Search,
  Server,
  Shield,
  Trophy,
  Users,
  X,
} from "lucide-react";
export type ProjectRow = {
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
type SortKey = "players" | "servers" | "votes" | "name";
const SORT_LABEL: Record<SortKey, string> = {
  players: "Игроки",
  servers: "Серверы",
  votes: "Голоса",
  name: "По алфавиту",
};
function fmt(n: number): string {
  return n.toLocaleString("ru-RU");
}
export default function ProjectsClient({ rows }: { rows: ProjectRow[] }) {
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<SortKey>("players");
  const [onlyVerified, setOnlyVerified] = useState(false);
  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    let list = rows.filter((p) => {
      const okQ =
        !term ||
        p.name.toLowerCase().includes(term) ||
        p.slug.toLowerCase().includes(term) ||
        String(p.description ?? "").toLowerCase().includes(term);
      const okV = !onlyVerified || p.verified;
      return okQ && okV;
    });
    list = [...list].sort((a, b) => {
      if (sort === "servers") return b.serverCount - a.serverCount;
      if (sort === "votes") return b.votes - a.votes;
      if (sort === "name") return a.name.localeCompare(b.name, "ru");
      return b.players - a.players;
    });
    return list;
  }, [rows, q, sort, onlyVerified]);
  const state = rows.length === 0 ? "empty" : filtered.length === 0 ? "no-results" : "ok";
  return (
    <MotionConfig reducedMotion="user">
      <div data-projects-state={state} className="mx-auto max-w-[1400px] px-4 py-10 sm:px-6">
        <div className="mb-8 border-b border-white/10 pb-6">
          <p className="label mb-2 text-[#FF6A00]">Проекты</p>
          <h1 className="font-display text-4xl font-black md:text-5xl">Серверные сети из каталога</h1>
          <p className="mt-3 max-w-3xl text-sm text-[#9AA3AF]">
            GAMEPORT собирает проекты только из реальных серверов мониторинга. Никаких выдуманных витрин:
            сеть появляется, когда в каталоге есть живые серверы одного бренда или домена.
          </p>
        </div>
        {state === "empty" ? (
          <div className="rounded-xl border border-dashed border-white/15 bg-[#121214] p-14 text-center">
            <Server className="mx-auto h-8 w-8 text-[#9A9186]" />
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
          <>
            <div className="mb-6 rounded-xl border border-white/10 bg-[#121214] p-3">
              <div className="flex flex-wrap items-center gap-3">
                <div className="flex min-w-[240px] flex-1 items-center gap-2 rounded-md bg-[#17171A] px-3 py-2 ring-1 ring-white/10 focus-within:ring-[#FF6A00]/60">
                  <Search className="h-4 w-4 text-[#9A9186]" />
                  <input
                    type="search"
                    value={q}
                    onChange={(e) => setQ(e.target.value)}
                    placeholder="Поиск сети: название, slug, описание…"
                    className="w-full bg-transparent text-base text-white outline-none placeholder:text-[#9A9186]"
                  />
                  {q && (
                    <button
                      type="button"
                      onClick={() => setQ("")}
                      className="grid h-7 w-7 shrink-0 place-items-center rounded-md text-[#9A9186] transition hover:bg-white/5 hover:text-white"
                      title="Очистить"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
                <select
                  value={sort}
                  onChange={(e) => setSort(e.target.value as SortKey)}
                  className="min-h-[40px] rounded-md border border-white/10 bg-[#17171A] px-3 text-xs font-semibold uppercase tracking-wide text-white outline-none focus:border-[#FF6A00]/60"
                >
                  {(Object.keys(SORT_LABEL) as SortKey[]).map((k) => (
                    <option key={k} value={k}>{SORT_LABEL[k]}</option>
                  ))}
                </select>
                <button
                  type="button"
                  aria-pressed={onlyVerified}
                  onClick={() => setOnlyVerified((v) => !v)}
                  className={`inline-flex min-h-[40px] items-center gap-2 rounded-md border px-3 text-xs font-bold uppercase tracking-wide transition ${
                    onlyVerified
                      ? "border-[#FFB020]/45 bg-[#FFB020]/12 text-[#FFB020]"
                      : "border-white/10 text-[#9AA3AF] hover:bg-white/5 hover:text-white"
                  }`}
                >
                  <Shield className="h-3.5 w-3.5" /> Проверенные
                </button>
              </div>
            </div>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <p className="label text-[#9AA3AF]">Найдено: {filtered.length} / {rows.length}</p>
              {(q || onlyVerified || sort !== "players") && (
                <button
                  onClick={() => {
                    setQ("");
                    setOnlyVerified(false);
                    setSort("players");
                  }}
                  className="inline-flex min-h-[36px] items-center gap-2 rounded-md border border-white/10 bg-white/5 px-3 text-xs font-bold text-[#9AA3AF] transition hover:text-white"
                >
                  <RotateCcw className="h-3.5 w-3.5" /> Сбросить
                </button>
              )}
            </div>
            {state === "no-results" ? (
              <div className="rounded-xl border border-dashed border-white/15 bg-[#121214] p-14 text-center">
                <p className="font-display text-2xl font-black text-white">Ничего не найдено</p>
                <p className="label mt-2 text-[#9A9186]">Попробуй другой запрос или отключи фильтр проверенных сетей.</p>
              </div>
            ) : (
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {filtered.map((p, i) => (
                  <motion.article
                    key={p.id}
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: Math.min(i, 8) * 0.04, duration: 0.3 }}
                    className="lift group flex flex-col rounded-xl border border-white/10 bg-[#121214] p-5 transition hover:border-[#FF6A00]/40"
                  >
                    <div className="mb-4 flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h2 className="font-display truncate text-xl font-black text-white">
                          <Link href={`/projects/${p.slug}`} className="transition group-hover:text-[#FF6A00]">
                            {p.name}
                          </Link>
                        </h2>
                        <p className="label mt-1 text-[#9A9186]">/{p.slug}</p>
                      </div>
                      {p.verified && (
                        <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#FFB020]/15 px-2.5 py-1 text-xs font-black text-[#FFB020]">
                          <Shield className="h-3.5 w-3.5" /> проверен
                        </span>
                      )}
                    </div>
                    <p className="line-clamp-3 text-sm text-[#9AA3AF]">
                      {p.description ?? "Описание проекта пока не добавлено."}
                    </p>
                    <div className="mt-5 grid grid-cols-2 gap-3 border-t border-white/10 pt-4 text-sm">
                      <div>
                        <p className="label text-[#9A9186]">Серверов</p>
                        <p className="mt-1 inline-flex items-center gap-1.5 font-mono font-bold text-white">
                          <Server className="h-3.5 w-3.5 text-[#FF6A00]" /> {p.serverCount}
                        </p>
                      </div>
                      <div>
                        <p className="label text-[#9A9186]">Онлайн</p>
                        <p className="mt-1 inline-flex items-center gap-1.5 font-mono font-bold text-white">
                          <Users className="h-3.5 w-3.5 text-[#FF6A00]" /> {p.onlineCount}
                        </p>
                      </div>
                      <div>
                        <p className="label text-[#9A9186]">Игроков</p>
                        <p className="mt-1 font-mono font-bold text-[#FF6A00]">{fmt(p.players)}</p>
                      </div>
                      <div>
                        <p className="label text-[#9A9186]">Голосов</p>
                        <p className="mt-1 inline-flex items-center gap-1.5 font-mono font-bold text-[#FFB020]">
                          <Trophy className="h-3.5 w-3.5" /> {fmt(p.votes)}
                        </p>
                      </div>
                    </div>
                    <div className="mt-5 flex flex-wrap gap-2 border-t border-white/10 pt-4">
                      {p.website && (
                        <a
                          href={p.website}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1.5 rounded-md border border-white/10 bg-white/5 px-3 py-2 text-xs font-bold text-[#9AA3AF] transition hover:border-[#FF6A00]/40 hover:text-white"
                        >
                          <Globe className="h-3.5 w-3.5" /> Сайт
                        </a>
                      )}
                      {p.discord && (
                        <a
                          href={p.discord}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1.5 rounded-md border border-white/10 bg-white/5 px-3 py-2 text-xs font-bold text-[#9AA3AF] transition hover:border-[#FF6A00]/40 hover:text-white"
                        >
                          <MessageSquare className="h-3.5 w-3.5" /> Discord
                        </a>
                      )}
                      {p.vk && (
                        <a
                          href={p.vk}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1.5 rounded-md border border-white/10 bg-white/5 px-3 py-2 text-xs font-bold text-[#9AA3AF] transition hover:border-[#FF6A00]/40 hover:text-white"
                        >
                          <ArrowUpRight className="h-3.5 w-3.5" /> VK
                        </a>
                      )}
                      <Link
                        href={`/projects/${p.slug}`}
                        className="ml-auto inline-flex items-center gap-1.5 rounded-md bg-[#FF6A00]/10 px-3 py-2 text-xs font-bold text-[#FF6A00] transition hover:bg-[#FF6A00]/20"
                      >
                        Открыть проект <ArrowUpRight className="h-3.5 w-3.5" />
                      </Link>
                    </div>
                  </motion.article>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </MotionConfig>
  );
}