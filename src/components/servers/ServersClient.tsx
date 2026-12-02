"use client";
import { useState, useMemo } from "react";
import Link from "next/link";
import {
  useReactTable, getCoreRowModel, getSortedRowModel, getFilteredRowModel,
  flexRender, type ColumnDef, type SortingState, type CellContext, type HeaderContext,
} from "@tanstack/react-table";
import { Search, ArrowUpDown, ChevronDown, Check, Copy, Play, Trophy } from "lucide-react";
export type ServerRow = {
  id: string; name: string; game: string; address: string; port: number;
  players: number; maxPlayers: number; map: string; mode: string;
  votes: number; online: boolean; vip: boolean; wipe: string; ping: number;
};
export default function ServersClient({ rows }: { rows: ServerRow[] }) {
  const [sorting, setSorting] = useState<SortingState>([{ id: "votes", desc: true }]);
  const [globalFilter, setGlobalFilter] = useState("");
  const [gameFilter, setGameFilter] = useState("ALL");
  const games = useMemo(() => ["ALL", ...Array.from(new Set(rows.map((r) => r.game)))], [rows]);
  const columns = useMemo<ColumnDef<ServerRow>[]>(() => [
    {
      accessorKey: "name",
      header: "Сервер",
      cell: (info: CellContext<ServerRow, unknown>) => {
        const s = info.row.original;
        return (
          <div className="flex items-center gap-3">
            <span className={`h-2 w-2 shrink-0 rounded-full ${s.online ? "bg-[#C9F24D]" : "bg-[#6B7268]/40"}`} />
            <div className="min-w-0">
              <Link href={`/servers/${s.id}`} className="font-display block truncate text-base font-bold hover:text-[#0E2A1F]/70">
                {s.name}
              </Link>
              <p className="label mt-0.5">{s.game} · {s.map}</p>
            </div>
          </div>
        );
      },
    },
    {
      accessorKey: "players",
      header: "Онлайн",
      cell: (info: CellContext<ServerRow, unknown>) => {
        const s = info.row.original;
        const pct = s.maxPlayers ? Math.min(100, (s.players / s.maxPlayers) * 100) : 0;
        return (
          <div className="w-32">
            <p className="mb-1 font-mono text-xs">
              {s.players}<span className="text-[#6B7268]">/{s.maxPlayers}</span>
            </p>
            <div className="h-1 w-full rounded-full bg-[#161A17]/10">
              <div className="h-full rounded-full bg-[#0E2A1F]" style={{ width: `${pct}%` }} />
            </div>
          </div>
        );
      },
    },
    {
      accessorKey: "mode",
      header: "Режим",
      cell: (info: CellContext<ServerRow, unknown>) => <span className="text-sm">{String(info.getValue())}</span>,
    },
    {
      accessorKey: "ping",
      header: "Пинг",
      cell: (info: CellContext<ServerRow, unknown>) => {
        const v = Number(info.getValue());
        return <span className={`font-mono text-sm ${v < 30 ? "text-[#0E2A1F]" : v < 50 ? "text-[#6B7268]" : "text-[#B45309]"}`}>{v} мс</span>;
      },
    },
    {
      accessorKey: "votes",
      header: "Рейтинг",
      cell: (info: CellContext<ServerRow, unknown>) => (
        <span className="flex items-center gap-1.5 font-mono text-sm font-semibold">
          <Trophy className="h-3.5 w-3.5 text-[#B45309]" /> {info.row.original.votes}
        </span>
      ),
    },
    {
      id: "actions",
      header: "",
      cell: (info: CellContext<ServerRow, unknown>) => <RowActions server={info.row.original} />,
    },
  ], []);
  const table = useReactTable({
    data: rows,
    columns,
    state: { sorting, globalFilter },
    onSortingChange: setSorting,
    onGlobalFilterChange: setGlobalFilter,
    globalFilterFn: (row, _id, value) => {
      const v = String(value).toLowerCase();
      const s = row.original;
      return s.name.toLowerCase().includes(v) || s.game.toLowerCase().includes(v) || s.map.toLowerCase().includes(v);
    },
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
  });
  const filtered = table.getFilteredRowModel().rows;
  return (
    <div className="mx-auto max-w-[1400px] px-6 py-12">
      <div className="hairline mb-8 flex items-end justify-between pb-4">
        <div>
          <p className="label mb-2">Мониторинг / RU</p>
          <h1 className="font-display text-5xl font-bold md:text-6xl">Проверенные<br />сигналы</h1>
        </div>
        <p className="label hidden md:block">Проверки каждые 5 минут</p>
      </div>
      <div className="mb-6 flex flex-wrap items-center gap-3 rounded-lg border border-[#161A17]/10 bg-white p-3">
        <div className="flex min-w-[240px] flex-1 items-center gap-2 rounded-md bg-[#F2F1EA] px-3 py-2">
          <Search className="h-4 w-4 text-[#6B7268]" />
          <input
            value={globalFilter}
            onChange={(e) => setGlobalFilter(e.target.value)}
            placeholder="Игра, название, карта…"
            className="w-full bg-transparent text-sm outline-none placeholder:text-[#6B7268]"
          />
        </div>
        <div className="flex flex-wrap gap-2">
          {games.map((g) => (
            <button
              key={g}
              onClick={() => {
                setGameFilter(g);
                if (g === "ALL") table.resetGlobalFilter();
                else setGlobalFilter(g);
              }}
              className={`rounded-md border px-3 py-2 text-xs font-semibold uppercase tracking-wide transition-colors ${
                gameFilter === g
                  ? "border-[#0E2A1F] bg-[#0E2A1F] text-[#F2F1EA]"
                  : "border-[#161A17]/10 text-[#6B7268] hover:bg-[#F2F1EA]"
              }`}
            >
              {g === "ALL" ? "Все игры" : g}
            </button>
          ))}
        </div>
        <button className="flex items-center gap-1 rounded-md border border-[#161A17]/10 px-3 py-2 text-sm hover:bg-[#F2F1EA]">
          VIP <ChevronDown className="h-4 w-4 text-[#6B7268]" />
        </button>
      </div>
      <div className="mb-4 flex items-center justify-between">
        <p className="label">Найдено: {filtered.length} / {rows.length}</p>
        <p className="label">Нет ответа или нет поддержки - нет данных</p>
      </div>
      <div className="overflow-hidden rounded-lg border border-[#161A17]/10 bg-white">
        <div className="hairline grid grid-cols-[minmax(280px,2fr)_140px_120px_90px_110px_140px] items-center gap-4 px-5 py-3">
          {table.getHeaderGroups()[0].headers.map((h) => (
            <button
              key={h.id}
              onClick={h.column.getToggleSortingHandler()}
              className="label flex items-center gap-1 text-left hover:text-[#0E2A1F]"
            >
              {flexRender(h.column.columnDef.header, h.getContext())}
              {h.column.getIsSorted() === "asc" && "↑"}
              {h.column.getIsSorted() === "desc" && "↓"}
              {!h.column.getIsSorted() && h.column.getCanSort() && <ArrowUpDown className="h-3 w-3 opacity-40" />}
            </button>
          ))}
        </div>
        {filtered.map((row, i) => (
          <div
            key={row.id}
            className={`grid grid-cols-[minmax(280px,2fr)_140px_120px_90px_110px_140px] items-center gap-4 px-5 py-4 transition-colors hover:bg-[#F2F1EA]/60 ${
              i !== filtered.length - 1 ? "border-b border-[#161A17]/8" : ""
            }`}
          >
            {row.getVisibleCells().map((cell) => (
              <div key={cell.id}>{flexRender(cell.column.columnDef.cell, cell.getContext())}</div>
            ))}
          </div>
        ))}
        {filtered.length === 0 && (
          <div className="px-5 py-16 text-center">
            <p className="font-display text-2xl font-bold">Сигнал не найден</p>
            <p className="label mt-2">Измени параметры поиска</p>
          </div>
        )}
      </div>
    </div>
  );
}
function RowActions({ server }: { server: ServerRow }) {
  const [copied, setCopied] = useState(false);
  const [voted, setVoted] = useState(false);
  const copy = async () => {
    await navigator.clipboard.writeText(`${server.address}:${server.port}`);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };
  const vote = async () => {
    if (voted) return;
    const res = await fetch("/api/v1/server/vote", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ serverId: server.id }),
    });
    if (res.ok) setVoted(true);
  };
  return (
    <div className="flex items-center justify-end gap-2">
      <button onClick={copy} className="grid h-8 w-8 place-items-center rounded-md border border-[#161A17]/10 hover:bg-[#F2F1EA]" title="Скопировать IP">
        {copied ? <Check className="h-4 w-4 text-[#0E2A1F]" /> : <Copy className="h-4 w-4 text-[#6B7268]" />}
      </button>
      <a
        href={`steam://connect/${server.address}:${server.port}`}
        className="grid h-8 w-8 place-items-center rounded-md border border-[#161A17]/10 hover:bg-[#F2F1EA]"
        title="Подключиться через Steam"
      >
        <Play className="h-4 w-4 text-[#6B7268]" />
      </a>
      <button
        onClick={vote}
        className={`flex h-8 items-center gap-1.5 rounded-md px-3 text-xs font-bold uppercase tracking-wide transition-colors ${
          voted ? "bg-[#C9F24D] text-[#0E2A1F]" : "bg-[#0E2A1F] text-[#F2F1EA] hover:bg-[#143828]"
        }`}
      >
        {voted ? "Принято" : "Голос"}
      </button>
    </div>
  );
}