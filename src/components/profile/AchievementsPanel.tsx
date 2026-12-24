"use client";
import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Award, Flame, Loader2, Lock } from "lucide-react";
type Ach = { code: string; name: string; category: string; rarity: string; description: string | null; unlocked: boolean; progress: number; target: number; rewardXp: number };
type Streak = { current: number; longest: number; xp: number; coins: number; freezes: number; challenges: { type: string; current: number; target: number; completed: boolean }[] };
const RARITY: Record<string, string> = { common: "text-[#9AA3AF]", rare: "text-[#60A5FA]", epic: "text-[#A78BFA]", legendary: "text-[#FFB020]" };
const CH_LABEL: Record<string, string> = { votes: "\u0413\u043e\u043b\u043e\u0441\u0430", reviews: "\u041e\u0442\u0437\u044b\u0432\u044b", servers: "\u0421\u0435\u0440\u0432\u0435\u0440" };
export default function AchievementsPanel() {
  const [ach, setAch] = useState<Ach[]>([]);
  const [st, setSt] = useState<Streak | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const buyFreeze = async () => {
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch("/api/v1.1/me/streaks/freeze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ quantity: 1 }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (res.status === 401) { setMsg("Нужен вход."); return; }
      if (res.status === 402) { setMsg("Недостаточно кредитов. Пополни кошелёк."); return; }
      if (!res.ok) {
        setMsg(data.error === "RATE_LIMITED" ? "Слишком часто. Попробуй позже." : "Не удалось купить freeze.");
        return;
      }
      const sr = await fetch("/api/v1.1/me/streaks", { credentials: "include" });
      if (sr.ok) setSt(await sr.json());
      setMsg("Морозка куплена. Серия защищена на один пропуск.");
    } catch {
      setMsg("Сетевая ошибка.");
    } finally {
      setBusy(false);
    }
  };
  useEffect(() => {
    fetch("/api/v1.1/me/achievements", { credentials: "include" }).then((r) => r.ok ? r.json() : null).then((d) => d && setAch(d.items ?? [])).catch(() => {});
    fetch("/api/v1.1/me/streaks", { credentials: "include" }).then((r) => r.ok ? r.json() : null).then(setSt).catch(() => {});
  }, []);
  const unlocked = ach.filter((a) => a.unlocked).length;
  return (
    <div className="rounded-xl border border-white/10 bg-[#121214] p-5 md:p-6">
      <div className="mb-4 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Award className="h-5 w-5 text-[#FF6A00]" />
          <h2 className="font-display text-xl font-black text-white">Достижения</h2>
        </div>
        {st && (
          <div className="flex items-center gap-4 text-sm">
            <span className="flex items-center gap-1.5 font-mono font-bold text-[#FF8A3D]"><Flame className="h-4 w-4" />{st.current} дн</span>
            <span className="font-mono text-[#9AA3AF]">{st.xp} XP</span>
            <span className="font-mono text-[#60A5FA]">{st.freezes} freeze</span>
            <span className="font-mono text-[#FFB020]">{st.coins} монет</span>
            <button type="button" onClick={() => void buyFreeze()} disabled={busy || !st} className="inline-flex min-h-[32px] items-center gap-1.5 rounded-md border border-[#60A5FA]/40 bg-[#60A5FA]/10 px-3 text-xs font-bold text-[#93C5FD] transition hover:bg-[#60A5FA]/20 disabled:opacity-50">
              {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
              Купить freeze · 50
            </button>
          </div>
        )}
        {msg && <p className="mt-2 text-xs font-bold text-[#FF8A3D]" role="status">{msg}</p>}
      </div>
      {st && st.challenges.length > 0 && (
        <div className="mb-5 grid gap-2 sm:grid-cols-3">
          {st.challenges.map((c) => (
            <div key={c.type} className={"rounded-lg border p-3 " + (c.completed ? "border-[#10B981]/40 bg-[#10B981]/10" : "border-white/10 bg-[#17171A]")}>
              <p className="label mb-1 flex items-center justify-between"><span>{CH_LABEL[c.type] ?? c.type}</span>{c.completed ? <span className="text-[#10B981]">готово</span> : <span className="font-mono text-[#9AA3AF]">{c.current}/{c.target}</span>}</p>
              <div className="h-1.5 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-gradient-to-r from-[#FF6A00] to-[#FF8A3D] transition-all" style={{ width: `${Math.min(100, (c.current / c.target) * 100)}%` }} /></div>
            </div>
          ))}
        </div>
      )}
      <p className="label mb-3 text-[#9AA3AF]">Открыто {unlocked} / {ach.length}</p>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {ach.map((a, i) => (
          <motion.div key={a.code} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(i, 8) * 0.03 }}
            className={"relative overflow-hidden rounded-lg border p-4 " + (a.unlocked ? "border-[#FF6A00]/40 bg-[#FF6A00]/5" : "border-white/10 bg-[#17171A] opacity-70")}>
            <div className="mb-2 flex items-center justify-between">
              <span className={"text-xs font-black uppercase " + (RARITY[a.rarity] ?? "text-[#9AA3AF]")}>{a.rarity}</span>
              {a.unlocked ? <Award className="h-4 w-4 text-[#FF6A00]" /> : <Lock className="h-4 w-4 text-[#9A9186]" />}
            </div>
            <p className="font-display text-sm font-bold text-white">{a.name}</p>
            {a.description && <p className="label mt-1 line-clamp-2">{a.description}</p>}
            <div className="mt-3">
              <div className="mb-1 flex justify-between font-mono text-[11px]"><span className="text-[#9A9186]">{a.progress}/{a.target}</span><span className="text-[#FFB020]">+{a.rewardXp} XP</span></div>
              <div className="h-1.5 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-gradient-to-r from-[#FF6A00] to-[#FF8A3D] transition-all" style={{ width: `${Math.min(100, (a.progress / a.target) * 100)}%` }} /></div>
            </div>
          </motion.div>
        ))}
      </div>
      {ach.length === 0 && <p className="label py-8 text-center text-[#9A9186]">Достижения появятся после первого голоса или отзыва.</p>}
    </div>
  );
}