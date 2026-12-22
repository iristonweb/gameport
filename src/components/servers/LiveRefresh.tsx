"use client";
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
      <span className="gp-num font-mono text-[11px] text-[#9A9186]">{label}</span>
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
