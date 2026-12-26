"use client";
import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { AlertTriangle, Gamepad2, Radar, Search, Trophy, Users, Wifi, X } from "lucide-react";
export type RatingRow = {
  id: string; name: string; current_players: number | null; max_players: number | null;
  votes: number | null; activity_score: number | null; players_suspect: boolean | null;
  status: string | null; game_name: string | null; game_slug: string | null; rn: number | null;
};
type PG = { id: string; slug: string; name: string; cover: string | null; server_count: number; total_players: number };
type PS = { id: string; name: string; address: string; port: number; game_name: string | null; game_cover: string | null; players: number; max_players: number; status: string; map: string | null; ping: number | null; votes: number; vip: boolean; suspect: boolean };
const num = (v: unknown) => { const n = Number(v); return Number.isFinite(n) ? n : 0; };
const txt = (v: unknown, f = "") => (v == null ? f : String(v) || f);
const fmt = (n: number) => n.toLocaleString("ru-RU");
type SortKey = "rating" | "players" | "votes";
const SORT_LABEL: Record<SortKey, string> = { rating: "Р РµР№С‚РёРЅРі", players: "РћРЅР»Р°Р№РЅ", votes: "Р“РѕР»РѕСЃР°" };
export default function RatingClient({ rows }: { rows: RatingRow[] }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [game, setGame] = useState("ALL");
  const [sort, setSort] = useState<SortKey>("rating");
  const [visible, setVisible] = useState(30);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [pv, setPv] = useState<{ games: PG[]; servers: PS[] }>({ games: [], servers: [] });
  const [idx, setIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const grouped = useMemo(() => {
    const m = new Map<string, { name: string; slug: string; servers: RatingRow[] }>();
    for (const r of rows) {
      const gn = txt(r.game_name, "РРіСЂР°");
      if (!m.has(gn)) m.set(gn, { name: gn, slug: txt(r.game_slug), servers: [] });
      m.get(gn)!.servers.push(r);
    }
    return Array.from(m.values());
  }, [rows]);
  const games = useMemo(() => ["ALL", ...grouped.map((g) => g.name)], [grouped]);
  const cmp = useCallback((a: RatingRow, b: RatingRow) => {
    if (sort === "players") return num(b.current_players) - num(a.current_players);
    if (sort === "votes") return num(b.votes) - num(a.votes);
    return num(b.activity_score) - num(a.activity_score);
  }, [sort]);
  const isFiltering = q.trim().length > 0 || game !== "ALL";
  const view = useMemo(() => {
    if (!isFiltering) {
      const groups = grouped.map((g) => ({ ...g, servers: [...g.servers].sort(cmp) }));
      return { mode: "grouped" as const, groups, count: rows.length };
    }
    const v = q.trim().toLowerCase();
    const flat: RatingRow[] = [];
    for (const g of grouped) {
      if (game !== "ALL" && g.name !== game) continue;
      for (const s of g.servers) {
        if (!v || txt(s.name).toLowerCase().includes(v) || g.name.toLowerCase().includes(v)) flat.push(s);
      }
    }
    flat.sort(cmp);
    return { mode: "flat" as const, flat: flat.slice(0, visible), total: flat.length };
  }, [grouped, rows.length, q, game, cmp, isFiltering, visible]);
  useEffect(() => {
    const term = q.trim();
    if (!open || term.length < 2) { setPv({ games: [], servers: [] }); setLoading(false); return; }
    setLoading(true);
    const t = setTimeout(async () => {
      try {
        const r = await fetch(`/api/v1.1/search?q=${encodeURIComponent(term)}`);
        const j = (await r.json()) as { games?: PG[]; servers?: PS[] };
        setPv({ games: j.games ?? [], servers: j.servers ?? [] }); setIdx(0);
      } catch { setPv({ games: [], servers: [] }); } finally { setLoading(false); }
    }, 220);
    return () => clearTimeout(t);
  }, [q, open]);
  useEffect(() => {
    const onDoc = (e: MouseEvent) => { if (boxRef.current && !boxRef.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, []);
  const pvRows = useMemo(() => [...pv.games.map((g) => ({ k: "g" as const, g })), ...pv.servers.map((s) => ({ k: "s" as const, s }))], [pv]);
  const go = useCallback((href: string) => { setOpen(false); setQ(""); router.push(href); }, [router]);
  const onKey = (e: ReactKeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") { e.preventDefault(); setIdx((i) => Math.min(pvRows.length - 1, i + 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setIdx((i) => Math.max(0, i - 1)); }
    else if (e.key === "Enter") { e.preventDefault(); const r = pvRows[idx]; if (r) go(r.k === "g" ? `/games/${r.g.slug}` : `/servers/${r.s.id}`); }
    else if (e.key === "Escape") { setOpen(false); inputRef.current?.blur(); }
  };
  return (
    <div data-rating-state="1" className="mt-12">
      <div className="hairline mb-6">
        <h2 className="font-display text-3xl font-black">РўРѕРї РїРѕ РёРіСЂР°Рј</h2>
        <p className="mt-2 text-sm text-[#9A9186]">РџРѕ 3 Р»СѓС‡С€РёС… СЃРµСЂРІРµСЂР° РІ РєР°Р¶РґРѕР№ РёРіСЂРµ. РџРѕРёСЃРє С„РёР»СЊС‚СЂСѓРµС‚ РІРµСЃСЊ СЂР°РЅРєРёРЅРі, СЃРѕСЂС‚РёСЂРѕРІРєР° РјРµРЅСЏРµС‚ РїРѕСЂСЏРґРѕРє РІРЅСѓС‚СЂРё РіСЂСѓРїРї.</p>
      </div>
      <div ref={boxRef} className="relative mb-6">
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-white/10 bg-[#121214] p-3">
          <div className="flex min-w-[240px] flex-1 items-center gap-2 rounded-md bg-[#17171A] px-3 py-2 ring-1 ring-white/10 focus-within:ring-[#FF6A00]/60">
            <Search className="h-4 w-4 text-[#9A9186]" />
            <input ref={inputRef} type="text" value={q} onChange={(e) => { setQ(e.target.value); setVisible(30); setOpen(true); }} onFocus={() => setOpen(true)} onKeyDown={onKey} placeholder="РЈРјРЅС‹Р№ РїРѕРёСЃРє: СЃРµСЂРІРµСЂ, РёРіСЂР°вЂ¦" className="w-full bg-transparent text-base text-white outline-none placeholder:text-[#9A9186]" />
            {q && <button type="button" onClick={() => { setQ(""); setPv({ games: [], servers: [] }); inputRef.current?.focus(); }} className="grid h-7 w-7 shrink-0 place-items-center rounded-md text-[#9A9186] transition hover:bg-white/5 hover:text-white" title="РћС‡РёСЃС‚РёС‚СЊ"><X className="h-3.5 w-3.5" /></button>}
            <span className="hidden shrink-0 font-mono text-[10px] text-[#9A9186] sm:block">в†‘в†“ Enter</span>
          </div>
          <select value={sort} onChange={(e) => setSort(e.target.value as SortKey)} className="min-h-[40px] rounded-md border border-white/10 bg-[#17171A] px-3 text-xs font-semibold uppercase tracking-wide text-white outline-none focus:border-[#FF6A00]/60">
            {(Object.keys(SORT_LABEL) as SortKey[]).map((k) => <option key={k} value={k}>{SORT_LABEL[k]}</option>)}
          </select>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          {games.map((g) => (
            <button key={g} onClick={() => { setGame(g); setVisible(30); }} className={`min-h-[36px] rounded-md border px-3 py-1.5 text-xs font-semibold uppercase tracking-wide transition ${game === g ? "border-[#FF6A00] bg-[#FF6A00]/15 text-[#FF8A3D]" : "border-white/10 text-[#9AA3AF] hover:bg-white/5 hover:text-white"}`}>{g === "ALL" ? "Р’СЃРµ РёРіСЂС‹" : g}</button>
          ))}
        </div>
        {open && q.trim().length >= 2 && (
          <motion.div initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} className="absolute inset-x-0 top-full z-30 mt-2 max-h-[62vh] overflow-y-auto rounded-xl border border-white/10 bg-[#121214] shadow-2xl">
            {loading && <p className="px-4 py-6 text-center text-sm text-[#9AA3AF]">РС‰РµРјвЂ¦</p>}
            {!loading && pvRows.length === 0 && <p className="px-4 py-6 text-center text-sm text-[#9A9186]">РќРёС‡РµРіРѕ РЅРµ РЅР°Р№РґРµРЅРѕ РїРѕ В«{q}В».</p>}
            {!loading && pv.games.length > 0 && <p className="px-4 pb-1 pt-3 text-[10px] font-bold uppercase tracking-[0.16em] text-[#9A9186]">РРіСЂС‹</p>}
            {pvRows.map((r, i) => {
              const on = i === idx; const isG = r.k === "g";
              const title = isG ? r.g.name : r.s.name;
              const sub = isG ? `${fmt(r.g.server_count)} СЃРµСЂРІРµСЂРѕРІ В· ${fmt(r.g.total_players)} РёРіСЂРѕРєРѕРІ` : `${r.s.game_name ?? "РРіСЂР°"} В· ${r.s.address}:${r.s.port}`;
              const cover = isG ? r.g.cover : r.s.game_cover;
              const href = isG ? `/games/${r.g.slug}` : `/servers/${r.s.id}`;
              return (
                <button key={(isG ? r.g.id : r.s.id) + r.k} onMouseEnter={() => setIdx(i)} onClick={() => go(href)} className={`flex w-full items-center gap-3 px-4 py-2.5 text-left transition ${on ? "bg-[#FF6A00]/12" : "hover:bg-white/5"}`}>
                  <span className="grid h-9 w-9 shrink-0 place-items-center overflow-hidden rounded-md bg-white/5">{cover ? <img src={cover} alt="" className="h-full w-full object-cover" /> : isG ? <Gamepad2 className="h-4 w-4 text-[#9AA3AF]" /> : <Radar className="h-4 w-4 text-[#9AA3AF]" />}</span>
                  <span className="min-w-0 flex-1"><span className={`block truncate text-sm font-semibold ${on ? "text-[#FF6A00]" : "text-white"}`}>{title}</span><span className="block truncate font-mono text-[11px] text-[#9A9186]">{sub}</span></span>
                  {!isG && <span className="hidden shrink-0 items-center gap-3 font-mono text-[11px] sm:flex"><span className="flex items-center gap-1 text-[#9AA3AF]"><Users className="h-3 w-3" />{r.s.players}/{r.s.max_players}</span><span className="flex items-center gap-1 text-[#9AA3AF]"><Wifi className="h-3 w-3" />{r.s.ping == null ? "-" : r.s.ping + "РјСЃ"}</span><span className={`rounded px-1.5 py-0.5 text-[10px] font-black uppercase ${r.s.status === "online" ? "bg-[#FF6A00]/15 text-[#FF6A00]" : "bg-white/5 text-[#9A9186]"}`}>{r.s.status === "online" ? "on" : "off"}</span></span>}
                </button>
              );
            })}
          </motion.div>
        )}
      </div>
      <p className="label mb-4 text-[#9AA3AF]">РќР°Р№РґРµРЅРѕ: {view.mode === "grouped" ? view.count : view.total} / {rows.length}</p>
      {rows.length === 0 ? (
        <div className="rounded-xl border border-dashed border-white/15 bg-[#121214] p-16 text-center">
          <p className="font-display text-2xl font-black text-white">Р Р°РЅРєРёРЅРі С„РѕСЂРјРёСЂСѓРµС‚СЃСЏ</p>
          <p className="label mt-2 text-[#9A9186]">РљР°Рє С‚РѕР»СЊРєРѕ СЃРµСЂРІРµСЂС‹ РїСЂРѕР№РґСѓС‚ A2S-РїСЂРѕРІРµСЂРєРё, С‚РѕРї РїРѕСЏРІРёС‚СЃСЏ Р·РґРµСЃСЊ.</p>
        </div>
      ) : view.mode === "flat" && view.flat.length === 0 ? (
        <div className="rounded-xl border border-dashed border-white/15 bg-[#121214] p-14 text-center">
          <p className="font-display text-2xl font-black text-white">РќРёС‡РµРіРѕ РЅРµ РЅР°Р№РґРµРЅРѕ</p>
          <button onClick={() => { setQ(""); setGame("ALL"); }} className="mt-6 inline-flex min-h-[44px] items-center rounded-md border border-[#FF6A00]/40 bg-[#FF6A00]/10 px-5 text-sm font-bold text-[#FF8A3D] transition hover:bg-[#FF6A00]/20">РЎР±СЂРѕСЃРёС‚СЊ С„РёР»СЊС‚СЂС‹</button>
        </div>
      ) : view.mode === "grouped" ? (
        <div className="grid gap-6 lg:grid-cols-2">
          {view.groups.map((g) => (
            <div key={g.name} className="card-shadow rounded-xl border border-white/10 bg-[#121214] p-5">
              <div className="mb-4 flex items-center justify-between gap-4">
                <h3 className="font-display truncate text-xl font-black text-white">{g.name}</h3>
                <Link href={g.slug ? `/games/${g.slug}` : "/games"} className="shrink-0 text-sm font-bold text-[#FF6A00] transition hover:text-[#FF8533]">РІСЃРµ СЃРµСЂРІРµСЂС‹ в†’</Link>
              </div>
              <div className="space-y-3">{g.servers.map((s, i) => <RankRow key={txt(s.id)} s={s} rank={num(s.rn) || i + 1} />)}</div>
            </div>
          ))}
        </div>
      ) : (
        <>
          <div className="space-y-3">{view.flat.map((s, i) => <RankRow key={txt(s.id)} s={s} rank={i + 1} />)}</div>
          {visible < view.total && (
            <div className="mt-6 text-center"><button onClick={() => setVisible((v) => v + 30)} className="inline-flex min-h-[44px] items-center rounded-md border border-white/15 bg-white/5 px-6 text-sm font-bold text-white transition hover:border-[#FF6A00]/50">РџРѕРєР°Р·Р°С‚СЊ РµС‰С‘</button></div>
          )}
        </>
      )}
    </div>
  );
}
function RankRow({ s, rank }: { s: RatingRow; rank: number }) {
  const rating = num(s.activity_score);
  const players = num(s.max_players) > 0 ? Math.min(num(s.current_players), num(s.max_players)) : num(s.current_players);
  const max = num(s.max_players);
  const votes = num(s.votes);
  const online = txt(s.status) === "online";
  const suspect = !!s.players_suspect;
  const tone = rating >= 60 ? "text-[#FF6A00]" : rating >= 35 ? "text-[#FFB020]" : "text-[#9AA3AF]";
  return (
    <Link href={`/servers/${txt(s.id)}`} className="lift flex items-center gap-4 rounded-lg border border-white/10 bg-[#17171A] p-3 transition hover:border-[#FF6A00]/40">
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-[#1A1208] font-display text-sm font-black text-[#FF6A00]">{rank}</span>
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-2 truncate font-bold text-white">{txt(s.name, "Р‘РµР· РЅР°Р·РІР°РЅРёСЏ")}{suspect && <span title="РђРЅРѕРјР°Р»СЊРЅС‹Р№ РѕРЅР»Р°Р№РЅ - РІРѕР·РјРѕР¶РµРЅ Р±РѕС‚-С„Р°СЂРј" className="inline-flex shrink-0 items-center gap-1 rounded border border-[#FFB020]/40 bg-[#FFB020]/15 px-1.5 py-0.5 text-[10px] font-black uppercase text-[#FFB020]"><AlertTriangle className="h-3 w-3" />Р±РѕС‚С‹?</span>}</p>
        <p className="mt-1 truncate font-mono text-xs text-[#9A9186]">{fmt(players)}/{fmt(max)} В· РіРѕР»РѕСЃР° {fmt(votes)} В· {online ? "online" : "offline"}</p>
      </div>
      <div className="w-20 shrink-0 text-right">
        <p className={`font-mono text-lg font-black ${tone}`}>{rating}</p>
        <p className="label flex items-center justify-end gap-1 text-[#9A9186]"><Trophy className="h-3 w-3 text-[#FFB020]" />СЂРµР№С‚РёРЅРі</p>
      </div>
    </Link>
  );
}