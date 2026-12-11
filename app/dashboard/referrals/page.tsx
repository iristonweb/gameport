"use client";
import { useState, useEffect } from "react";
import { Copy, Users } from "lucide-react";
export default function ReferralsPage() {
  const [code, setCode] = useState("");
  const [count, setCount] = useState(0);
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    fetch("/api/v1.1/referrals/me").then((r) => r.json()).then((d) => {
      setCode(d.code ?? "");
      setCount(d.count ?? 0);
    });
  }, []);
  const copy = async () => {
    await navigator.clipboard.writeText(`${window.location.origin}/?ref=${code}`);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };
  return (
    <div className="mx-auto max-w-[900px] px-6 py-12">
      <p className="label mb-2">Приглашай друзей</p>
      <h1 className="font-display text-5xl font-black text-white">Реферальная программа</h1>
      <p className="mt-3 text-[#9AA3AF]">Получай 10% от покупок приглашённых игроков</p>
      <div className="mt-8 rounded-lg border border-[#FF6A00]/30 bg-[#121214] p-6">
        <p className="label mb-3">Твоя ссылка</p>
        <div className="flex gap-2">
          <input readOnly value={`${typeof window !== "undefined" ? window.location.origin : ""}/?ref=${code}`} className="flex-1 rounded-md border border-white/10 bg-[#17171A] px-3 py-2 font-mono text-sm text-white" />
          <button onClick={copy} className="rounded-md bg-[#FF6A00] px-4 py-2 text-sm font-bold text-black">{copied ? "Скопировано" : <Copy className="h-4 w-4" />}</button>
        </div>
        <div className="mt-6 flex items-center gap-2"><Users className="h-5 w-5 text-[#FF6A00]" /><p className="text-white">Приглашено: <span className="font-bold text-[#FF6A00]">{count}</span></p></div>
      </div>
    </div>
  );
}