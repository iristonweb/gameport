"use client";
import { useState } from "react";
import { Tag, Check } from "lucide-react";
export default function PromoPage() {
  const [code, setCode] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [result, setResult] = useState<{ discount: number; type: string } | null>(null);
  const check = async () => {
    setMsg(null); setResult(null);
    const r = await fetch("/api/v1.1/promo/apply", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code }) });
    const d = await r.json();
    if (r.ok) { setResult({ discount: d.discount, type: d.type }); setMsg("Промокод принят! Применяется при следующей оплате."); }
    else setMsg(d.error === "NOT_FOUND" ? "Промокод не найден" : d.error === "EXPIRED" ? "Промокод истёк" : d.error === "EXHAUSTED" ? "Исчерпан лимит" : "Ошибка");
  };
  return (
    <div className="mx-auto max-w-[700px] px-6 py-12">
      <p className="label mb-2">Скидки и акции</p>
      <h1 className="font-display text-5xl font-black text-white">Промокоды</h1>
      <p className="mt-3 text-[#9AA3AF]">Введи код, полученный от команды GAMEPORT, партнёра или на стриме. Скидка применится автоматически при оплате Premium или бустеров.</p>
      <div className="mt-8 rounded-lg border border-white/10 bg-[#121214] p-6">
        <div className="flex gap-2"><input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="WINTER2026" className="flex-1 rounded-md border border-white/10 bg-[#17171A] px-3 py-2 font-mono text-sm text-white uppercase outline-none focus:border-[#FF6A00]" />
          <button onClick={check} disabled={!code} className="inline-flex items-center gap-2 rounded-md bg-[#FF6A00] px-4 py-2 text-sm font-bold text-black disabled:opacity-40"><Tag className="h-4 w-4" />Применить</button></div>
        {msg && <p className={"label mt-3 " + (result ? "text-[#34D399]" : "text-[#FF6A00]")}>{msg}</p>}
        {result && <p className="mt-2 text-sm text-white">Скидка: <span className="font-bold text-[#34D399]">{result.discount}{result.type === "percentage" ? "%" : " ₽"}</span></p>}
      </div>
    </div>
  );
}