"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { Trophy } from "lucide-react";
type Act = { votedDay: string; serverName: string; serverId: string; userName: string | null; userImage: string | null };
function rel(d: string) {
  const today = new Date().toISOString().slice(0, 10);
  if (d === today) return "сегодня";
  const y = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
  if (d === y) return "вчера";
  try { return new Date(d + "T00:00:00").toLocaleDateString("ru-RU", { day: "2-digit", month: "short" }); } catch { return d; }
}
export default function LiveActivityFeed() {
  const [items, setItems] = useState<Act[]>([]);
  useEffect(() => {
    let c = false;
    fetch("/api/v1.1/activity").then((r) => (r.ok ? r.json() : null)).then((d) => { if (!c && d && d.items) setItems(d.items); }).catch(() => {});
    return () => { c = true; };
  }, []);
  if (items.length === 0) return null;
  return (
    <section className="mx-auto max-w-[1400px] px-4 py-10 sm:px-6">
      <div className="mb-4 flex items-center gap-2">
        <span className="relative flex h-2 w-2"><span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#10B981] opacity-60" /><span className="relative inline-flex h-2 w-2 rounded-full bg-[#10B981]" /></span>
        <p className="label text-[#9AA3AF]">Живая лента</p>
        <h2 className="font-display text-xl font-black text-white">Только что у костра</h2>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {items.slice(0, 9).map((a, i) => (
          <motion.div key={a.serverId + i} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04 }} className="flex items-center gap-3 rounded-lg border border-white/10 bg-[#121214] p-3">
            <span className="grid h-9 w-9 shrink-0 place-items-center overflow-hidden rounded-full bg-white/5">
              {a.userImage ? <img src={a.userImage} alt="" className="h-full w-full object-cover" /> : <Trophy className="h-4 w-4 text-[#FFB020]" />}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm text-[#9AA3AF]"><span className="font-bold text-white">{a.userName ?? "Игрок"}</span> проголосовал за</p>
              <Link href={`/servers/${a.serverId}`} className="block truncate text-sm font-bold text-[#FF8A3D] hover:text-[#FF6A00]">{a.serverName}</Link>
            </div>
            <span className="shrink-0 label">{rel(a.votedDay)}</span>
          </motion.div>
        ))}
      </div>
    </section>
  );
}