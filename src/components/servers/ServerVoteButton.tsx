"use client";
import { useState } from "react";
import Link from "next/link";
import { Loader2, Trophy } from "lucide-react";
export default function ServerVoteButton({ serverId }: { serverId: string }) {
  const [state, setState] = useState<"idle" | "busy" | "voted" | "dup" | "limit" | "error">("idle");
  const [credits, setCredits] = useState<number | null>(null);
  async function vote() {
    if (state === "busy" || state === "voted") return;
    setState("busy");
    try {
      const res = await fetch("/api/v1/server/vote", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ serverId }),
      });
      const data = (await res.json().catch(() => ({}))) as { creditsEarned?: number };
      if (res.ok) { setCredits(typeof data.creditsEarned === "number" ? data.creditsEarned : null); setState("voted"); }
      else if (res.status === 409) setState("dup");
      else if (res.status === 429) setState("limit");
      else setState("error");
    } catch { setState("error"); }
  }
  const label =
    state === "voted" ? (credits != null ? `+${credits} кредитов` : "Голос принят") :
    state === "dup" ? "Уже голосовал сегодня" :
    state === "limit" ? "Лимит голосов сегодня" :
    state === "error" ? "Ошибка, попробуй ещё" :
    "Голосовать и получить кредиты";
  return (
    <div className="grid gap-2">
      <button
        type="button"
        onClick={() => void vote()}
        disabled={state === "busy" || state === "voted"}
        className={
          "inline-flex min-h-[48px] items-center justify-center gap-2 rounded-md px-5 py-3 text-base font-black transition disabled:opacity-60 " +
          (state === "voted" ? "bg-[#10B981]/20 text-[#34D399] ring-1 ring-[#10B981]/40" : "bg-[#10B981] text-black hover:bg-[#34D399]")
        }
      >
        {state === "busy" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trophy className="h-4 w-4" />}
        {label}
      </button>
      {state === "voted" && (
        <p className="text-xs text-[#9AA3AF]">
          Кредиты зачислены в <Link href="/dashboard/wallet" className="font-bold text-[#FF6A00] hover:underline">кошелёк</Link>. Трать их в магазине сервера.
        </p>
      )}
    </div>
  );
}