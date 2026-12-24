"use client";
import { useEffect, useState } from "react";
import { Check, Crown } from "lucide-react";
const RUB = "\u20BD";
type Tier = "premium" | "pro" | "max";
type Period = "month" | "year";
const TIERS: Record<Tier, { title: string; monthly: number; yearly: number; features: string[]; accent?: boolean }> = {
  premium: {
    title: "Premium",
    monthly: 350,
    yearly: 3150,
    features: ["5 голосов в сутки", "3 бустера для проектов", "3 автоголоса за сервер", "Значок Premium", "Без ожидания кнопки голосования"],
  },
  pro: {
    title: "Premium PRO",
    monthly: 650,
    yearly: 5850,
    accent: true,
    features: ["10 голосов в сутки", "5 бустеров для проектов", "5 автоголосов за сервер", "Свой дизайн профиля", "Эксклюзивные розыгрыши", "Приоритет в мониторинге"],
  },
  max: {
    title: "Premium MAX",
    monthly: 1200,
    yearly: 10800,
    features: ["20 голосов в сутки", "10 бустеров для проектов", "10 автоголосов за сервер", "Максимальный приоритет в рейтинге", "Расширенная аналитика сервера", "Приоритетная поддержка"],
  },
};
type PremiumMe = { tier: Tier | null; expiresAt: string | null };
function readTier(d: any): PremiumMe {
  if (!d) return { tier: null, expiresAt: null };
  const raw = String(d.tier ?? d.premiumTier ?? "");
  const tier = (["premium", "pro", "max"] as const).includes(raw as Tier) ? (raw as Tier) : null;
  const exp = d.expiresAt ?? d.premiumExpiresAt ?? null;
  const alive = !exp || new Date(exp).getTime() > Date.now();
  const active = d.active === true || (d.active == null && tier !== null && alive);
  if (!tier || !active) return { tier: null, expiresAt: null };
  return { tier, expiresAt: exp ? String(exp) : null };
}
export default function SubscriptionsPage() {
  const [period, setPeriod] = useState<Period>("month");
  const [busy, setBusy] = useState<Tier | null>(null);
  const [me, setMe] = useState<PremiumMe>({ tier: null, expiresAt: null });
  useEffect(() => {
    let cancelled = false;
    fetch("/api/v1/premium/me", { credentials: "include" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => { if (!cancelled) setMe(readTier(d)); })
      .catch(() => {});
    return () => { cancelled = true; };
  }, []);
  const buy = async (tier: Tier) => {
    setBusy(tier);
    try {
      const r = await fetch("/api/v1.1/pro/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tier, period }),
      });
      const d = await r.json();
      if (d.paymentUrl) window.location.href = d.paymentUrl;
    } finally {
      setBusy(null);
    }
  };
  const expiry = me.expiresAt
    ? new Date(me.expiresAt).toLocaleDateString("ru-RU", { day: "2-digit", month: "long", year: "numeric" })
    : null;
  return (
    <div className="mx-auto max-w-[1200px] px-6 py-12">
      <p className="label mb-2">Премиум</p>
      <h1 className="font-display text-5xl font-black text-white">GAMEPORT <span className="text-[#FF6A00]">Premium</span></h1>
      <p className="mt-3 max-w-2xl text-sm text-[#9AA3AF]">Уровни отличаются не только ценой: больше голосов в сутки, бустеры для продвижения сервера, автоголосование, приоритет в мониторинге и эксклюзивные инструменты владельца.</p>
      {me.tier && (
        <div className="mt-6 flex items-center gap-3 rounded-lg border border-[#10B981]/40 bg-[#10B981]/10 px-4 py-3">
          <Crown className="h-5 w-5 shrink-0 text-[#10B981]" />
          <p className="text-sm text-[#E6EDF3]">
            Активен тариф <b className="text-[#10B981]">{TIERS[me.tier].title}</b>
            {expiry ? <> до <b>{expiry}</b></> : null}. Покупка того же тарифа продлит подписку.
          </p>
        </div>
      )}
      <div className="mt-8 inline-flex rounded-md border border-white/10 bg-[#121214] p-1">
        <button onClick={() => setPeriod("month")} className={"rounded px-4 py-2 text-sm font-bold " + (period === "month" ? "bg-[#FF6A00] text-black" : "text-[#9AA3AF] hover:text-white")}>Месяц</button>
        <button onClick={() => setPeriod("year")} className={"rounded px-4 py-2 text-sm font-bold " + (period === "year" ? "bg-[#FF6A00] text-black" : "text-[#9AA3AF] hover:text-white")}>Год -25%</button>
      </div>
      <div className="mt-8 grid gap-6 lg:grid-cols-3">
        {(Object.keys(TIERS) as Tier[]).map((tier) => {
          const t = TIERS[tier];
          const price = period === "year" ? t.yearly : t.monthly;
          const isCurrent = me.tier === tier;
          return (
            <div key={tier} className={"lift relative rounded-lg border p-6 " + (isCurrent ? "border-[#10B981]/60 bg-[#10B981]/5 ring-1 ring-[#10B981]/30" : t.accent ? "border-[#FF6A00]/50 bg-[#FF6A00]/10" : "border-white/10 bg-[#121214]")}>
              {isCurrent ? (
                <span className="label absolute right-4 top-4 flex items-center gap-1 text-[#10B981]"><Crown className="h-3 w-3" />ваш тариф</span>
              ) : t.accent ? (
                <span className="label absolute right-4 top-4 text-[#FF6A00]">выбор владельцев</span>
              ) : null}
              <p className="font-display text-2xl font-black text-white">{t.title}</p>
              <p className="font-display mt-4 text-4xl font-black text-white">{price} {RUB}<span className="text-base font-medium text-[#9AA3AF]"> / {period === "year" ? "год" : "мес"}</span></p>
              <ul className="mt-6 space-y-2 text-sm text-[#9AA3AF]">
                {t.features.map((f) => <li key={f} className="flex gap-2"><Check className="h-4 w-4 shrink-0 text-[#FF8A3D]" />{f}</li>)}
              </ul>
              <button onClick={() => buy(tier)} disabled={busy !== null} className={"mt-8 w-full rounded-md px-4 py-3 text-sm font-bold text-black disabled:opacity-40 " + (isCurrent ? "bg-[#10B981] hover:bg-[#34D399]" : t.accent ? "shine bg-[#FF6A00] hover:bg-[#FF8A3D]" : "bg-white/10 text-white hover:bg-white/15")}>
                {busy === tier ? "Переход к оплате..." : isCurrent ? "Продлить " + t.title : "Подключить " + t.title}
              </button>
            </div>
          );
        })}
      </div>
      <div className="mt-10 rounded-lg border border-white/10 bg-[#121214] p-6">
        <p className="label mb-3">Чем мы отличаемся от простых рейтингов</p>
        <div className="grid gap-4 md:grid-cols-2 text-sm text-[#9AA3AF]">
          <p>Живой A2S-мониторинг каждые 5 минут, история онлайна и пинга, а не только ручная карточка сервера.</p>
          <p>REST API v1.1, SVG-бейджи и Steam Overlay для встраивания статуса на сайт/бот владельца.</p>
          <p>Подтверждение владения через challenge-токен в hostname, без передачи RCON-паролей третьим лицам.</p>
          <p>Автодонат с RCON-выдачей, Robokassa-чеками для самозанятых и кабинетом владельца.</p>
        </div>
      </div>
    </div>
  );
}