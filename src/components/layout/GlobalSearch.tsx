"use client";
import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent as RKey } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { Gamepad2, Radar, Search, Users, Wifi, X } from "lucide-react";
type G = { id: string; slug: string; name: string; cover: string | null; server_count: number; total_players: number };
type S = { id: string; name: string; address: string; port: number; game_name: string | null; game_cover: string | null; players: number; max_players: number; status: string; map: string | null; ping: number | null; votes: number; vip: boolean; suspect: boolean };
type Row = { kind: "game"; href: string; g: G } | { kind: "server"; href: string; s: S };
const fmt = (n: number) => n.toLocaleString("ru-RU");
export default function GlobalSearch() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [loading, setLoading] = useState(false);
  const [games, setGames] = useState<G[]>([]);
  const [servers, setServers] = useState<S[]>([]);
  const [idx, setIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const rows = useMemo<Row[]>(() => [
    ...games.map((g) => ({ kind: "game" as const, href: `/games/${g.slug}`, g })),
    ...servers.map((s) => ({ kind: "server" as const, href: `/servers/${s.id}`, s })),
  ], [games, servers]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault(); e.stopPropagation();
        setOpen((o) => !o);
      } else if (e.key === "Escape") setOpen(false);
    };
    const onOpen = () => setOpen(true);
    window.addEventListener("keydown", onKey, true);
    window.addEventListener("gp:search-open", onOpen);
    return () => {
      window.removeEventListener("keydown", onKey, true);
      window.removeEventListener("gp:search-open", onOpen);
    };
  }, []);
  useEffect(() => {
    if (open) { const t = setTimeout(() => inputRef.current?.focus(), 50); return () => clearTimeout(t); }
    setQ(""); setGames([]); setServers([]); setIdx(0); setLoading(false);
  }, [open]);
  useEffect(() => {
    if (!open) return;
    const term = q.trim();
    if (term.length < 2) { setGames([]); setServers([]); setLoading(false); return; }
    setLoading(true);
    const t = setTimeout(async () => {
      try {
        const r = await fetch(`/api/v1.1/search?q=${encodeURIComponent(term)}`);
        const j = await r.json();
        setGames(j.games ?? []); setServers(j.servers ?? []); setIdx(0);
      } catch { setGames([]); setServers([]); }
      finally { setLoading(false); }
    }, 220);
    return () => clearTimeout(t);
  }, [q, open]);
  const go = useCallback((href: string) => { setOpen(false); router.push(href); }, [router]);
  const onListKey = (e: RKey<HTMLDivElement>) => {
    if (e.key === "ArrowDown") { e.preventDefault(); setIdx((i) => Math.min(rows.length - 1, i + 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setIdx((i) => Math.max(0, i - 1)); }
    else if (e.key === "Enter") { e.preventDefault(); const r = rows[idx]; if (r) go(r.href); }
  };
  const active = rows[idx];
  return (
    <AnimatePresence>
      {open && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          className="fixed inset-0 z-[100] flex items-start justify-center bg-black/75 p-4 pt-[10vh] backdrop-blur-sm"
          onClick={() => setOpen(false)}>
          <motion.div initial={{ y: -16, scale: 0.98 }} animate={{ y: 0, scale: 1 }} exit={{ y: -12, scale: 0.98 }}
            transition={{ type: "spring", stiffness: 340, damping: 30 }}
            onClick={(e) => e.stopPropagation()} onKeyDown={onListKey}
            className="w-full max-w-4xl overflow-hidden rounded-2xl border border-white/10 bg-[#121214] shadow-2xl">
            <div className="flex items-center gap-3 border-b border-white/10 px-4">
              <Search className="h-5 w-5 shrink-0 text-[#FF6A00]" />
              <input ref={inputRef} value={q} onChange={(e) => setQ(e.target.value)}
                placeholder="Сервер, игра или IP…"
                className="h-14 w-full bg-transparent text-base text-white outline-none placeholder:text-[#9A9186]" />
              <span className="hidden shrink-0 font-mono text-[10px] text-[#9A9186] sm:block">ESC</span>
              <button onClick={() => setOpen(false)} aria-label="Закрыть" className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-[#9AA3AF] hover:bg-white/5 hover:text-white">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="grid max-h-[62vh] grid-cols-1 md:grid-cols-[1fr_280px]">
              <div className="overflow-y-auto p-2">
                {q.trim().length < 2 && <p className="px-3 py-8 text-center text-sm text-[#9A9186]">Введите минимум 2 символа. Стрелки - выбор, Enter - открыть.</p>}
                {loading && <p className="px-3 py-8 text-center text-sm text-[#9AA3AF]">Ищем…</p>}
                {!loading && q.trim().length >= 2 && rows.length === 0 && (
                  <p className="px-3 py-8 text-center text-sm text-[#9A9186]">Ничего не найдено по «{q}».</p>
                )}
                {!loading && games.length > 0 && <p className="px-3 pb-1 pt-2 text-[10px] font-bold uppercase tracking-[0.16em] text-[#9A9186]">Игры</p>}
                {rows.map((r, i) => {
                  const on = i === idx;
                  const isGame = r.kind === "game";
                  const title = isGame ? r.g.name : r.s.name;
                  const sub = isGame ? `${fmt(r.g.server_count)} серверов · ${fmt(r.g.total_players)} игроков` : `${r.s.game_name ?? "Игра"} · ${r.s.address}:${r.s.port}`;
                  const cover = isGame ? r.g.cover : r.s.game_cover;
                  return (
                    <button key={r.kind + (isGame ? r.g.id : r.s.id)} onMouseEnter={() => setIdx(i)} onClick={() => go(r.href)}
                      className={"flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left transition " + (on ? "bg-[#FF6A00]/12" : "hover:bg-white/5")}>
                      <span className="grid h-9 w-9 shrink-0 place-items-center overflow-hidden rounded-md bg-white/5">
                        {cover ? <img src={cover} alt="" className="h-full w-full object-cover" /> :
                          isGame ? <Gamepad2 className="h-4 w-4 text-[#9AA3AF]" /> : <Radar className="h-4 w-4 text-[#9AA3AF]" />}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className={"block truncate text-sm font-semibold " + (on ? "text-[#FF6A00]" : "text-white")}>{title}</span>
                        <span className="block truncate font-mono text-[11px] text-[#9A9186]">{sub}</span>
                      </span>
                      {!isGame && r.s.suspect && (
                        <span title="Аномальный онлайн - возможен бот-фарм, в рейтинг не входит" className="shrink-0 rounded border border-[#FFB020]/40 bg-[#FFB020]/15 px-1.5 py-0.5 text-[10px] font-black uppercase text-[#FFB020]">боты?</span>
                      )}
                      {!isGame && (
                        <span className={"shrink-0 rounded px-1.5 py-0.5 text-[10px] font-black uppercase " + (r.s.status === "online" ? "bg-[#FF6A00]/15 text-[#FF6A00]" : "bg-white/5 text-[#9A9186]")}>
                          {r.s.status === "online" ? "on" : "off"}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
              <aside className="hidden border-l border-white/10 bg-[#121214] md:block">
                {!active && <p className="p-5 text-xs text-[#9A9186]">Выберите результат - здесь появится превью.</p>}
                {active?.kind === "game" && (
                  <div>
                    <div className="aspect-[16/9] w-full overflow-hidden bg-white/5">
                      {active.g.cover && <img src={active.g.cover} alt="" className="h-full w-full object-cover" />}
                    </div>
                    <div className="p-4">
                      <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#FF6A00]">Игра</p>
                      <p className="font-display mt-1 text-lg font-black text-white">{active.g.name}</p>
                      <div className="mt-3 space-y-1.5 text-sm">
                        <p className="flex items-center justify-between"><span className="text-[#9A9186]">Серверов</span><span className="font-mono text-white">{fmt(active.g.server_count)}</span></p>
                        <p className="flex items-center justify-between"><span className="text-[#9A9186]">Игроков</span><span className="font-mono text-[#FF6A00]">{fmt(active.g.total_players)}</span></p>
                      </div>
                    </div>
                  </div>
                )}
                {active?.kind === "server" && (
                  <div>
                    <div className="relative aspect-[16/9] w-full overflow-hidden bg-white/5">
                      {active.s.game_cover && <img src={active.s.game_cover} alt="" className="h-full w-full object-cover opacity-60" />}
                      <div className="absolute inset-0 bg-gradient-to-t from-[#121214] to-transparent" />
                      {active.s.vip && <span className="absolute left-2 top-2 rounded bg-[#FFB020] px-1.5 py-0.5 text-[10px] font-black text-black">VIP</span>}
                    </div>
                    <div className="p-4">
                      <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#FF6A00]">{active.s.game_name ?? "Сервер"}</p>
                      <p className="mt-1 line-clamp-2 text-sm font-bold text-white">{active.s.name}</p>
                      <p className="mt-1 font-mono text-[11px] text-[#9A9186]">{active.s.address}:{active.s.port}</p>
                      {active.s.suspect && <p className="mt-2 rounded border border-[#FFB020]/30 bg-[#FFB020]/10 px-2 py-1 text-[11px] text-[#FFB020]">Аномальный онлайн: возможен бот-фарм. В общий рейтинг и статистику не входит.</p>}
                      <div className="mt-3 space-y-1.5 text-sm">
                        <p className="flex items-center justify-between"><span className="flex items-center gap-1.5 text-[#9A9186]"><Users className="h-3.5 w-3.5" />Игроки</span><span className="font-mono text-white">{active.s.players}/{active.s.max_players}</span></p>
                        <p className="flex items-center justify-between"><span className="flex items-center gap-1.5 text-[#9A9186]"><Wifi className="h-3.5 w-3.5" />Пинг</span><span className="font-mono text-white">{active.s.ping == null ? "-" : active.s.ping + " мс"}</span></p>
                        <p className="flex items-center justify-between"><span className="text-[#9A9186]">Карта</span><span className="truncate font-mono text-xs text-white">{active.s.map ?? "-"}</span></p>
                        <p className="flex items-center justify-between"><span className="text-[#9A9186]">Голоса</span><span className="font-mono text-[#FFB020]">{fmt(active.s.votes)}</span></p>
                      </div>
                    </div>
                  </div>
                )}
              </aside>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}