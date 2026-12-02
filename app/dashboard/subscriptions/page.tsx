import { Check, Crown, Zap } from "lucide-react";
import { SectionCard } from "@/components/dashboard/StatCard";
import { getSessionUser } from "@/lib/auth/session";
import { getProfile } from "@/lib/dashboard/data";
export const metadata = { title: "Подписки - GAMEPORT" };
const PLANS = [
  {
    name: "SURVIVOR", price: "0 ₽", period: "всегда", icon: Zap,
    features: ["Участие в розыгрышах", "Голоса за серверы", "Базовые тикеты"],
    cta: "Текущий план", active: true,
  },
  {
    name: "PRO", price: "299 ₽", period: "в месяц", icon: Crown,
    features: ["Без рекламы навсегда", "Приоритет в мониторинге", "Значок PRO в профиле", "Скидка 10% в автодонате", "Ранний доступ к розыгрышам"],
    cta: "Оформить PRO", active: false,
  },
];
export default async function SubscriptionsPage() {
  const user = (await getSessionUser())!;
  const profile = await getProfile(user.id);
  return (
    <div className="space-y-6">
      <SectionCard title="Тариф" sub={profile?.isPro ? `PRO активен до ${profile.proExpiresAt ? new Date(profile.proExpiresAt).toLocaleDateString("ru-RU") : "—"}` : "Сейчас у тебя тариф SURVIVOR"}>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {PLANS.map((p) => (
            <div key={p.name} className={`rounded-xl border p-6 ${p.active ? "border-[#161A17]/15 bg-white" : "border-[#0E2A1F] bg-[#0E2A1F] text-[#F2F1EA]"}`}>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <p.icon className={`h-5 w-5 ${p.active ? "text-[#6B7268]" : "text-[#C9F24D]"}`} />
                  <h3 className="font-display text-2xl font-bold">{p.name}</h3>
                </div>
                <div className="text-right">
                  <p className={`font-display text-3xl font-bold ${p.active ? "" : "text-[#C9F24D]"}`}>{p.price}</p>
                  <p className="label">{p.period}</p>
                </div>
              </div>
              <ul className="mt-5 space-y-2">
                {p.features.map((f) => (
                  <li key={f} className="flex items-start gap-2 text-sm">
                    <Check className={`mt-0.5 h-4 w-4 shrink-0 ${p.active ? "text-[#0E2A1F]" : "text-[#C9F24D]"}`} /> {f}
                  </li>
                ))}
              </ul>
              <button className={`mt-6 w-full rounded-md px-4 py-3 text-sm font-bold ${p.active ? "cursor-default bg-[#F2F1EA] text-[#6B7268]" : "bg-[#C9F24D] text-[#0E2A1F] hover:bg-[#F2F1EA]"}`}>
                {p.cta}
              </button>
            </div>
          ))}
        </div>
        <p className="label mt-4">Оплата картой или Steam-скинами · отмена в любой момент · оплата подключается в блоке биллинга</p>
      </SectionCard>
    </div>
  );
}
