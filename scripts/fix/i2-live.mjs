import fs from "node:fs";
import path from "node:path";
const R = process.cwd();
const BK = path.join(R, ".gameport-backups", "i2-live");
fs.mkdirSync(BK, { recursive: true });
const nobom = s => s.charCodeAt(0) === 0xFEFF ? s.slice(1) : s;
const P = p => path.join(R, p);
const rd = p => fs.readFileSync(P(p), "utf8");
const wr = (p, s) => { fs.mkdirSync(path.dirname(P(p)), { recursive: true }); fs.writeFileSync(P(p), s, "utf8"); };
function bk(p){ if(!fs.existsSync(P(p)))return; const d=path.join(BK,p.replace(/[\\/:*?"<>|[\]]/g,"_")); fs.mkdirSync(path.dirname(d),{recursive:true}); fs.copyFileSync(P(p),d); }
const out=[], warn=[];
function patch(file, pairs){
  if(!fs.existsSync(P(file))){ warn.push("missing "+file); return; }
  bk(file);
  let s = nobom(rd(file)), n = 0;
  for (const [a,b] of pairs){
    if(!s.includes(a)){ warn.push(file+" :: not found :: "+String(a).slice(0,70)); continue; }
    n += s.split(a).length - 1; s = s.split(a).join(b);
  }
  wr(file, s); out.push(file+"  ("+n+")");
}
const LIVENUMBER = `"use client";
import { useEffect, useRef, useState } from "react";
type Props = { value: number; className?: string; duration?: number; intro?: boolean };
export default function LiveNumber({ value, className = "", duration = 700, intro = false }: Props) {
  const target = Number.isFinite(value) ? Math.round(value) : 0;
  const [n, setN] = useState(target);
  const prev = useRef<number | null>(null);
  const raf = useRef(0);
  useEffect(() => {
    const reduce = typeof window !== "undefined"
      && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const first = prev.current === null;
    const from = first ? (intro ? Math.round(target * 0.9) : target) : (prev.current as number);
    prev.current = target;
    if (reduce || from === target) { setN(target); return; }
    const t0 = performance.now();
    const tick = (t: number) => {
      const p = Math.min(1, (t - t0) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      setN(Math.round(from + (target - from) * eased));
      if (p < 1) raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf.current);
  }, [target, duration, intro]);
  return <span className={"gp-num " + className}>{n.toLocaleString("ru-RU")}</span>;
}
`;
wr("src/components/motion/LiveNumber.tsx", LIVENUMBER);
out.push("created LiveNumber: SSR-safe counter, never renders zero");
const LIVEREFRESH = `"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { RefreshCw } from "lucide-react";
export default function LiveRefresh({ intervalMs = 90000 }: { intervalMs?: number }) {
  const router = useRouter();
  const [at, setAt] = useState(() => Date.now());
  const [age, setAge] = useState(0);
  const [busy, setBusy] = useState(false);
  const loop = useRef<ReturnType<typeof setInterval> | null>(null);
  const refresh = useCallback(() => {
    setBusy(true);
    setAt(Date.now());
    router.refresh();
    const t = setTimeout(() => setBusy(false), 900);
    return () => clearTimeout(t);
  }, [router]);
  useEffect(() => {
    const tick = () => setAge(Math.max(0, Math.round((Date.now() - at) / 1000)));
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [at]);
  useEffect(() => {
    loop.current = setInterval(() => {
      if (document.visibilityState === "visible") refresh();
    }, intervalMs);
    return () => { if (loop.current) clearInterval(loop.current); };
  }, [intervalMs, refresh]);
  const label = age < 60 ? age + "s" : Math.floor(age / 60) + "m";
  return (
    <div className="flex items-center gap-2 rounded-lg border border-white/10 bg-[#121214] px-3 py-2">
      <span className="relative flex h-2 w-2">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#FF6A00] opacity-60" />
        <span className="relative inline-flex h-2 w-2 rounded-full bg-[#FF6A00]" />
      </span>
      <span className="font-mono text-[11px] font-black uppercase tracking-[0.16em] text-[#FF8A3D]">live</span>
      <span className="gp-num font-mono text-[11px] text-[#6B7268]">{label}</span>
      <button
        type="button"
        onClick={refresh}
        aria-label="Refresh catalog"
        className="ml-1 grid h-7 w-7 place-items-center rounded-md text-[#9AA3AF] transition hover:bg-white/5 hover:text-white"
      >
        <RefreshCw className={"h-3.5 w-3.5 " + (busy ? "animate-spin" : "")} />
      </button>
    </div>
  );
}
`;
wr("src/components/servers/LiveRefresh.tsx", LIVEREFRESH);
out.push("created LiveRefresh: age-of-data + auto refresh, pauses on hidden tab");
patch("app/page.tsx", [
  ['import { db } from "../packages/db/src/client";', 'import { db } from "../packages/db/src/client";\nimport LiveNumber from "@/components/motion/LiveNumber";'],
  ["{fmt(Number(stats.total_servers || 0))}", '<LiveNumber value={Number(stats.total_servers || 0)} intro />'],
  ["{fmt(Number(stats.total_players || 0))}", '<LiveNumber value={Number(stats.total_players || 0)} intro />'],
  ["{fmt(Number(stats.active_servers || 0))}", '<LiveNumber value={Number(stats.active_servers || 0)} intro />'],
  ["{fmt(g.total_players)}", '<LiveNumber value={Number(g.total_players || 0)} />'],
  ['className="group block overflow-hidden rounded-xl border border-white/10 bg-[#121214] transition hover:border-[#FF6A00]/40"', 'className="gp-tilt group block overflow-hidden rounded-xl border border-white/10 bg-[#121214] transition hover:border-[#FF6A00]/40"'],
  ['className="group relative block overflow-hidden rounded-xl border border-white/10 bg-[#121214] transition hover:border-[#FF6A00]/40"', 'className="gp-tilt group relative block overflow-hidden rounded-xl border border-white/10 bg-[#121214] transition hover:border-[#FF6A00]/40"'],
  ['className="relative overflow-hidden rounded-2xl border border-[#FF6A00]/25 bg-gradient-to-br from-[#0D1110] via-[#121214] to-[#0A0A0B] px-6 py-14 text-center sm:px-12"', 'className="gp-glow relative overflow-hidden rounded-2xl border border-[#FF6A00]/25 bg-gradient-to-br from-[#0D1110] via-[#121214] to-[#0A0A0B] px-6 py-14 text-center sm:px-12"'],
]);
patch("src/components/servers/ServersClient.tsx", [
  ['import { Search, ArrowUpDown, Check, Copy, Play, Trophy, Crown, RefreshCw, AlertTriangle } from "lucide-react";', 'import { Search, ArrowUpDown, Check, Copy, Play, Trophy, Crown, RefreshCw, AlertTriangle } from "lucide-react";\nimport LiveRefresh from "./LiveRefresh";'],
  ['<div className="mb-4 flex items-center justify-between">', '<div className="mb-3 flex justify-end"><LiveRefresh /></div>\n        <div className="mb-4 flex items-center justify-between">'],
]);
patch("src/components/games/GamesClient.tsx", [
  ['className="group block overflow-hidden rounded-xl border border-white/10 bg-[#121214] transition hover:border-[#FF6A00]/40"', 'className="gp-tilt group block overflow-hidden rounded-xl border border-white/10 bg-[#121214] transition hover:border-[#FF6A00]/40"'],
]);
patch("app/servers/[id]/page.tsx", [
  ['import ServerVoteButton from "@/components/servers/ServerVoteButton";', 'import ServerVoteButton from "@/components/servers/ServerVoteButton";\nimport Reviews from "@/components/servers/Reviews";'],
  ['import { serverStatusSnapshots } from "../../../packages/db/src/schema";', 'import { serverStatusSnapshots, reviews, users } from "../../../packages/db/src/schema";'],
  ["const pct = s.maxPlayers ? Math.min(100, (s.players / s.maxPlayers) * 100) : 0;",
   "const pct = s.maxPlayers ? Math.min(100, (s.players / s.maxPlayers) * 100) : 0;\n  let reviewRows: { id: string; userId: string; userName: string; rating: number; comment: string | null; createdAt: string }[] = [];\n  try {\n    const rr = await db\n      .select({ id: reviews.id, userId: reviews.userId, rating: reviews.rating, comment: reviews.comment, createdAt: reviews.createdAt, userName: users.name })\n      .from(reviews)\n      .leftJoin(users, eq(reviews.userId, users.id))\n      .where(eq(reviews.serverId, id))\n      .orderBy(desc(reviews.createdAt))\n      .limit(50);\n    reviewRows = rr.map((r) => ({\n      id: String(r.id),\n      userId: String(r.userId),\n      userName: r.userName ?? \"\\u0410\\u043D\\u043E\\u043D\\u0438\\u043C\",\n      rating: Number(r.rating ?? 0),\n      comment: r.comment ?? null,\n      createdAt: new Date(r.createdAt).toISOString(),\n    }));\n  catch {}\n"],
  ["<OnlineChart points={points} />", '<OnlineChart points={points} />\n          <Reviews serverId={s.id} initial={reviewRows} />'],
]);
const GW = `import Link from "next/link";
import { notFound } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { ArrowLeft } from "lucide-react";
import { db } from "../../../packages/db/src/client";
import { giveaways, giveawayEntries } from "../../../packages/db/src/schema";
import { getSessionUser } from "@/lib/auth/session";
import GiveawayCard from "@/components/giveaways/GiveawayCard";
export const dynamic = "force-dynamic";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export default async function GiveawayDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  let g: { id: string; title: string; prize: string; endDate: Date; participants: number | null; status: string | null } | null = null;
  try {
    const rows = await db.select().from(giveaways).where(eq(giveaways.id, id)).limit(1);
    g = (rows[0] as typeof g) ?? null;
  } catch {
    notFound();
  }
  if (!g) notFound();
  const user = await getSessionUser();
  let joined = false;
  if (user) {
    try {
      const [e] = await db
        .select({ id: giveawayEntries.id })
        .from(giveawayEntries)
        .where(and(eq(giveawayEntries.giveawayId, id), eq(giveawayEntries.userId, user.id)))
        .limit(1);
      joined = !!e;
    } catch {}
  }
  return (
    <div className="mx-auto max-w-[900px] px-4 py-10 sm:px-6">
      <Link
        href="/giveaways"
        aria-label="Back to giveaways"
        className="label mb-6 inline-flex min-h-[44px] items-center gap-2 font-mono text-[#9AA3AF] transition hover:text-[#FF6A00]"
      >
        <ArrowLeft className="h-4 w-4" /> /giveaways
      </Link>
      <h1 className="font-display mb-6 text-4xl font-black text-white md:text-5xl">{g.title}</h1>
      <div className="gp-tilt max-w-md">
        <GiveawayCard
          g={{
            id: String(g.id),
            title: String(g.title),
            prize: String(g.prize),
            endDate: new Date(g.endDate).toISOString(),
            participants: Number(g.participants ?? 0),
            status: String(g.status ?? "active"),
            joined,
          }}
          loggedIn={!!user}
        />
      </div>
    </div>
  );
}
`;
wr("app/giveaways/[id]/page.tsx", GW);
out.push("created /giveaways/[id]: fixes 404 on the join button, mounts GiveawayCard");
const SK = `export default function Loading() {
  return (
    <div className="mx-auto max-w-[1400px] px-4 py-10 sm:px-6">
      <div className="gp-shimmer h-10 w-64 rounded-lg" />
      <div className="gp-shimmer mt-3 h-4 w-96 rounded" />
      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="rounded-xl border border-white/10 bg-[#121214] p-5">
            <div className="gp-shimmer h-5 w-3/4 rounded" />
            <div className="gp-shimmer mt-3 h-4 w-full rounded" />
            <div className="gp-shimmer mt-2 h-4 w-2/3 rounded" />
            <div className="gp-shimmer mt-5 h-9 w-full rounded-md" />
          </div>
        ))}
      </div>
    </div>
  );
}
`;
for (const dir of ["app/dashboard", "app/blog", "app/projects", "app/giveaways", "app/tools", "app/rating", "app/wipes", "app/promocodes"]) {
  const f = dir + "/loading.tsx";
  if (fs.existsSync(P(f))) { out.push("skip existing " + f); continue; }
  wr(f, SK); out.push("created " + f);
}
patch("app/globals.css", [
  ["  .lift:hover,.gp-tilt:hover{transform:none}", "  .lift:hover,.gp-tilt:hover{transform:none}\n  .reveal{opacity:1;transform:none}"],
]);
console.log("\n=== APPLIED ===");
out.forEach(x => console.log("  OK  " + x));
if (warn.length) { console.log("\n=== WARNINGS ==="); warn.forEach(x => console.log("  !!  " + x)); }
console.log("");