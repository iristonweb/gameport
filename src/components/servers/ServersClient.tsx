"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { useReactTable, getCoreRowModel, getSortedRowModel, getFilteredRowModel, flexRender, type ColumnDef, type SortingState, type CellContext } from "@tanstack/react-table";
import { Search, ArrowUpDown, Check, Copy, Play, Trophy, Crown, RefreshCw, AlertTriangle, Radar, Gamepad2, Users, Wifi } from "lucide-react";
import LiveRefresh from "./LiveRefresh";
export type ServerRow = {
  id: string; name: string; game: string; address: string; port: number;
  players: number; maxPlayers: number; map: string; mode: string; votes: number;
  online: boolean; vip: boolean; suspect?: boolean; wipe: string; ping: number | null; rating?: number;
  logo?: string | null; banner?: string | null;
};
type PG = { id: string; slug: string; name: string; cover: string | null; server_count: number; total_players: number };
type PS = { id: string; name: string; address: string; port: number; game_name: string | null; game_cover: string | null; players: number; max_players: number; status: string; map: string | null; ping: number | null; votes: number; vip: boolean; suspect: boolean };
const fmt = (n: number) => n.toLocaleString("ru-RU");
export default function ServersClient({ rows, loadError = false }: { rows: ServerRow[]; loadError?: boolean }) {
  const router = useRouter();
  const [sorting, setSorting] = useState<SortingState>([]);
  const [q, setQ] = useState("");
  const [game, setGame] = useState("ALL");
  const [visible, setVisible] = useState(50);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [pv, setPv] = useState<{ games: PG[]; servers: PS[] }>({ games: [], servers: [] });
  const [idx, setIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const games = useMemo(() => ["ALL", ...Array.from(new Set(rows.map((r) => r.game)))], [rows]);
  const showcase = useMemo(() => rows.filter((r) => (r.vip || r.banner) && !r.suspect).slice(0, 3), [rows]);
  const filtered = useMemo(() => {
    const v = q.trim().toLowerCase();
    return rows.filter((r) => {
      const okG = game === "ALL" || r.game === game;
      const okQ = !v || r.name.toLowerCase().includes(v) || r.game.toLowerCase().includes(v) || r.map.toLowerCase().includes(v) || `${r.address}:${r.port}`.includes(v);
      return okG && okQ;
    });
  }, [rows, q, game]);
  const state = loadError ? "error" : rows.length === 0 ? "empty" : "ok";
  const pvRows = useMemo(() => [...pv.games.map((g) => ({ k: "g" as const, g })), ...pv.servers.map((s) => ({ k: "s" as const, s }))], [pv]);
  const columns = useMemo<ColumnDef<ServerRow>[]>(() => [
    { accessorKey: "name", header: "РЎРµСЂРІРµСЂ", cell: (info: CellContext<ServerRow, unknown>) => {
        const s = info.row.original;
        return (
          <div className="flex min-w-0 items-center gap-3">
            {s.logo ? <img src={s.logo} alt="" className="h-10 w-10 shrink-0 rounded-lg object-cover ring-1 ring-white/10" /> : <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-[#1A1208] font-display text-base font-black text-[#FF6A00] ring-1 ring-white/10">{s.name.slice(0, 1).toUpperCase()}</span>}
            <div className="min-w-0">
              <Link href={`/servers/${s.id}`} className="font-display block truncate text-base font-bold text-white transition hover:text-[#FF6A00]">{s.name}</Link>
              <p className="label mt-0.5 truncate text-[#9A9186]">{s.game} В· {s.map}</p>
            </div>
            {s.suspect && <span title="РђРЅРѕРјР°Р»СЊРЅС‹Р№ РѕРЅР»Р°Р№РЅ - РІРѕР·РјРѕР¶РµРЅ Р±РѕС‚-С„Р°СЂРј" className="shrink-0 rounded border border-[#FFB020]/40 bg-[#FFB020]/15 px-1.5 py-0.5 text-[10px] font-black uppercase text-[#FFB020]">Р±РѕС‚С‹?</span>}
            {s.vip && <Crown className="h-4 w-4 shrink-0 text-[#FFB020]" />}
          </div>
        );
      } },
    { accessorKey: "players", header: "РћРЅР»Р°Р№РЅ", cell: (info: CellContext<ServerRow, unknown>) => {
        const s = info.row.original;
        const pct = s.maxPlayers ? Math.min(100, (s.players / s.maxPlayers) * 100) : 0;
        return (
          <div className="w-32">
            <p className="mb-1 font-mono text-xs text-white"><span className={s.online ? "text-[#FF8A3D]" : "text-[#9A9186]"}>{s.players}</span><span className="text-[#9A9186]">/{s.maxPlayers}</span></p>
            <div className="h-1 w-full overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-gradient-to-r from-[#FF6A00] to-[#FF8A3D] transition-all" style={{ width: `${pct}%` }} /></div>
          </div>
        );
      } },
    { accessorKey: "mode", header: "Р РµР¶РёРј", cell: (info: CellContext<ServerRow, unknown>) => <span className="text-sm text-[#9AA3AF]">{String(info.getValue())}</span> },
    { accessorKey: "ping", header: "РџРёРЅРі", cell: (info: CellContext<ServerRow, unknown>) => {
        const v = info.row.original.ping;
        if (v == null) return <span className="font-mono text-sm text-[#9A9186]">-</span>;
        const cls = v < 40 ? "text-[#FF8A3D]" : v < 80 ? "text-[#FFB020]" : "text-[#FF6A00]";
        return <span className={`font-mono text-sm ${cls}`}>{v} РјСЃ</span>;
      } },
    { accessorKey: "votes", header: "Р“РѕР»РѕСЃР°", cell: (info: CellContext<ServerRow, unknown>) => <span className="flex items-center gap-1.5 font-mono text-sm font-semibold text-white"><Trophy className="h-3.5 w-3.5 text-[#FFB020]" />{info.row.original.votes}</span> },
    { accessorKey: "rating", header: "Р РµР№С‚РёРЅРі", cell: (info: CellContext<ServerRow, unknown>) => {
        const r = info.row.original.rating ?? 0;
        const tone = r >= 60 ? "text-[#FF6A00]" : r >= 35 ? "text-[#FFB020]" : "text-[#9AA3AF]";
        return <div className="w-24"><p className={`font-mono text-sm font-bold ${tone}`}>{r}</p><div className="mt-1 h-1 w-full overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-gradient-to-r from-[#FF6A00] to-[#FF8A3D]" style={{ width: `${Math.min(100, r)}%` }} /></div></div>;
      } },
    { id: "actions", header: "", cell: (info: CellContext<ServerRow, unknown>) => <RowActions server={info.row.original} /> },
  ], []);
  const table = useReactTable({ data: filtered, columns, state: { sorting }, onSortingChange: setSorting, getCoreRowModel: getCoreRowModel(), getSortedRowModel: getSortedRowModel(), getFilteredRowModel: getFilteredRowModel() });
  const shown = table.getSortedRowModel().rows.slice(0, visible);
  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) { setPv({ games: [], servers: [] }); setLoading(false); return; }
    setLoading(true);
    const t = setTimeout(async () => {
      try { const r = await fetch(`/api/v1.1/search?q=${encodeURIComponent(term)}`); const j = await r.json(); setPv({ games: j.games ?? [], servers: j.servers ?? [] }); setIdx(0); }
      catch { setPv({ games: [], servers: [] }); }
      finally { setLoading(false); }
    }, 220);
    return () => clearTimeout(t);
  }, [q]);
  useEffect(() => {
    const onDoc = (e: MouseEvent) => { if (boxRef.current && !boxRef.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, []);
  const go = useCallback((href: string) => { setOpen(false); setQ(""); router.push(href); }, [router]);
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") { e.preventDefault(); setIdx((i) => Math.min(pvRows.length - 1, i + 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setIdx((i) => Math.max(0, i - 1)); }
    else if (e.key === "Enter") { e.preventDefault(); const r = pvRows[idx]; if (r) go(r.k === "g" ? `/games/${r.g.slug}` : `/servers/${r.s.id}`); }
    else if (e.key === "Escape") { setOpen(false); inputRef.current?.blur(); }
  };
  return (
    <div className="mx-auto max-w-[1400px] px-4 py-10 sm:px-6" data-catalog-state={state}>
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4 border-b border-white/10 pb-6">
        <div>
          <p className="label mb-2 flex items-center gap-2 text-[#9AA3AF]"><span className="relative flex h-2 w-2"><span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#FF6A00] opacity-60" /><span className="relative inline-flex h-2 w-2 rounded-full bg-[#FF6A00]" /></span>РњРѕРЅРёС‚РѕСЂРёРЅРі / RU</p>
          <h1 className="font-display text-4xl font-black text-white sm:text-5xl md:text-6xl">РџСЂРѕРІРµСЂРµРЅРЅС‹Рµ<br /><span className="text-[#FF6A00]">СЃРёРіРЅР°Р»С‹</span></h1>
        </div>
        <p className="label hidden text-[#9A9186] md:block">РџСЂРѕРІРµСЂРєРё РєР°Р¶РґС‹Рµ 5 РјРёРЅСѓС‚ В· СЃРѕСЂС‚РёСЂРѕРІРєР° РїРѕ Р°РєС‚РёРІРЅРѕСЃС‚Рё</p>
      </div>
      {state === "error" && (
        <div className="mb-8 rounded-xl border border-[#FFB020]/30 bg-[#FFB020]/10 p-6">
          <div className="mb-2 inline-flex items-center gap-2 text-sm font-black text-[#FFB020]"><AlertTriangle className="h-4 w-4" /> РљР°С‚Р°Р»РѕРі РІСЂРµРјРµРЅРЅРѕ РЅРµРґРѕСЃС‚СѓРїРµРЅ</div>
          <p className="text-sm text-[#FCE7B0]">Р‘Р°Р·Р° РјРѕРЅРёС‚РѕСЂРёРЅРіР° РЅРµ РѕС‚РІРµС‚РёР»Р°. Р­С‚Рѕ РЅРµ Р·РЅР°С‡РёС‚, С‡С‚Рѕ СЃРµСЂРІРµСЂРѕРІ РЅРµС‚ - РїРѕРїСЂРѕР±СѓР№ РѕР±РЅРѕРІРёС‚СЊ.</p>
          <button type="button" onClick={() => router.refresh()} className="mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-md bg-[#FFB020] px-5 py-2.5 text-base font-black text-black transition hover:bg-[#FBBF24]"><RefreshCw className="h-4 w-4" /> РћР±РЅРѕРІРёС‚СЊ РєР°С‚Р°Р»РѕРі</button>
        </div>
      )}
      {showcase.length > 0 && (
        <div className="mb-8 grid gap-4 md:grid-cols-3">
          {showcase.map((s, i) => (
            <motion.div key={s.id} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.08, duration: 0.35 }} className="group relative overflow-hidden rounded-xl border border-white/10 bg-[#121214] transition hover:border-[#FF6A00]/40">
              {s.banner ? <img src={s.banner} alt="" className="absolute inset-0 h-full w-full object-cover opacity-40 transition duration-500 group-hover:scale-105 group-hover:opacity-55" /> : <div className="absolute inset-0 bg-gradient-to-br from-[#0A0A0B] via-[#121214] to-[#0A0A0B]" />}
              <div className="absolute inset-0 bg-gradient-to-t from-[#0A0A0B] via-[#0A0A0B]/60 to-transparent" />
              <div className="relative flex h-full flex-col justify-end gap-3 p-5">
                <div className="flex items-center gap-3">
                  {s.logo ? <img src={s.logo} alt="" className="h-12 w-12 rounded-lg object-cover ring-1 ring-white/20" /> : <span className="grid h-12 w-12 place-items-center rounded-lg bg-[#1A1208] font-display text-lg font-black text-[#FF6A00] ring-1 ring-white/20">{s.name.slice(0, 1).toUpperCase()}</span>}
                  <div className="min-w-0"><Link href={`/servers/${s.id}`} className="font-display block truncate text-lg font-black text-white hover:text-[#FF6A00]">{s.name}</Link><p className="label truncate text-[#9AA3AF]">{s.game} В· {s.map}</p></div>
                </div>
                <div className="flex items-center justify-between">
                  <span className="font-mono text-sm text-[#FF8A3D]">{s.players}/{s.maxPlayers} РѕРЅР»Р°Р№РЅ</span>
                  <a href={`steam://connect/${s.address}:${s.port}`} className="inline-flex min-h-[40px] items-center gap-2 rounded-md bg-[#FF6A00] px-4 py-2 text-sm font-black text-black transition hover:bg-[#FF8A3D]"><Play className="h-4 w-4" /> РРіСЂР°С‚СЊ</a>
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      )}
      <div ref={boxRef} className="relative mb-6">
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-white/10 bg-[#121214] p-3">
          <div className="flex min-w-[240px] flex-1 items-center gap-2 rounded-md bg-[#17171A] px-3 py-2 ring-1 ring-white/10 focus-within:ring-[#FF6A00]/60">
            <Search className="h-4 w-4 text-[#9A9186]" />
            <input ref={inputRef} value={q} onChange={(e) => { setQ(e.target.value); setVisible(50); }} onFocus={() => setOpen(true)} onKeyDown={onKey} placeholder="РЈРјРЅС‹Р№ РїРѕРёСЃРє: СЃРµСЂРІРµСЂ, РёРіСЂР°, IP, РєР°СЂС‚Р°вЂ¦" className="w-full bg-transparent text-base text-white outline-none placeholder:text-[#9A9186]" />
            <span className="hidden shrink-0 font-mono text-[10px] text-[#9A9186] sm:block">в†‘в†“ Enter</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {games.map((g) => (
              <button key={g} onClick={() => { setGame(g); setVisible(50); }} className={`min-h-[40px] rounded-md border px-3 py-2 text-xs font-semibold uppercase tracking-wide transition ${game === g ? "border-[#FF6A00] bg-[#FF6A00]/15 text-[#FF8A3D]" : "border-white/10 text-[#9AA3AF] hover:bg-white/5 hover:text-white"}`}>{g === "ALL" ? "Р’СЃРµ РёРіСЂС‹" : g}</button>
            ))}
          </div>
        </div>
        {open && q.trim().length >= 2 && (
          <motion.div initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} className="absolute inset-x-0 top-full z-30 mt-2 overflow-hidden rounded-xl border border-white/10 bg-[#121214] shadow-2xl">
            {loading && <p className="px-4 py-6 text-center text-sm text-[#9AA3AF]">РС‰РµРјвЂ¦</p>}
            {!loading && pvRows.length === 0 && <p className="px-4 py-6 text-center text-sm text-[#9A9186]">РќРёС‡РµРіРѕ РЅРµ РЅР°Р№РґРµРЅРѕ РїРѕ В«{q}В». Р¤РёР»СЊС‚СЂСѓРµРј С‚Р°Р±Р»РёС†Сѓ РЅРёР¶Рµ РїРѕ С‚РµРєСЃС‚Сѓ.</p>}
            {!loading && pv.games.length > 0 && <p className="px-4 pb-1 pt-3 text-[10px] font-bold uppercase tracking-[0.16em] text-[#9A9186]">РРіСЂС‹</p>}
            {pvRows.map((r, i) => {
              const on = i === idx;
              const isG = r.k === "g";
              const title = isG ? r.g.name : r.s.name;
              const sub = isG ? `${fmt(r.g.server_count)} СЃРµСЂРІРµСЂРѕРІ В· ${fmt(r.g.total_players)} РёРіСЂРѕРєРѕРІ` : `${r.s.game_name ?? "РРіСЂР°"} В· ${r.s.address}:${r.s.port}`;
              const cover = isG ? r.g.cover : r.s.game_cover;
              const href = isG ? `/games/${r.g.slug}` : `/servers/${r.s.id}`;
              return (
                <button key={(isG ? r.g.id : r.s.id)} onMouseEnter={() => setIdx(i)} onClick={() => go(href)} className={`flex w-full items-center gap-3 px-4 py-2.5 text-left transition ${on ? "bg-[#FF6A00]/12" : "hover:bg-white/5"}`}>
                  <span className="grid h-9 w-9 shrink-0 place-items-center overflow-hidden rounded-md bg-white/5">
                    {cover ? <img src={cover} alt="" className="h-full w-full object-cover" /> : isG ? <Gamepad2 className="h-4 w-4 text-[#9AA3AF]" /> : <Radar className="h-4 w-4 text-[#9AA3AF]" />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className={`block truncate text-sm font-semibold ${on ? "text-[#FF6A00]" : "text-white"}`}>{title}</span>
                    <span className="block truncate font-mono text-[11px] text-[#9A9186]">{sub}</span>
                  </span>
                  {!isG && (
                    <span className="flex shrink-0 items-center gap-3 font-mono text-[11px]">
                      <span className="flex items-center gap-1 text-[#9AA3AF]"><Users className="h-3 w-3" />{r.s.players}/{r.s.max_players}</span>
                      <span className="flex items-center gap-1 text-[#9AA3AF]"><Wifi className="h-3 w-3" />{r.s.ping == null ? "-" : r.s.ping + "РјСЃ"}</span>
                      <span className={`rounded px-1.5 py-0.5 text-[10px] font-black uppercase ${r.s.status === "online" ? "bg-[#FF6A00]/15 text-[#FF6A00]" : "bg-white/5 text-[#9A9186]"}`}>{r.s.status === "online" ? "on" : "off"}</span>
                    </span>
                  )}
                </button>
              );
            })}
          </motion.div>
        )}
      </div>
      <div className="mb-3 flex justify-end"><LiveRefresh /></div>
      <div className="mb-4 flex items-center justify-between">
        <p className="label text-[#9AA3AF]">РќР°Р№РґРµРЅРѕ: {filtered.length} / {rows.length}</p>
        <p className="label text-[#9A9186]">РќРµС‚ РѕС‚РІРµС‚Р° - РЅРµС‚ РґР°РЅРЅС‹С… (Р±РµР· РїРѕРґРјРµРЅС‹)</p>
      </div>
      {state === "empty" && (
        <div className="rounded-xl border border-dashed border-white/15 bg-[#121214] p-16 text-center">
          <p className="font-display text-2xl font-black text-white">Р’ РєР°С‚Р°Р»РѕРіРµ РїРѕРєР° РЅРµС‚ СЃРµСЂРІРµСЂРѕРІ</p>
          <p className="label mt-2 text-[#9A9186]">РњРѕРЅРёС‚РѕСЂРёРЅРі РµС‰С‘ РЅРµ РЅР°РїРѕР»РЅРµРЅ. РРіСЂРѕРєРё РјРѕРіСѓС‚ СЃРјРѕС‚СЂРµС‚СЊ РёРіСЂС‹, РІР»Р°РґРµР»СЊС†С‹ - РґРѕР±Р°РІРёС‚СЊ СЃРµСЂРІРµСЂ.</p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link href="/games" className="inline-flex min-h-[44px] items-center rounded-md bg-[#FF6A00] px-5 py-2.5 text-base font-black text-black hover:bg-[#FF8A3D]">РЎРјРѕС‚СЂРµС‚СЊ РёРіСЂС‹</Link>
            <Link href="/dashboard/add-server" className="inline-flex min-h-[44px] items-center rounded-md border border-white/15 bg-white/5 px-5 py-2.5 text-base font-bold text-white hover:border-[#FF6A00]/50">РЇ РІР»Р°РґРµР»РµС†: РґРѕР±Р°РІРёС‚СЊ СЃРµСЂРІРµСЂ</Link>
          </div>
        </div>
      )}
      {rows.length > 0 && (
        <div className="overflow-x-auto rounded-xl border border-white/10 bg-[#121214]">
          <div className="grid min-w-[900px] grid-cols-[minmax(280px,2fr)_140px_120px_90px_110px_150px] items-center gap-4 border-b border-white/10 px-5 py-3">
            {table.getHeaderGroups()[0].headers.map((h) => (
              <button key={h.id} onClick={h.column.getToggleSortingHandler()} className="label flex items-center gap-1 text-left text-[#9AA3AF] transition hover:text-white">
                {flexRender(h.column.columnDef.header, h.getContext())}
                {h.column.getIsSorted() === "asc" && "в†‘"}
                {h.column.getIsSorted() === "desc" && "в†“"}
                {!h.column.getIsSorted() && h.column.getCanSort() && <ArrowUpDown className="h-3 w-3 opacity-40" />}
              </button>
            ))}
          </div>
          {shown.map((row, i) => (
            <div key={row.id} className={`grid min-w-[900px] grid-cols-[minmax(280px,2fr)_140px_120px_90px_110px_150px] items-center gap-4 px-5 py-4 transition hover:bg-white/[0.04] ${i !== shown.length - 1 ? "border-b border-white/5" : ""}`}>
              {row.getVisibleCells().map((cell) => (<div key={cell.id}>{flexRender(cell.column.columnDef.cell, cell.getContext())}</div>))}
            </div>
          ))}
          {visible < filtered.length && (
            <div className="border-t border-white/10 p-4 text-center">
              <button onClick={() => setVisible((v) => v + 50)} className="inline-flex min-h-[44px] items-center rounded-md border border-white/15 bg-white/5 px-6 py-2.5 text-sm font-bold text-white transition hover:border-[#FF6A00]/50">РџРѕРєР°Р·Р°С‚СЊ РµС‰С‘ 50 РёР· {filtered.length}</button>
            </div>
          )}
          {filtered.length === 0 && (
            <div className="px-5 py-16 text-center">
              <p className="font-display text-2xl font-black text-white">РЎРёРіРЅР°Р» РЅРµ РЅР°Р№РґРµРЅ</p>
              <p className="label mt-2 text-[#9A9186]">РР·РјРµРЅРё РїР°СЂР°РјРµС‚СЂС‹ РїРѕРёСЃРєР° РёР»Рё СЃР±СЂРѕСЃСЊ С„РёР»СЊС‚СЂ РёРіСЂС‹</p>
              <button onClick={() => { setQ(""); setGame("ALL"); }} className="mt-4 inline-flex min-h-[40px] items-center rounded-md border border-[#FF6A00]/40 bg-[#FF6A00]/10 px-4 text-sm font-bold text-[#FF8A3D] hover:bg-[#FF6A00]/20">РЎР±СЂРѕСЃРёС‚СЊ</button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
function RowActions({ server }: { server: ServerRow }) {
  const router = useRouter();
  const [copied, setCopied] = useState(false);
  const [voteState, setVoteState] = useState<"idle" | "voted" | "dup" | "limit" | "bind" | "error">("idle");
  const copy = async () => { await navigator.clipboard.writeText(`${server.address}:${server.port}`); setCopied(true); setTimeout(() => setCopied(false), 1500); };
  const vote = async () => {
    if (voteState === "voted") return;
    try {
      const res = await fetch("/api/v1/server/vote", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ serverId: server.id }) });
      if (res.ok) setVoteState("voted");
      else if (res.status === 401) router.push(`/login?next=/servers/${server.id}`);
      else if (res.status === 403) setVoteState("bind");
      else if (res.status === 409) setVoteState("dup");
      else if (res.status === 429) setVoteState("limit");
      else setVoteState("error");
    } catch { setVoteState("error"); }
  };
  const label = voteState === "voted" ? "РџСЂРёРЅСЏС‚Рѕ" : voteState === "dup" ? "РЈР¶Рµ РіРѕР»РѕСЃРѕРІР°Р»" : voteState === "limit" ? "Р›РёРјРёС‚" : voteState === "bind" ? "РќСѓР¶РµРЅ Steam" : voteState === "error" ? "РћС€РёР±РєР°" : "Р“РѕР»РѕСЃ";
  return (
    <div className="flex items-center justify-end gap-2">
      <button onClick={copy} className="grid h-9 w-9 place-items-center rounded-md border border-white/10 transition hover:bg-white/5" title="РЎРєРѕРїРёСЂРѕРІР°С‚СЊ IP">{copied ? <Check className="h-4 w-4 text-[#FF8A3D]" /> : <Copy className="h-4 w-4 text-[#9AA3AF]" />}</button>
      <a href={`steam://connect/${server.address}:${server.port}`} className="grid h-9 w-9 place-items-center rounded-md border border-white/10 transition hover:bg-white/5" title="РџРѕРґРєР»СЋС‡РёС‚СЊСЃСЏ С‡РµСЂРµР· Steam"><Play className="h-4 w-4 text-[#9AA3AF]" /></a>
      {voteState === "bind" ? (
        <Link href="/dashboard/profile" className="flex h-9 items-center gap-1.5 rounded-md bg-[#FFB020] px-3 text-xs font-bold uppercase tracking-wide text-black transition hover:bg-[#FBBF24]">РџСЂРёРІСЏР·Р°С‚СЊ Steam</Link>
      ) : (
        <button onClick={vote} className={`flex h-9 items-center gap-1.5 rounded-md px-3 text-xs font-bold uppercase tracking-wide transition ${voteState === "voted" ? "bg-[#FF6A00]/20 text-[#FF8A3D] ring-1 ring-[#FF6A00]/40" : "bg-[#FF6A00] text-black hover:bg-[#FF8A3D]"}`}>{label}</button>
      )}
    </div>
  );
}