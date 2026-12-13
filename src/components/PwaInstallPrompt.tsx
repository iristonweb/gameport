"use client";
import { useEffect, useState } from "react";
import { Download, X } from "lucide-react";

type BIPEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };

export default function PwaInstallPrompt() {
  const [deferred, setDeferred] = useState<BIPEvent | null>(null);
  const [dismissed, setDismissed] = useState(false);
  const [installed, setInstalled] = useState(false);

  useEffect(() => {
    const onBIP = (e: Event) => { e.preventDefault(); setDeferred(e as BIPEvent); };
    const onInstalled = () => { setInstalled(true); setDeferred(null); };
    window.addEventListener("beforeinstallprompt", onBIP);
    window.addEventListener("appinstalled", onInstalled);
    if (window.matchMedia("(display-mode: standalone)").matches) setInstalled(true);
    return () => { window.removeEventListener("beforeinstallprompt", onBIP); window.removeEventListener("appinstalled", onInstalled); };
  }, []);

  const install = async () => {
    if (!deferred) return;
    await deferred.prompt();
    const r = await deferred.userChoice;
    if (r.outcome === "accepted") setInstalled(true);
    setDeferred(null);
  };

  if (installed || dismissed || !deferred) return null;

  return (
    <div className="fixed bottom-5 right-5 z-50 flex max-w-xs items-center gap-3 rounded-lg border border-[#FF6A00]/40 bg-[#121214]/95 p-3 shadow-[0_8px_30px_rgba(0,0,0,0.5)] backdrop-blur">
      <Download className="h-5 w-5 shrink-0 text-[#FF6A00]" />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-bold text-white">Установить GAMEPORT</p>
        <p className="label mt-0.5">Быстрый доступ и оффлайн-режим</p>
      </div>
      <button onClick={install} className="shrink-0 rounded-md bg-[#FF6A00] px-3 py-1.5 text-xs font-bold text-black hover:bg-[#FF8A3D]">Установить</button>
      <button onClick={() => setDismissed(true)} aria-label="Закрыть" className="shrink-0 text-[#9AA3AF] hover:text-white"><X className="h-4 w-4" /></button>
    </div>
  );
}