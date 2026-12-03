"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Bell, Check } from "lucide-react";
type Wipe = {
  id: string; serverId: string; server: string; game: string; gameSlug: string;
  when: string; type: string; description: string | null;
};
function useNow() {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(id);
  }, []);
  return now;
}
function fmtLeft(ms: number): string {
  if (ms <= 0) return "вайп начался";
  const d = Math.floor(ms / 86400000);
  const h = Math.floor((ms % 86400000) / 3600000);
  const m = Math.floor((ms % 3600000) / 60000);
  if (d > 0) return `${d} д ${h} ч`;
  if (h > 0) return `${h} ч ${m} мин`;
  return `${m} мин`;
}
const TYPE_LABEL: Record<string, string> = { full: "Полный", map: "Карта", blueprint: "Чертежи", none: "Без вайпа" };
export default function WipeList({ items }: { items: Wipe[] }) {
  const now = useNow();
  const [game, setGame] = useState("ALL");
  const [subscribed, setSubscribed] = useState<Set<string>>(new Set());
  const games = useMemo(() => ["ALL", ...Array.from(new Set(items.map((i) => i.game)))], [items]);
  const filtered = useMemo(
    () => items.filter((i) => game === "ALL" || i.game === game).sort((a, b) => +new Date(a.when) - +new Date(b.when)),
    [items, game],
  );
  const future = filtered.filter((i) => +new Date(i.when) > now);
  const past = filtered.filter((i) => +new Date(i.when) <= now);
  return (
    <div>
      <div className="mb-6 flex flex-wrap gap-2">
        {games.map((g) => (
          <button
            key={g}
            onClick={() => setGame(g)}
            className={`rounded-md border px-3 py-2 text-xs font-semibold uppercase tracking-wide transition-colors ${
              game === g ? "border-[#0E2A1F] bg-[#0E2A1F] text-[#F2F1EA]" : "border-[#161A17]/10 text-[#6B7268] hover:bg-[#F2F1EA]"
            }`}
          >
            {g === "ALL" ? "Все игры" : g}
          </button>
        ))}
      </div>
      <div className="overflow-hidden rounded-lg border border-[#161A17]/10 bg-white">
        {future.map((w, i) => {
          const left = +new Date(w.when) - now;
          return (
            <div key={w.id} className={`flex flex-wrap items-center gap-4 px-5 py-4 ${i !== future.length - 1 ? "border-b border-[#161A17]/8" : ""}`}>
              <div className="w-24 shrink-0">
                <p className="font-display text-xl font-bold leading-none">{new Date(w.when).getDate()} {new Date(w.when).toLocaleDateString("ru-RU", { month: "short" })}</p>
                <p className="label mt-1">{new Date(w.when).toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" })} МСК</p>
              </div>
              <span className="shrink-0 rounded bg-[#161A17]/5 px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-[#6B7268]">{w.game}</span>
              <div className="min-w-0 flex-1">
                <Link href={`/servers/${w.serverId}`} className="font-display block truncate text-lg font-bold hover:text-[#0E2A1F]/70">{w.server}</Link>
                {w.description && <p className="label mt-0.5">{w.description}</p>}
              </div>
              <span className="label hidden sm:block">{TYPE_LABEL[w.type] ?? w.type}</span>
              <span className={`w-28 shrink-0 text-right font-mono text-sm font-bold tabular-nums ${left < 86400000 ? "text-[#B45309]" : "text-[#0E2A1F]"}`}>
                через {fmtLeft(left)}
              </span>
              <button
                onClick={() => setSubscribed((s) => { const n = new Set(s); n.has(w.id) ? n.delete(w.id) : n.add(w.id); return n; })}
                className={`grid h-8 w-8 shrink-0 place-items-center rounded-md border transition-colors ${
                  subscribed.has(w.id) ? "border-[#C9F24D] bg-[#C9F24D] text-[#0E2A1F]" : "border-[#161A17]/10 text-[#6B7268] hover:bg-[#F2F1EA]"
                }`}
                title="Напомнить за час до вайпа"
              >
                {subscribed.has(w.id) ? <Check className="h-4 w-4" /> : <Bell className="h-4 w-4" />}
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
          <p className="label mb-3 mt-8">Недавно прошли</p>
          <div className="overflow-hidden rounded-lg border border-[#161A17]/10 bg-white opacity-60">
            {past.map((w) => (
              <div key={w.id} className="flex flex-wrap items-center gap-4 border-b border-[#161A17]/8 px-5 py-3 last:border-0">
                <p className="label w-24 shrink-0">{new Date(w.when).toLocaleDateString("ru-RU")}</p>
                <span className="shrink-0 rounded bg-[#161A17]/5 px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-[#6B7268]">{w.game}</span>
                <p className="min-w-0 flex-1 truncate text-sm font-semibold">{w.server}</p>
                <span className="label">вайп прошёл</span>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
