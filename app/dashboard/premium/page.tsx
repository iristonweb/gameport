import { redirect } from "next/navigation";
import { and, desc, eq, isNull } from "drizzle-orm";
import { getSessionUser } from "@/lib/auth/session";
import { getActivePremium, TIERS, type TierId } from "@/lib/premium";
import { db } from "../../../packages/db/src/client";
import { payments } from "../../../packages/db/src/schema";
import AutoVoteToggle from "@/components/premium/AutoVoteToggle";
const RUB = "\u20BD";
export default async function PremiumStatusPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  const prem = await getActivePremium(user.id);
  const tier = (prem?.premiumTier ?? "free") as TierId;
  const cfg = TIERS[tier] ?? TIERS.free;
  const slots = prem?.active ? cfg.autoVotesPerServer : 0;
  const hist = await db.select({ id: payments.id, amount: payments.amount, status: payments.status, createdAt: payments.createdAt, paidAt: payments.paidAt, rawPayload: payments.rawPayload })
    .from(payments).where(and(eq(payments.userId, user.id), isNull(payments.serverId))).orderBy(desc(payments.createdAt)).limit(20);
  const fmt = (d: Date | null | undefined) => d ? new Date(d).toLocaleDateString("ru-RU", { day: "numeric", month: "long", year: "numeric" }) : "-";
  const planName = (raw: unknown) => { const p = (raw as { plan?: string } | null)?.plan ?? ""; return p || "premium"; };
  return (
    <div className="mx-auto max-w-[900px] px-6 py-12">
      <p className="label mb-2">Кабинет</p>
      <h1 className="font-display text-5xl font-black text-white">Мой <span className="text-[#FF6A00]">Premium</span></h1>
      <div className="mt-8 grid gap-4 md:grid-cols-3">
        <div className="lift rounded-lg border border-white/10 bg-[#121214] p-5">
          <p className="label mb-1">Тариф</p>
          <p className="font-display text-2xl font-black text-white">{cfg.title}</p>
          <p className="mt-1 text-sm text-[#9AA3AF]">{prem?.active ? "активен" : "не активен"}</p>
        </div>
        <div className="lift rounded-lg border border-white/10 bg-[#121214] p-5">
          <p className="label mb-1">Действует до</p>
          <p className="font-display text-2xl font-black text-white">{fmt(prem?.premiumExpiresAt)}</p>
          <p className="mt-1 text-sm text-[#9AA3AF]">{(1 + (prem?.active ? prem.bonusVotes : 0))} голосов/сутки</p>
        </div>
        <div className="lift rounded-lg border border-white/10 bg-[#121214] p-5">
          <p className="label mb-1">Бустеры</p>
          <p className="font-display text-2xl font-black text-[#FF6A00]">{prem?.boosters ?? 0}</p>
          <p className="mt-1 text-sm text-[#9AA3AF]">доступно для продвижения</p>
        </div>
      </div>
      <div className="mt-6"><AutoVoteToggle initial={!!prem?.autoVote} slots={slots} /></div>
      <div className="mt-10">
        <p className="label mb-3">История подписок</p>
        {hist.length === 0 ? (
          <div className="rounded-lg border border-dashed border-white/15 p-10 text-center"><p className="text-sm text-[#9AA3AF]">Пока нет покупок Premium</p></div>
        ) : (
          <div className="space-y-2">
            {hist.map((h) => (
              <div key={h.id} className="flex items-center justify-between rounded-lg border border-white/10 bg-[#121214] p-4">
                <div><p className="font-semibold text-white">{planName(h.rawPayload)}</p><p className="label mt-1">{new Date(h.createdAt).toLocaleString("ru-RU")}</p></div>
                <div className="text-right"><p className="font-display text-lg font-black text-white">{(h.amount / 100).toFixed(0)} {RUB}</p><p className={"label mt-1 " + (h.status === "fulfilled" ? "text-[#34D399]" : h.status === "paid" ? "text-[#FFB020]" : "text-[#9AA3AF]")}>{h.status}</p></div>
              </div>
            ))}
          </div>
        )}
      </div>
      <div className="mt-10 rounded-lg border border-[#FF6A00]/30 bg-[#121214] p-6">
        <p className="label mb-2 text-[#FF6A00]">Как поднять сервер в топе</p>
        <p className="text-sm text-[#9AA3AF]">Бустеры и автоголосование за серверы с активным бустом включаются в следующем обновлении кабинета владельца. Сейчас бустеры копятся на тарифе и будут списываться на продвижение.</p>
      </div>
    </div>
  );
}