"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { motion, MotionConfig } from "framer-motion";
import { Clock, Gift, RotateCcw, Search, Trophy, Users, X } from "lucide-react";
export type GiveawayItem = {
  id: string;
  title: string;
  prize: string;
  description: string | null;
  imageUrl: string | null;
  endDate: string;
  createdAt: string;
  status: string;
  participants: number;
  winnerName: string | null;
};
type Tab = "all" | "active" | "ended";
type SortKey = "ending" | "popular" | "newest";
const SORT_LABEL: Record<SortKey, string> = {
  ending: "Р‘Р»РёР¶Р°Р№С€РёРµ",
  popular: "РџРѕРїСѓР»СЏСЂРЅС‹Рµ",
  newest: "РќРѕРІС‹Рµ",
};
function fmtInt(n: number): string {
  return n.toLocaleString("ru-RU");
}
function fmtDate(iso: string, mounted: boolean): string {
  if (!mounted) return "-";
  try {
    return new Date(iso).toLocaleString("ru-RU", {
      day: "2-digit",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return iso.slice(0, 16).replace("T", " ");
  }
}
function left(ms: number): string {
  if (ms <= 0) return "Р·Р°РІРµСЂС€С‘РЅ";
  const d = Math.floor(ms / 86400000);
  const h = Math.floor((ms % 86400000) / 3600000);
  const m = Math.floor((ms % 3600000) / 60000);
  const s = Math.floor((ms % 60000) / 1000);
  if (d > 0) return `${d}Рґ ${h}С‡`;
  if (h > 0) return `${h}С‡ ${m}Рј`;
  if (m > 0) return `${m}Рј ${s}СЃ`;
  return `${s}СЃ`;
}
export default function GiveawaysClient({ rows }: { rows: GiveawayItem[] }) {
  const [q, setQ] = useState("");
  const [tab, setTab] = useState<Tab>("all");
  const [sort, setSort] = useState<SortKey>("ending");
  const [mounted, setMounted] = useState(false);
  const [now, setNow] = useState(0);
  useEffect(() => {
    setMounted(true);
    setNow(Date.now());
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);
  const isEnded = (g: GiveawayItem) =>
    g.status === "ended" || (mounted && new Date(g.endDate).getTime() <= now);
  const activeCount = rows.filter((g) => !isEnded(g)).length;
  const endedCount = rows.length - activeCount;
  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    let list = rows.filter((g) => {
      const st = isEnded(g) ? "ended" : "active";
      const okTab =
        tab === "all" ||
        (tab === "active" && st === "active") ||
        (tab === "ended" && st === "ended");
      const okQ =
        !term ||
        g.title.toLowerCase().includes(term) ||
        g.prize.toLowerCase().includes(term) ||
        String(g.description ?? "").toLowerCase().includes(term);
      return okTab && okQ;
    });
    list = [...list].sort((a, b) => {
      const ae = isEnded(a);
      const be = isEnded(b);
      if (sort === "ending") {
        if (ae !== be) return ae ? 1 : -1;
        return ae
          ? new Date(b.endDate).getTime() - new Date(a.endDate).getTime()
          : new Date(a.endDate).getTime() - new Date(b.endDate).getTime();
      }
      if (sort === "popular") {
        return (
          b.participants - a.participants ||
          new Date(a.endDate).getTime() - new Date(b.endDate).getTime()
        );
      }
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
    return list;
  }, [rows, q, tab, sort, mounted, now]);
  const state = rows.length === 0 ? "empty" : filtered.length === 0 ? "no-results" : "ok";
  const hasFilters = q.trim().length > 0 || tab !== "all" || sort !== "ending";
  return (
    <MotionConfig reducedMotion="user">
      <div data-giveaways-state={state} className="mx-auto max-w-[1200px] px-4 py-12 sm:px-6">
        <div className="mb-10 border-b border-white/10 pb-8">
          <p className="label mb-2 text-[#9AA3AF]">РџСЂРёР·С‹ / СЃРѕРѕР±С‰РµСЃС‚РІРѕ</p>
          <h1 className="font-display text-4xl font-black text-white sm:text-5xl md:text-6xl">
            Р РѕР·С‹РіСЂС‹С€Рё <span className="text-[#FF6A00]">GAMEPORT</span>
          </h1>
          <p className="mt-4 max-w-2xl text-sm leading-relaxed text-[#9AA3AF] sm:text-base">
            VIP-РґРѕСЃС‚СѓРїС‹, РєСЂРµРґРёС‚С‹, СЂРµСЃСѓСЂСЃС‹ Рё РѕСЃРѕР±С‹Рµ РЅР°РіСЂР°РґС‹ РѕС‚ СЃРµСЂРІРµСЂРѕРІ РїР°СЂС‚РЅС‘СЂРѕРІ. РђРєС‚РёРІРЅС‹Рµ СЂРѕР·С‹РіСЂС‹С€Рё РїРѕРєР°Р·С‹РІР°СЋС‚
            Р¶РёРІРѕР№ РѕР±СЂР°С‚РЅС‹Р№ РѕС‚СЃС‡С‘С‚, Р·Р°РІРµСЂС€С‘РЅРЅС‹Рµ - РїРѕР±РµРґРёС‚РµР»СЏ, РµСЃР»Рё РѕРЅ СѓР¶Рµ РѕР±СЉСЏРІР»РµРЅ.
          </p>
        </div>
        <div className="mb-6 rounded-xl border border-white/10 bg-[#121214] p-3">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex min-w-[240px] flex-1 items-center gap-2 rounded-md bg-[#17171A] px-3 py-2 ring-1 ring-white/10 focus-within:ring-[#FF6A00]/60">
              <Search className="h-4 w-4 text-[#9A9186]" />
              <input
                type="text"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="РџРѕРёСЃРє: РїСЂРёР·, РЅР°Р·РІР°РЅРёРµ, РѕРїРёСЃР°РЅРёРµвЂ¦"
                className="w-full bg-transparent text-base text-white outline-none placeholder:text-[#9A9186]"
              />
              {q && (
                <button
                  type="button"
                  onClick={() => setQ("")}
                  className="grid h-7 w-7 shrink-0 place-items-center rounded-md text-[#9A9186] transition hover:bg-white/5 hover:text-white"
                  title="РћС‡РёСЃС‚РёС‚СЊ"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value as SortKey)}
              className="min-h-[40px] rounded-md border border-white/10 bg-[#17171A] px-3 text-xs font-semibold uppercase tracking-wide text-white outline-none focus:border-[#FF6A00]/60"
            >
              {(Object.keys(SORT_LABEL) as SortKey[]).map((k) => (
                <option key={k} value={k}>{SORT_LABEL[k]}</option>
              ))}
            </select>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            {([
              ["all", `Р’СЃРµ ${rows.length}`],
              ["active", `РђРєС‚РёРІРЅС‹Рµ ${activeCount}`],
              ["ended", `Р—Р°РІРµСЂС€С‘РЅРЅС‹Рµ ${endedCount}`],
            ] as [Tab, string][]).map(([key, label]) => (
              <button
                key={key}
                type="button"
                aria-pressed={tab === key}
                onClick={() => setTab(key)}
                className={`min-h-[36px] rounded-md border px-3 py-1.5 text-xs font-semibold uppercase tracking-wide transition ${
                  tab === key
                    ? "border-[#FF6A00] bg-[#FF6A00]/15 text-[#FF8A3D]"
                    : "border-white/10 text-[#9AA3AF] hover:bg-white/5 hover:text-white"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <p className="label text-[#9AA3AF]">РџРѕРєР°Р·Р°РЅРѕ: {filtered.length} / {rows.length}</p>
          {hasFilters && (
            <button
              type="button"
              onClick={() => {
                setQ("");
                setTab("all");
                setSort("ending");
              }}
              className="inline-flex min-h-[36px] items-center gap-2 rounded-md border border-white/10 bg-white/5 px-3 text-xs font-bold text-[#9AA3AF] transition hover:text-white"
            >
              <RotateCcw className="h-3.5 w-3.5" /> РЎР±СЂРѕСЃРёС‚СЊ
            </button>
          )}
        </div>
        {state === "empty" && (
          <div className="rounded-xl border border-dashed border-white/15 bg-[#121214] p-16 text-center">
            <Gift className="mx-auto h-8 w-8 text-[#9A9186]" />
            <p className="font-display mt-4 text-2xl font-black text-white">РђРєС‚РёРІРЅС‹С… СЂРѕР·С‹РіСЂС‹С€РµР№ РїРѕРєР° РЅРµС‚</p>
            <p className="label mt-2 text-[#9A9186]">РќРѕРІС‹Рµ РїСЂРёР·С‹ РїРѕСЏРІСЏС‚СЃСЏ РїРѕСЃР»Рµ РјРѕРґРµСЂР°С†РёРё РІ Р°РґРјРёРЅРєРµ.</p>
            <Link
              href="/dashboard/tickets"
              className="mt-6 inline-flex min-h-[44px] items-center rounded-md border border-[#FF6A00]/40 bg-[#FF6A00]/10 px-5 text-sm font-bold text-[#FF8A3D] transition hover:bg-[#FF6A00]/20"
            >
              РџСЂРµРґР»РѕР¶РёС‚СЊ СЂРѕР·С‹РіСЂС‹С€
            </Link>
          </div>
        )}
        {state === "no-results" && (
          <div className="rounded-xl border border-dashed border-white/15 bg-[#121214] p-14 text-center">
            <p className="font-display text-2xl font-black text-white">РќРёС‡РµРіРѕ РЅРµ РЅР°Р№РґРµРЅРѕ</p>
            <p className="label mt-2 text-[#9A9186]">РџРѕРїСЂРѕР±СѓР№ РґСЂСѓРіРѕР№ Р·Р°РїСЂРѕСЃ РёР»Рё РїРµСЂРµРєР»СЋС‡Рё РІРєР»Р°РґРєСѓ СЃС‚Р°С‚СѓСЃР°.</p>
          </div>
        )}
        {state === "ok" && (
          <div className="grid gap-5 md:grid-cols-2">
            {filtered.map((g, i) => {
              const ended = isEnded(g);
              const ms = new Date(g.endDate).getTime() - now;
              const urgent = !ended && mounted && ms > 0 && ms < 86400000;
              return (
                <motion.article
                  key={g.id}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: Math.min(i, 8) * 0.04, duration: 0.3 }}
                  className="lift group relative flex flex-col overflow-hidden rounded-xl border border-white/10 bg-[#121214]"
                >
                  <div className="relative aspect-[16/9] overflow-hidden bg-[#0F0F12]">
                    {g.imageUrl ? (
                      <img
                        src={g.imageUrl}
                        alt=""
                        loading="lazy"
                        decoding="async"
                        className="h-full w-full object-cover opacity-75 transition duration-500 group-hover:scale-105 group-hover:opacity-95"
                      />
                    ) : (
                      <div className="h-full w-full bg-gradient-to-br from-[#1A1208] via-[#121214] to-[#0A0A0B]" />
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-[#0A0A0B] via-transparent to-transparent" />
                    <span
                      className={`absolute left-4 top-4 inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[10px] font-black uppercase tracking-wide ${
                        ended
                          ? "border-white/15 bg-white/8 text-[#9AA3AF]"
                          : urgent
                            ? "border-[#FF6A00]/50 bg-[#FF6A00]/18 text-[#FF8A3D]"
                            : "border-[#10B981]/35 bg-[#10B981]/12 text-[#10B981]"
                      }`}
                    >
                      {ended ? "Р—Р°РІРµСЂС€С‘РЅ" : urgent ? "РЎРєРѕСЂРѕ С„РёРЅР°Р»" : "РђРєС‚РёРІРЅС‹Р№"}
                    </span>
                  </div>
                  <div className="flex flex-1 flex-col gap-4 p-5">
                    <div>
                      <h2 className="font-display text-xl font-black leading-snug text-white group-hover:text-[#FF6A00]">
                        {g.title}
                      </h2>
                      <p className="mt-2 inline-flex items-center gap-2 text-sm font-bold text-[#FFB020]">
                        <Gift className="h-4 w-4" /> {g.prize}
                      </p>
                    </div>
                    {g.description && (
                      <p className="line-clamp-3 text-sm leading-relaxed text-[#9AA3AF]">{g.description}</p>
                    )}
                    <div className="mt-auto grid gap-3 border-t border-white/10 pt-4 text-sm">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <span className="inline-flex items-center gap-1.5 font-mono text-[#9AA3AF]">
                          <Users className="h-3.5 w-3.5 text-[#FF6A00]" /> {fmtInt(g.participants)} СѓС‡Р°СЃС‚РЅРёРєРѕРІ
                        </span>
                        <span className="inline-flex items-center gap-1.5 font-mono text-[#9AA3AF]">
                          <Clock className="h-3.5 w-3.5 text-[#FF6A00]" />
                          {ended ? fmtDate(g.endDate, mounted) : mounted ? left(ms) : "-"}
                        </span>
                      </div>
                      {ended && (
                        <p className="label inline-flex items-center gap-2 text-[#9A9186]">
                          <Trophy className="h-3.5 w-3.5 text-[#FFB020]" />
                          {g.winnerName ? `РџРѕР±РµРґРёС‚РµР»СЊ: ${g.winnerName}` : "РџРѕР±РµРґРёС‚РµР»СЊ Р±СѓРґРµС‚ РѕР±СЉСЏРІР»РµРЅ"}
                        </p>
                      )}
                    </div>
                    <Link
                      href={`/giveaways/${g.id}`}
                      className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-md px-4 text-sm font-black transition ${
                        ended
                          ? "border border-white/10 bg-white/5 text-white hover:border-[#FF6A00]/40"
                          : "bg-[#FF6A00] text-black hover:bg-[#FF8A3D]"
                      }`}
                    >
                      {ended ? "РЎРјРѕС‚СЂРµС‚СЊ РёС‚РѕРіРё" : "РЈС‡Р°СЃС‚РІРѕРІР°С‚СЊ"}
                    </Link>
                  </div>
                </motion.article>
              );
            })}
          </div>
        )}
      </div>
    </MotionConfig>
  );
}