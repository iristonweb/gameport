"use client";
import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion, MotionConfig } from "framer-motion";
import LiveNumber from "@/components/motion/LiveNumber";
import { Crown, Gamepad2, Radar, Search, Server as ServerIcon, Users, Wifi, X } from "lucide-react";
import type { GameCard } from "@/lib/games-catalog";

type PG = { id: string; slug: string; name: string; cover: string | null; server_count: number; total_players: number };
type PS = { id: string; name: string; address: string; port: number; game_name: string | null; game_cover: string | null; players: number; max_players: number; status: string; map: string | null; ping: number | null; votes: number; vip: boolean; suspect: boolean };
const fmt = (n: number) => n.toLocaleString("ru-RU");

export default function GamesClient({ rows, loadError = false }: { rows: GameCard[]; loadError?: boolean }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [genre, setGenre] = useState("ALL");
  const [visible, setVisible] = useState(24);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [pv, setPv] = useState<{ games: PG[]; servers: PS[] }>({ games: [], servers: [] });
  const [idx, setIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);

  const genres = useMemo(() => ["ALL", ...Array.from(new Set(rows.map((r) => (r.genre ?? "other").toUpperCase())))], [rows]);
  const filtered = useMemo(() => {
    const v = q.trim().toLowerCase();
    return rows.filter((r) => {
      const okQ = !v || r.name.toLowerCase().includes(v) || r.slug.toLowerCase().includes(v) || String(r.genre ?? "").toLowerCase().includes(v);
      const okG = genre === "ALL" || (r.genre ?? "other").toUpperCase() === genre;
      return okQ && okG;
    });
  }, [rows, q, genre]);
  const shown = filtered.slice(0, visible);
  const state = loadError ? "error" : rows.length === 0 ? "empty" : "ok";
  const pvRows = useMemo(() => [...pv.games.map((g) => ({ k: "g" as const, g })), ...pv.servers.map((s) => ({ k: "s" as const, s }))], [pv]);

  useEffect(() => {
    const term = q.trim();
    if (!open || term.length < 2) {
      setPv({ games: [], servers: [] });
      setLoading(false);
      return;
    }
    setLoading(true);
    const t = setTimeout(async () => {
      try {
        const r = await fetch(`/api/v1.1/search?q=${encodeURIComponent(term)}`);
        const j = (await r.json()) as { games?: PG[]; servers?: PS[] };
        setPv({ games: j.games ?? [], servers: j.servers ?? [] });
        setIdx(0);
      } catch {
        setPv({ games: [], servers: [] });
      } finally {
        setLoading(false);
      }
    }, 220);
    return () => clearTimeout(t);
  }, [q, open]);

  useEffect(() => {
    const onDoc = (e: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, []);

  const go = useCallback((href: string) => {
    setOpen(false);
    router.push(href);
  }, [router]);

  const onKey = (e: ReactKeyboardEvent<HTMLInputElement>) => {
    if (!pvRows.length && (e.key === "ArrowDown" || e.key === "ArrowUp" || e.key === "Enter")) return;
    if (e.key === "ArrowDown") { e.preventDefault(); setIdx((i) => Math.min(pvRows.length - 1, i + 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setIdx((i) => Math.max(0, i - 1)); }
    else if (e.key === "Enter") {
      e.preventDefault();
      const r = pvRows[idx];
      if (r) go(r.k === "g" ? `/games/${r.g.slug}` : `/servers/${r.s.id}`);
    } else if (e.key === "Escape") {
      setOpen(false);
    }
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className="mx-auto max-w-[1400px] px-4 py-10 sm:px-6" data-games-state={state}>
        <div className="mb-8 border-b border-white/10 pb-6">
          <p className="label mb-2 text-[#9AA3AF]">01 / РІС‹Р±РµСЂРё РјРёСЂ</p>
          <h1 className="font-display text-4xl font-black text-white sm:text-5xl md:text-6xl">РРіСЂС‹</h1>
          <p className="mt-3 max-w-2xl text-sm text-[#9AA3AF]">Р–РёРІС‹Рµ СЃРµСЂРІРµСЂС‹ РїРѕ РёРіСЂР°Рј: РѕРЅР»Р°Р№РЅ, РїРёРЅРі Рё РёСЃС‚РѕСЂРёСЏ. Р‘РµР· С„РµР№РєРѕРІ Рё РїРѕРґРјРµРЅС‹ РґР°РЅРЅС‹С….</p>
        </div>

        {state === "error" && (
          <div className="mb-6 rounded-xl border border-[#FFB020]/30 bg-[#FFB020]/10 p-4 text-sm font-bold text-[#FFB020]">
            РљР°С‚Р°Р»РѕРі РёРіСЂ РІСЂРµРјРµРЅРЅРѕ РЅРµРґРѕСЃС‚СѓРїРµРЅ. РћР±РЅРѕРІРё СЃС‚СЂР°РЅРёС†Сѓ С‡РµСЂРµР· РјРёРЅСѓС‚Сѓ.
          </div>
        )}

        <div ref={boxRef} className="relative mb-6">
          <div className="flex flex-wrap items-center gap-3 rounded-xl border border-white/10 bg-[#121214] p-3">
            <div className="flex min-w-[240px] flex-1 items-center gap-2 rounded-md bg-[#17171A] px-3 py-2 ring-1 ring-white/10 focus-within:ring-[#FF6A00]/60">
              <Search className="h-4 w-4 text-[#9A9186]" />
              <input
                ref={inputRef}
                type="text"
                value={q}
                onChange={(e) => { setQ(e.target.value); setVisible(24); setOpen(true); }}
                onFocus={() => setOpen(true)}
                onKeyDown={onKey}
                placeholder="РЈРјРЅС‹Р№ РїРѕРёСЃРє: РёРіСЂР°, СЃРµСЂРІРµСЂ, IPвЂ¦"
                className="w-full bg-transparent text-base text-white outline-none placeholder:text-[#9A9186]"
              />
              {q && (
                <button
                  type="button"
                  onClick={() => { setQ(""); setPv({ games: [], servers: [] }); inputRef.current?.focus(); }}
                  className="grid h-7 w-7 shrink-0 place-items-center rounded-md text-[#9A9186] transition hover:bg-white/5 hover:text-white"
                  title="РћС‡РёСЃС‚РёС‚СЊ"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
              <span className="hidden shrink-0 font-mono text-[10px] text-[#9A9186] sm:block">в†‘в†“ Enter</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {genres.map((g) => (
                <button
                  key={g}
                  aria-pressed={genre === g}
                  onClick={() => { setGenre(g); setVisible(24); }}
                  className={`min-h-[40px] rounded-md border px-3 py-2 text-xs font-semibold uppercase tracking-wide transition ${genre === g ? "border-[#FF6A00] bg-[#FF6A00]/15 text-[#FF8A3D]" : "border-white/10 text-[#9AA3AF] hover:bg-white/5 hover:text-white"}`}
                >
                  {g === "ALL" ? "Р’СЃРµ" : g}
                </button>
              ))}
            </div>
          </div>

          {open && q.trim().length >= 2 && (
            <motion.div
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              className="absolute inset-x-0 top-full z-30 mt-2 max-h-[62vh] overflow-y-auto rounded-xl border border-white/10 bg-[#121214] shadow-2xl"
            >
              {loading && <p className="px-4 py-6 text-center text-sm text-[#9AA3AF]">РС‰РµРјвЂ¦</p>}
              {!loading && pvRows.length === 0 && (
                <p className="px-4 py-6 text-center text-sm text-[#9A9186]">РќРёС‡РµРіРѕ РЅРµ РЅР°Р№РґРµРЅРѕ РїРѕ В«{q}В». Р¤РёР»СЊС‚СЂСѓРµРј РєР°С‚Р°Р»РѕРі РЅРёР¶Рµ.</p>
              )}
              {!loading && pv.games.length > 0 && (
                <p className="px-4 pb-1 pt-3 text-[10px] font-bold uppercase tracking-[0.16em] text-[#9A9186]">РРіСЂС‹</p>
              )}
              {pvRows.map((r, i) => {
                const on = i === idx;
                const isGame = r.k === "g";
                const title = isGame ? r.g.name : r.s.name;
                const sub = isGame
                  ? `${fmt(r.g.server_count)} СЃРµСЂРІРµСЂРѕРІ В· ${fmt(r.g.total_players)} РёРіСЂРѕРєРѕРІ`
                  : `${r.s.game_name ?? "РРіСЂР°"} В· ${r.s.address}:${r.s.port}`;
                const cover = isGame ? r.g.cover : r.s.game_cover;
                const href = isGame ? `/games/${r.g.slug}` : `/servers/${r.s.id}`;
                return (
                  <button
                    key={(isGame ? r.g.id : r.s.id) + r.k}
                    onMouseEnter={() => setIdx(i)}
                    onClick={() => go(href)}
                    className={`flex w-full items-center gap-3 px-4 py-2.5 text-left transition ${on ? "bg-[#FF6A00]/12" : "hover:bg-white/5"}`}
                  >
                    <span className="grid h-9 w-9 shrink-0 place-items-center overflow-hidden rounded-md bg-white/5">
                      {cover ? (
                        <img src={cover} alt="" className="h-full w-full object-cover" />
                      ) : isGame ? (
                        <Gamepad2 className="h-4 w-4 text-[#9AA3AF]" />
                      ) : (
                        <Radar className="h-4 w-4 text-[#9AA3AF]" />
                      )}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className={`block truncate text-sm font-semibold ${on ? "text-[#FF6A00]" : "text-white"}`}>{title}</span>
                      <span className="block truncate font-mono text-[11px] text-[#9A9186]">{sub}</span>
                    </span>
                    {!isGame && (
                      <span className="hidden shrink-0 items-center gap-3 font-mono text-[11px] sm:flex">
                        <span className="flex items-center gap-1 text-[#9AA3AF]"><Users className="h-3 w-3" />{r.s.players}/{r.s.max_players}</span>
                        <span className="flex items-center gap-1 text-[#9AA3AF]"><Wifi className="h-3 w-3" />{r.s.ping == null ? "-" : r.s.ping + "РјСЃ"}</span>
                        <span className={`rounded px-1.5 py-0.5 text-[10px] font-black uppercase ${r.s.status === "online" ? "bg-[#FF6A00]/15 text-[#FF6A00]" : "bg-white/5 text-[#9A9186]"}`}>
                          {r.s.status === "online" ? "on" : "off"}
                        </span>
                      </span>
                    )}
                    {!isGame && r.s.suspect && (
                      <span className="shrink-0 rounded border border-[#FFB020]/40 bg-[#FFB020]/15 px-1.5 py-0.5 text-[10px] font-black uppercase text-[#FFB020]">Р±РѕС‚С‹?</span>
                    )}
                  </button>
                );
              })}
            </motion.div>
          )}
        </div>

        <p className="label mb-4 text-[#9AA3AF]">РќР°Р№РґРµРЅРѕ: {filtered.length} / {rows.length}</p>

        {filtered.length === 0 && state !== "empty" ? (
          <div className="rounded-xl border border-dashed border-white/15 bg-[#121214] p-14 text-center">
            <p className="font-display text-2xl font-black text-white">РќРёС‡РµРіРѕ РЅРµ РЅР°Р№РґРµРЅРѕ</p>
            <p className="label mt-2 text-[#9A9186]">РџРѕРїСЂРѕР±СѓР№ РґСЂСѓРіРѕРµ РЅР°Р·РІР°РЅРёРµ РёР»Рё СЃР±СЂРѕСЃСЊ С„РёР»СЊС‚СЂС‹</p>
            <button
              onClick={() => { setQ(""); setGenre("ALL"); setVisible(24); }}
              className="mt-6 inline-flex min-h-[44px] items-center rounded-md border border-[#FF6A00]/40 bg-[#FF6A00]/10 px-5 text-sm font-bold text-[#FF8A3D] transition hover:bg-[#FF6A00]/20"
            >
              РЎР±СЂРѕСЃРёС‚СЊ С„РёР»СЊС‚СЂС‹
            </button>
          </div>
        ) : state === "empty" ? (
          <div className="rounded-xl border border-dashed border-white/15 bg-[#121214] p-16 text-center">
            <p className="font-display text-2xl font-black text-white">РљР°С‚Р°Р»РѕРі РёРіСЂ РЅР°РїРѕР»РЅСЏРµС‚СЃСЏ</p>
            <p className="label mt-2 text-[#9A9186]">РЎРєРѕСЂРѕ Р·РґРµСЃСЊ РїРѕСЏРІСЏС‚СЃСЏ РјРёСЂС‹ СЃ Р¶РёРІС‹РјРё СЃРµСЂРІРµСЂР°РјРё</p>
          </div>
        ) : (
          <>
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {shown.map((g, i) => (
                <motion.div key={g.id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(i, 8) * 0.04, duration: 0.3 }}>
                  <Link
                    href={`/games/${g.slug}`}
                    className="group block overflow-hidden rounded-xl border border-white/10 bg-[#121214] transition hover:-translate-y-0.5 hover:border-[#FF6A00]/40"
                  >
                    <div className="relative aspect-[16/9] overflow-hidden">
                      {g.cover ? (
                        <img src={g.cover} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover opacity-70 transition duration-500 group-hover:scale-105 group-hover:opacity-90" />
                      ) : (
                        <div className="h-full w-full bg-gradient-to-br from-[#0A0A0B] via-[#121214] to-[#0A0A0B]" />
                      )}
                      <div className="absolute inset-0 bg-gradient-to-t from-[#0A0A0B] via-transparent to-transparent" />
                      {g.featured && (
                        <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-[#FFB020]/20 px-2.5 py-1 text-xs font-black text-[#FFB020]">
                          <Crown className="h-3 w-3" />TOP
                        </span>
                      )}
                    </div>
                    <div className="p-4">
                      <h2 className="font-display truncate text-lg font-black text-white group-hover:text-[#FF6A00]">{g.name}</h2>
                      {g.description && <p className="mt-1 line-clamp-2 text-xs text-[#9AA3AF]">{g.description}</p>}
                      <div className="mt-3 flex items-center justify-between text-xs">
                        <span className="inline-flex items-center gap-1.5 font-mono text-[#9AA3AF]">
                          <ServerIcon className="h-3.5 w-3.5" /><LiveNumber value={Number(g.servers || 0)} />
                        </span>
                        <span className="inline-flex items-center gap-1.5 font-mono text-[#FF8A3D]">
                          <Users className="h-3.5 w-3.5" /><LiveNumber value={Number(g.players || 0)} intro />
                        </span>
                      </div>
                    </div>
                  </Link>
                </motion.div>
              ))}
            </div>
            {visible < filtered.length && (
              <div className="mt-8 text-center">
                <button
                  onClick={() => setVisible((v) => v + 24)}
                  className="inline-flex min-h-[48px] items-center rounded-md border border-white/15 bg-white/5 px-6 py-3 text-base font-bold text-white transition hover:border-[#FF6A00]/50"
                >
                  РџРѕРєР°Р·Р°С‚СЊ РµС‰С‘
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </MotionConfig>
  );
}