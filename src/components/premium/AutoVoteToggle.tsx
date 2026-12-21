"use client";
import { useState } from "react";
import { Play } from "lucide-react";
export default function AutoVoteToggle({ initial, slots }: { initial: boolean; slots: number }) {
  const [on, setOn] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [runBusy, setRunBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const toggle = async () => {
    setBusy(true);
    setMsg(null);
    const next = !on;
    const r = await fetch("/api/v1/premium/autovote", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ enabled: next }),
    });
    if (r.ok) setOn(next);
    else setMsg("Не удалось сохранить настройку");
    setBusy(false);
  };
  const runNow = async () => {
    setRunBusy(true);
    setMsg(null);
    const r = await fetch("/api/v1/premium/autovote/run", { method: "POST" });
    const d = await r.json();
    if (r.ok) setMsg("Автоголоса отправлено: " + (d.voted ?? 0) + ", пропущено: " + (d.skipped ?? 0));
    else setMsg(d.error ?? "Ошибка автоголосования");
    setRunBusy(false);
  };
  return (
    <div className="rounded-lg border border-white/10 bg-[#121214] p-5">
      <div className="flex items-center justify-between gap-4">
        <div>
          <p className="font-display text-lg font-bold text-white">Автоголосование</p>
          <p className="mt-1 text-sm text-[#9AA3AF]">
            {on ? "Включено: до " + slots + " серверов с активным бустом получают голос раз в сутки" : "Выключено"}
          </p>
        </div>
        <button
          onClick={toggle}
          disabled={busy}
          className={"relative h-7 w-12 rounded-full transition-colors " + (on ? "bg-[#FF6A00]" : "bg-white/15") + (busy ? " opacity-50" : "")}
        >
          <span className={"absolute top-1 h-5 w-5 rounded-full bg-[#121214] transition-all " + (on ? "left-6" : "left-1")} />
        </button>
      </div>
      <div className="mt-4 flex items-center justify-between gap-3 border-t border-white/10 pt-4">
        <p className="text-sm text-[#9AA3AF]">Можно запустить вручную после включения и активации бустов.</p>
        <button
          onClick={runNow}
          disabled={!on || slots === 0 || runBusy}
          className="inline-flex items-center gap-2 rounded-md bg-white/10 px-4 py-2 text-sm font-bold text-white hover:bg-white/15 disabled:opacity-40"
        >
          <Play className="h-4 w-4" />{runBusy ? "Голосую..." : "Запустить сейчас"}
        </button>
      </div>
      {msg && <p className="label mt-3 text-[#FF6A00]">{msg}</p>}
    </div>
  );
}