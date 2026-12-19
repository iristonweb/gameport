"use client";
import { useState } from "react";
import { Check, Copy } from "lucide-react";
type Promo = { id: string; code: string; discount: number; type: string; expiresAt: string | null; usesLeft: number | null };
export default function PromoCard({ promo }: { promo: Promo }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try { await navigator.clipboard.writeText(promo.code); } catch {
      const el = document.createElement("textarea");
      el.value = promo.code;
      document.body.appendChild(el);
      el.select();
      document.execCommand("copy");
      el.remove();
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };
  const isPercent = promo.type === "percentage";
  return (
    <div className="card-shadow group relative overflow-hidden rounded-lg border border-[white]/10 bg-white p-5">
      <div className="absolute -right-4 -top-4 h-16 w-16 rounded-full bg-[#F59E0B]/40 transition-transform group-hover:scale-125" />
      <p className="label">промокод</p>
      <p className="font-display mt-2 text-3xl font-bold text-[#0D1110]">
        {isPercent ? `-${promo.discount}%` : `-${(promo.discount / 100).toLocaleString("ru-RU")} ₽`}
      </p>
      <button
        onClick={copy}
        className="mt-4 flex w-full items-center justify-between rounded-md border border-dashed border-[white]/25 bg-[white]/60 px-3 py-2.5 transition-colors hover:border-[#0D1110]"
      >
        <span className="font-mono text-sm font-bold tracking-wider">{promo.code}</span>
        {copied ? <Check className="h-4 w-4 text-[#0D1110]" /> : <Copy className="h-4 w-4 text-[#6B7268]" />}
      </button>
      <div className="mt-3 flex items-center justify-between">
        <p className="label">{promo.expiresAt ? `до ${new Date(promo.expiresAt).toLocaleDateString("ru-RU")}` : "без срока"}</p>
        {promo.usesLeft != null && <p className="label">осталось {promo.usesLeft}</p>}
      </div>
      {copied && <p className="mt-2 text-xs font-semibold text-[#0D1110]">Скопировано — вставь при оплате</p>}
    </div>
  );
}
