"use client";
import { useState } from "react";
export default function AutoVoteToggle({ initial, slots }: { initial: boolean; slots: number }) {
  const [on, setOn] = useState(initial);
  const [busy, setBusy] = useState(false);
  const toggle = async () => {
    setBusy(true);
    const next = !on;
    const r = await fetch("/api/v1/premium/autovote", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ enabled: next }) });
    if (r.ok) setOn(next);
    setBusy(false);
  };
  return (
    <div className="flex items-center justify-between rounded-lg border border-white/10 bg-[#121214] p-5">
      <div>
        <p className="font-display text-lg font-bold text-white">Автоголосование</p>
        <p className="mt-1 text-sm text-[#9AA3AF]">{on ? "Включено: до " + slots + " серверов с бустом голосуются автоматически раз в сутки" : "Выключено"}</p>
      </div>
      <button onClick={toggle} disabled={busy || slots === 0} className={"relative h-7 w-12 rounded-full transition-colors " + (on ? "bg-[#FF6A00]" : "bg-white/15") + (busy ? " opacity-50" : "") + (slots === 0 ? " cursor-not-allowed" : "")}>
        <span className={"absolute top-1 h-5 w-5 rounded-full bg-white transition-all " + (on ? "left-6" : "left-1")} />
      </button>
    </div>
  );
}