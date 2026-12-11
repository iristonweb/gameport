"use client";
import { useState } from "react";
export default function SubscriptionsPage() {
  const [checking, setChecking] = useState(false);
  const subscribe = async () => {
    setChecking(true);
    const res = await fetch("/api/v1.1/pro/subscribe", { method: "POST" });
    const d = await res.json();
    if (d.paymentUrl) window.location.href = d.paymentUrl;
    setChecking(false);
  };
  return (
    <div className="mx-auto max-w-[800px] px-6 py-12">
      <p className="label mb-2">Премиум</p>
      <h1 className="font-display text-5xl font-bold">GAMEPORT PRO</h1>
      <p className="mt-3 text-sm text-[#6B7268]">Без рекламы, приоритет в мониторинге, значок владельца и скидки в автодонате.</p>
      <div className="mt-8 grid gap-6 md:grid-cols-2">
        <div className="rounded-lg border border-[#161A17]/10 bg-white p-6">
          <p className="label mb-2">Месяц</p>
          <p className="font-display text-4xl font-bold">299 ₽</p>
          <ul className="mt-4 space-y-2 text-sm text-[#6B7268]">
            <li>✓ Без рекламы</li>
            <li>✓ Приоритет в мониторинге</li>
            <li>✓ Значок PRO</li>
            <li>✓ 5% скидка в автодонате</li>
          </ul>
          <button onClick={subscribe} disabled={checking} className="mt-6 w-full rounded-md bg-[#0E2A1F] px-4 py-3 text-sm font-bold text-[#F2F1EA] disabled:opacity-40">
            {checking ? "..." : "Оформить"}
          </button>
        </div>
        <div className="rounded-lg border border-[#C9F24D] bg-[#C9F24D]/10 p-6">
          <p className="label mb-2 text-[#C9F24D]">Год (экономия 33%)</p>
          <p className="font-display text-4xl font-bold">2 390 ₽</p>
          <ul className="mt-4 space-y-2 text-sm text-[#6B7268]">
            <li>✓ Всё из месячного плана</li>
            <li>✓ 10% скидка в автодонате</li>
            <li>✓ Приоритетная поддержка</li>
            <li>✓ Ранний доступ к фичам</li>
          </ul>
          <button onClick={subscribe} disabled={checking} className="mt-6 w-full rounded-md bg-[#C9F24D] px-4 py-3 text-sm font-bold text-[#0E2A1F] disabled:opacity-40">
            {checking ? "..." : "Оформить"}
          </button>
        </div>
      </div>
    </div>
  );
}