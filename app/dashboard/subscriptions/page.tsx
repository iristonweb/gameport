"use client";
import { useState } from "react";
import { Check } from "lucide-react";
const RUB = "\u20BD";
export default function SubscriptionsPage() {
  const [busy, setBusy] = useState<string | null>(null);
  const buy = async (plan: "month" | "year") => {
    setBusy(plan);
    const r = await fetch("/api/v1.1/pro/subscribe", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ plan }) });
    const d = await r.json();
    if (d.paymentUrl) window.location.href = d.paymentUrl;
    setBusy(null);
  };
  return (
    <div className="mx-auto max-w-[900px] px-6 py-12">
      <p className="label mb-2">Премиум</p>
      <h1 className="font-display text-5xl font-black text-white">GAMEPORT <span className="text-[#FF6A00]">PRO</span></h1>
      <p className="mt-3 text-sm text-[#9AA3AF]">Без рекламы, приоритет в мониторинге, значок владельца и скидки в автодонате.</p>
      <div className="mt-8 grid gap-6 md:grid-cols-2">
        <div className="lift rounded-lg border border-white/10 bg-[#121214] p-6">
          <p className="label mb-2">Месяц</p>
          <p className="font-display text-4xl font-black text-white">299 {RUB}</p>
          <ul className="mt-4 space-y-2 text-sm text-[#9AA3AF]">
            <li className="flex gap-2"><Check className="h-4 w-4 text-[#34D399]" />Без рекламы</li>
            <li className="flex gap-2"><Check className="h-4 w-4 text-[#34D399]" />Приоритет в мониторинге</li>
            <li className="flex gap-2"><Check className="h-4 w-4 text-[#34D399]" />Значок PRO</li>
          </ul>
          <button onClick={() => buy("month")} disabled={busy !== null} className="mt-6 w-full rounded-md bg-[#FF6A00] px-4 py-3 text-sm font-bold text-black disabled:opacity-40">{busy === "month" ? "..." : "Оформить"}</button>
        </div>
        <div className="lift rounded-lg border border-[#FF6A00]/40 bg-[#FF6A00]/10 p-6">
          <p className="label mb-2 text-[#FF6A00]">Год · выгодно</p>
          <p className="font-display text-4xl font-black text-white">2 390 {RUB}</p>
          <ul className="mt-4 space-y-2 text-sm text-[#9AA3AF]">
            <li className="flex gap-2"><Check className="h-4 w-4 text-[#34D399]" />Всё из месяца</li>
            <li className="flex gap-2"><Check className="h-4 w-4 text-[#34D399]" />Скидка 10% в автодонате</li>
            <li className="flex gap-2"><Check className="h-4 w-4 text-[#34D399]" />Приоритетная поддержка</li>
          </ul>
          <button onClick={() => buy("year")} disabled={busy !== null} className="shine mt-6 w-full rounded-md bg-[#FF6A00] px-4 py-3 text-sm font-bold text-black disabled:opacity-40">{busy === "year" ? "..." : "Оформить"}</button>
        </div>
      </div>
    </div>
  );
}