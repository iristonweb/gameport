"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Users, Check, Loader2 } from "lucide-react";
type GW = { id: string; title: string; prize: string; endDate: string; participants: number; status: string; joined: boolean };
function useCountdown(targetIso: string) {
  const [left, setLeft] = useState("--:--:--");
  useEffect(() => {
    const target = new Date(targetIso).getTime();
    const tick = () => {
      const diff = target - Date.now();
      if (diff <= 0) { setLeft("00:00:00"); return; }
      const d = Math.floor(diff / 86400000);
      const h = Math.floor((diff % 86400000) / 3600000);
      const m = Math.floor((diff % 3600000) / 60000);
      const s = Math.floor((diff % 60000) / 1000);
      const p = (n: number) => String(n).padStart(2, "0");
      setLeft(d > 0 ? `${d}д ${p(h)}:${p(m)}:${p(s)}` : `${p(h)}:${p(m)}:${p(s)}`);
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [targetIso]);
  return left;
}
export default function GiveawayCard({ g, loggedIn }: { g: GW; loggedIn: boolean }) {
  const left = useCountdown(g.endDate);
  const router = useRouter();
  const [state, setState] = useState<"idle" | "loading" | "joined">(g.joined ? "joined" : "idle");
  const active = g.status === "active" && left !== "00:00:00";
  const join = async () => {
    if (!active || state !== "idle") return;
    if (!loggedIn) { router.push(`/login?next=/giveaways`); return; }
    setState("loading");
    const res = await fetch(`/api/v1/giveaways/${g.id}/enter`, { method: "POST" });
    if (res.ok || res.status === 409) { setState("joined"); router.refresh(); }
    else setState("idle");
  };
  return (
    <article className="card-shadow flex flex-col rounded-lg border border-[#161A17]/10 bg-white p-5 transition-transform hover:-translate-y-0.5">
      <div className="flex items-center justify-between">
        <span className="label">{active ? "активный" : "завершён"}</span>
        <span className="flex items-center gap-1 text-xs text-[#6B7268]"><Users className="h-3.5 w-3.5" /> {g.participants.toLocaleString("ru-RU")}</span>
      </div>
      <h3 className="font-display mt-4 text-2xl font-bold leading-tight">{g.title}</h3>
      <p className="mt-2 text-sm leading-relaxed text-[#6B7268]">{g.prize}</p>
      <div className="mt-auto pt-5">
        <div className="mb-3 flex items-end justify-between">
          <p className="label">{active ? "до итогов" : "итоги подведены"}</p>
          <p className={`font-mono text-lg font-bold tabular-nums ${active ? "text-[#0E2A1F]" : "text-[#6B7268]"}`}>{left}</p>
        </div>
        <div className="h-1 w-full overflow-hidden rounded-full bg-[#F2F1EA]">
          <div className={`h-full rounded-full transition-all ${active ? "w-2/3 bg-[#C9F24D]" : "w-full bg-[#161A17]/20"}`} />
        </div>
        <button
          onClick={join}
          disabled={!active || state === "joined"}
          className={`mt-4 flex w-full items-center justify-center gap-2 rounded-md px-4 py-2.5 text-sm font-bold transition-colors ${
            state === "joined"
              ? "bg-[#C9F24D] text-[#0E2A1F]"
              : active
                ? "bg-[#0E2A1F] text-[#F2F1EA] hover:bg-[#143828]"
                : "cursor-default bg-[#161A17]/8 text-[#6B7268]"
          }`}
        >
          {state === "joined" ? (<><Check className="h-4 w-4" /> Ты в розыгрыше</>) :
           state === "loading" ? (<><Loader2 className="h-4 w-4 animate-spin" /> Отмечаем…</>) :
           !active ? "Розыгрыш завершён" : "Участвовать"}
        </button>
      </div>
    </article>
  );
}
