"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { Bell, Check, Flame, Radio } from "lucide-react";
type Wipe = {
  id: string; serverId: string; server: string; game: string; gameSlug: string;
  when: string; type: string; description: string | null;
};
const WATCH_KEY = "gp:wipe-watch";
const TYPE_LABEL: Record<string, string> = { full: "Полный", map: "Карта", blueprint: "Чертежи", none: "Без вайпа" };
function useNow() {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  return now;
}
function pad(n: number) { return n.toString().padStart(2, "0"); }
function fmtLeft(ms: number) {
  if (ms <= 0) return null;
  const d = Math.floor(ms / 86400000);
  const h = Math.floor((ms % 86400000) / 3600000);
  const m = Math.floor((ms % 3600000) / 60000);
  const s = Math.floor((ms % 60000) / 1000);
  return { d, h, m, s, big: d > 0 };
}
function useWatch() {
  const [watch, setWatch] = useState<Set<string>>(new Set());
  useEffect(() => {
    try {
      const raw = localStorage.getItem(WATCH_KEY);
      if (raw) setWatch(new Set(JSON.parse(raw)));
    } catch {}
  }, []);
  const toggle = (id: string) => setWatch((prev) => {
    const n = new Set(prev);
    if (n.has(id)) n.delete(id); else n.add(id);
    try { localStorage.setItem(WATCH_KEY, JSON.stringify(Array.from(n))); } catch {}
    return n;
  });
  return { watch, toggle };
}
export default function WipeList({ items }: { items: Wipe[] }) {
  const now = useNow();
  const { watch, toggle } = useWatch();
  const [game, setGame] = useState("ALL");
  const games = useMemo(() => ["ALL", ...Array.from(new Set(items.map((i) => i.game)))], [items]);
  const filtered = useMemo(
    () => items.filter((i) => game === "ALL" || i.game === game).sort((a, b) => +new Date(a.when) - +new Date(b.when)),
    [items, game],
  );
  const future = filtered.filter((i) => +new Date(i.when) > now);
  const past = filtered.filter((i) => +new Date(i.when) <= now).slice(0, 8);
  const hero = future[0];
  return (
    <div>
      {hero && (() => {
        const left = +new Date(hero.when) - now;
        const t = fmtLeft(left)!;
        return (
          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}
            className="relative mb-8 overflow-hidden rounded-2xl border border-[#FF6A00]/30 bg-gradient-to-br from-[#1A1208] via-[#121214] to-[#0A0A0B] p-6 md:p-8">
            <div className="absolute -right-10 -top-10 h-48 w-48 rounded-full bg-[#FF6A00]/10 blur-3xl" />
            <div className="relative flex flex-wrap items-center justify-between gap-6">
              <div className="min-w-0">
                <p className="label mb-2 flex items-center gap-2 text-[#FF8A3D]"><Flame className="h-4 w-4" /> Ближайший вайп</p>
                <Link href={`/servers/${hero.serverId}`} className="font-display block truncate text-2xl font-black text-white hover:text-[#FF6A00] md:text-3xl">{hero.server}</Link>
                <p className="label mt-1">{hero.game} · {TYPE_LABEL[hero.type] ?? hero.type}{hero.description ? " · " + hero.description : ""}</p>
              </div>
              <div className="text-right">
                <p className="font-mono text-4xl font-black tabular-nums text-[#FF6A00] md:text-5xl">
                  {t.big ? `${t.d}д ${pad(t.h)}ч` : `${pad(t.h)}:${pad(t.m)}:${pad(t.s)}`}
                </p>
                <p className="label mt-1">{new Date(hero.when).toLocaleString("ru-RU", { day: "2-digit", month: "long", hour: "2-digit", minute: "2-digit" })} МСК</p>
                <button onClick={() => toggle(hero.id)}
                  className={`mt-3 inline-flex items-center gap-2 rounded-md border px-4 py-2 text-sm font-bold transition ${watch.has(hero.id) ? "border-[#FF6A00] bg-[#FF6A00] text-black" : "border-white/15 bg-white/5 text-white hover:border-[#FF6A00]/50"}`}>
                  {watch.has(hero.id) ? <Check className="h-4 w-4" /> : <Bell className="h-4 w-4" />}
                  {watch.has(hero.id) ? "Следишь" : "Напомнить"}
                </button>
              </div>
            </div>
          </motion.div>
        );
      })()}
      <div className="mb-6 flex flex-wrap gap-2">
        {games.map((g) => (
          <button key={g} onClick={() => setGame(g)}
            className={`rounded-md border px-3 py-2 text-xs font-semibold uppercase tracking-wide transition-colors ${game === g ? "border-[#FF6A00] bg-[#FF6A00]/15 text-[#FF8A3D]" : "border-white/10 text-[#9A9186] hover:bg-white/5"}`}>
            {g === "ALL" ? "Все игры" : g}
          </button>
        ))}
      </div>
      <div className="overflow-hidden rounded-lg border border-white/10 bg-[#121214]">
        {future.map((w, i) => {
          const left = +new Date(w.when) - now;
          const t = fmtLeft(left)!;
          return (
            <div key={w.id} className={`flex flex-wrap items-center gap-4 px-5 py-4 ${i !== future.length - 1 ? "border-b border-white/5" : ""}`}>
              <div className="w-24 shrink-0">
                <p className="font-display text-xl font-bold leading-none">{new Date(w.when).getDate()} {new Date(w.when).toLocaleDateString("ru-RU", { month: "short" })}</p>
                <p className="label mt-1">{new Date(w.when).toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" })} МСК</p>
              </div>
              <span className="shrink-0 rounded bg-white/5 px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-[#9A9186]">{w.game}</span>
              <div className="min-w-0 flex-1">
                <Link href={`/servers/${w.serverId}`} className="font-display block truncate text-lg font-bold hover:text-[#FF6A00]">{w.server}</Link>
                {w.description && <p className="label mt-0.5">{w.description}</p>}
              </div>
              <span className="label hidden sm:block">{TYPE_LABEL[w.type] ?? w.type}</span>
              <span className={`w-32 shrink-0 text-right font-mono text-sm font-bold tabular-nums ${left < 86400000 ? "text-[#FFB020]" : "text-white"}`}>
                {t.big ? `${t.d}д ${pad(t.h)}ч ${pad(t.m)}м` : `${pad(t.h)}:${pad(t.m)}:${pad(t.s)}`}
              </span>
              <button onClick={() => toggle(w.id)}
                className={`grid h-8 w-8 shrink-0 place-items-center rounded-md border transition-colors ${watch.has(w.id) ? "border-[#FF6A00] bg-[#FF6A00] text-black" : "border-white/10 text-[#9A9186] hover:bg-white/5"}`}
                title="Напомнить за час до вайпа">
                {watch.has(w.id) ? <Check className="h-4 w-4" /> : <Bell className="h-4 w-4" />}
              </button>
            </div>
          );
        })}
        {future.length === 0 && (
          <div className="px-5 py-16 text-center">
            <p className="font-display text-2xl font-bold">Вайпов по этому фильтру нет</p>
            <p className="label mt-2">Владельцы, обновите даты вайпов в кабинете</p>
          </div>
        )}
      </div>
      {past.length > 0 && (
        <>
          <p className="label mb-3 mt-8 flex items-center gap-2"><Radio className="h-4 w-4 text-[#FF6A00]" /> Недавно перезалились</p>
          <div className="overflow-hidden rounded-lg border border-white/10 bg-[#121214]">
            {past.map((w) => (
              <div key={w.id} className="flex flex-wrap items-center gap-4 border-b border-white/5 px-5 py-3 last:border-0">
                <span className="relative flex h-2 w-2 shrink-0"><span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#10B981] opacity-60" /><span className="relative inline-flex h-2 w-2 rounded-full bg-[#10B981]" /></span>
                <p className="label w-24 shrink-0">{new Date(w.when).toLocaleDateString("ru-RU")}</p>
                <span className="shrink-0 rounded bg-white/5 px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-[#9A9186]">{w.game}</span>
                <Link href={`/servers/${w.serverId}`} className="min-w-0 flex-1 truncate text-sm font-semibold hover:text-[#FF6A00]">{w.server}</Link>
                <span className="label text-[#10B981]">чистый старт</span>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}