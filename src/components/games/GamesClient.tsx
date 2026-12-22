"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { motion, MotionConfig } from "framer-motion";
import LiveNumber from "@/components/motion/LiveNumber";
import { Search, Users, Server as ServerIcon, Crown } from "lucide-react";
import type { GameCard } from "@/lib/games-catalog";
export default function GamesClient({ rows, loadError = false }: { rows: GameCard[]; loadError?: boolean }) {
  const [q, setQ] = useState("");
  const [genre, setGenre] = useState("ALL");
  const [visible, setVisible] = useState(24);
  const genres = useMemo(() => ["ALL", ...Array.from(new Set(rows.map((r) => (r.genre ?? "other").toUpperCase())))], [rows]);
  const filtered = useMemo(() => {
    const v = q.trim().toLowerCase();
    return rows.filter((r) => {
      const okQ = !v || r.name.toLowerCase().includes(v) || r.slug.toLowerCase().includes(v);
      const okG = genre === "ALL" || (r.genre ?? "other").toUpperCase() === genre;
      return okQ && okG;
    });
  }, [rows, q, genre]);
  const shown = filtered.slice(0, visible);
  const state = loadError ? "error" : rows.length === 0 ? "empty" : "ok";
  return (
    <MotionConfig reducedMotion="user"><div className="mx-auto max-w-[1400px] px-4 py-10 sm:px-6" data-games-state={state}>
      <div className="mb-8 border-b border-white/10 pb-6">
        <p className="label mb-2 text-[#9AA3AF]">01 / Выбери мир</p>
        <h1 className="font-display text-4xl font-black text-white sm:text-5xl md:text-6xl">Игры</h1>
        <p className="mt-3 max-w-2xl text-sm text-[#9AA3AF]">Живые серверы по играм: онлайн, пинг и история. Без фейков и подмены данных.</p>
      </div>
      {state === "error" && (
        <div className="mb-6 rounded-xl border border-[#FFB020]/30 bg-[#FFB020]/10 p-4 text-sm font-bold text-[#FFB020]">
          Каталог игр временно недоступен. Обнови страницу через минуту.
        </div>
      )}
      <div className="mb-6 flex flex-wrap items-center gap-3 rounded-xl border border-white/10 bg-[#121214] p-3">
        <div className="flex min-w-[240px] flex-1 items-center gap-2 rounded-md bg-[#17171A] px-3 py-2 ring-1 ring-white/10 focus-within:ring-[#FF6A00]/60">
          <Search className="h-4 w-4 text-[#9A9186]" />
          <input type="search" value={q} onChange={(e) => { setQ(e.target.value); setVisible(24); }} placeholder="Название игры…" className="w-full bg-transparent text-base text-white outline-none placeholder:text-[#9A9186]" />
        </div>
        <div className="flex flex-wrap gap-2">
          {genres.map((g) => (
            <button key={g} aria-pressed={genre === g} onClick={() => { setGenre(g); setVisible(24); }} className={`min-h-[40px] rounded-md border px-3 py-2 text-xs font-semibold uppercase tracking-wide transition ${genre === g ? "border-[#FF6A00] bg-[#FF6A00]/15 text-[#FF8A3D]" : "border-white/10 text-[#9AA3AF] hover:bg-white/5 hover:text-white"}`}>
              {g === "ALL" ? "Все" : g}
            </button>
          ))}
        </div>
      </div>
      <p className="label mb-4 text-[#9AA3AF]">Найдено: {filtered.length} / {rows.length}</p>
      {filtered.length === 0 && state !== "empty" ? (
        <div className="rounded-xl border border-dashed border-white/15 bg-[#121214] p-14 text-center">
          <p className="font-display text-2xl font-black text-white">Ничего не найдено</p>
          <p className="label mt-2 text-[#9A9186]">Попробуй другое название или сбрось фильтры</p>
          <button onClick={() => { setQ(""); setGenre("ALL"); setVisible(24); }} className="mt-6 inline-flex min-h-[44px] items-center rounded-md border border-[#FF6A00]/40 bg-[#FF6A00]/10 px-5 text-sm font-bold text-[#FF8A3D] transition hover:bg-[#FF6A00]/20">Сбросить фильтры</button>
        </div>
      ) : state === "empty" ? (
        <div className="rounded-xl border border-dashed border-white/15 bg-[#121214] p-16 text-center">
          <p className="font-display text-2xl font-black text-white">Каталог игр наполняется</p>
          <p className="label mt-2 text-[#9A9186]">Скоро здесь появятся миры с живыми серверами</p>
        </div>
      ) : (
        <>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {shown.map((g, i) => (
              <motion.div key={g.id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(i, 8) * 0.04, duration: 0.3 }}>
                <Link href={`/games/${g.slug}`} className="gp-tilt group block overflow-hidden rounded-xl border border-white/10 bg-[#121214] transition hover:border-[#FF6A00]/40">
                  <div className="relative aspect-[16/9] overflow-hidden">
                    {g.cover ? (
                      <img src={g.cover} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover opacity-70 transition duration-500 group-hover:scale-105 group-hover:opacity-90" />
                    ) : (
                      <div className="h-full w-full bg-gradient-to-br from-[#0A0A0B] via-[#121214] to-[#0A0A0B]" />
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-[#0A0A0B] via-transparent to-transparent" />
                    {g.featured && <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-[#FFB020]/20 px-2.5 py-1 text-xs font-black text-[#FFB020]"><Crown className="h-3 w-3" />TOP</span>}
                  </div>
                  <div className="p-4">
                    <h2 className="font-display truncate text-lg font-black text-white group-hover:text-[#FF6A00]">{g.name}</h2>
                    {g.description && <p className="mt-1 line-clamp-2 text-xs text-[#9AA3AF]">{g.description}</p>}
                    <div className="mt-3 flex items-center justify-between text-xs">
                      <span className="inline-flex items-center gap-1.5 font-mono text-[#9AA3AF]"><ServerIcon className="h-3.5 w-3.5" /><LiveNumber value={Number(g.servers || 0)} /></span>
                      <span className="inline-flex items-center gap-1.5 font-mono text-[#FF8A3D]"><Users className="h-3.5 w-3.5" /><LiveNumber value={Number(g.players || 0)} intro /></span>
                    </div>
                  </div>
                </Link>
              </motion.div>
            ))}
          </div>
          {visible < filtered.length && (
            <div className="mt-8 text-center">
              <button onClick={() => setVisible((v) => v + 24)} className="inline-flex min-h-[48px] items-center rounded-md border border-white/15 bg-white/5 px-6 py-3 text-base font-bold text-white transition hover:border-[#FF6A00]/50">
                Показать ещё
              </button>
            </div>
          )}
        </>
      )}
    </div></MotionConfig>
  );
}