"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { CalendarClock, Flame } from "lucide-react";

type W = { id: string; serverId: string; server: string; game: string; gameSlug: string; when: string; type: string };

function left(ms: number) {
  if (ms <= 0) return "вайп идёт";
  const d = Math.floor(ms / 86400000);
  const h = Math.floor((ms % 86400000) / 3600000);
  const m = Math.floor((ms % 3600000) / 60000);
  if (d > 0) return `${d}д ${h}ч`;
  if (h > 0) return `${h}ч ${m}м`;
  return `${m}м`;
}

export default function HomeWipeTeaser() {
  const [w, setW] = useState<W | null>(null);
  useEffect(() => {
    let c = false;
    fetch("/api/v1.1/wipes/upcoming").then((r) => (r.ok ? r.json() : null)).then((d) => { if (!c && d && d.items && d.items[0]) setW(d.items[0]); }).catch(() => {});
    return () => { c = true; };
  }, []);
  if (!w) return null;
  const ms = +new Date(w.when) - Date.now();
  return (
    <section className="mx-auto max-w-[1400px] px-4 py-6 sm:px-6">
      <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
        className="relative overflow-hidden rounded-xl border border-[#FF6A00]/25 bg-gradient-to-r from-[#1A1208] via-[#121214] to-[#0A0A0B] p-4 md:p-5">
        <div className="pointer-events-none absolute -right-8 -top-8 h-40 w-40 rounded-full bg-[#FF6A00]/10 blur-3xl" />
        <div className="relative flex flex-wrap items-center justify-between gap-4">
          <div className="flex min-w-0 items-center gap-3">
            <span className="relative flex h-2.5 w-2.5 shrink-0">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#FF6A00] opacity-60" />
              <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-[#FF6A00]" />
            </span>
            <div className="min-w-0">
              <p className="label mb-0.5 flex items-center gap-1.5 text-[#FF8A3D]"><Flame className="h-3.5 w-3.5" /> Ближайший вайп</p>
              <Link href={`/servers/${w.serverId}`} className="font-display block truncate text-base font-black text-white hover:text-[#FF6A00] md:text-lg">{w.server}</Link>
              <p className="label truncate text-[#9A9186]">{w.game} · {new Date(w.when).toLocaleString("ru-RU", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })} МСК</p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-4">
            <p className="font-mono text-2xl font-black tabular-nums text-[#FF6A00] md:text-3xl">{left(ms)}</p>
            <Link href="/wipes" className="inline-flex min-h-[40px] items-center gap-2 rounded-md border border-white/15 bg-white/5 px-4 text-sm font-bold text-white transition hover:border-[#FF6A00]/50">
              <CalendarClock className="h-4 w-4" /> Календарь
            </Link>
          </div>
        </div>
      </motion.div>
    </section>
  );
}