import { redirect } from "next/navigation";
import { getCheckedSessionUser } from "@/lib/auth/session-server";
import { getWalletSummary, getTransactions } from "@/lib/wallet";
import StatCard from "@/components/dashboard/StatCard";
export const metadata = { title: "Кошелёк - GAMEPORT" };
export const dynamic = "force-dynamic";
export default async function BillingPage() {
  const session = await getCheckedSessionUser();
  if (!session) redirect("/login?next=/dashboard/billing");
  let summary = null;
  let txns = [];
  try {
    summary = await getWalletSummary(session.id);
    txns = await getTransactions(session.id, 30);
  } catch {
    // wallet tables not yet migrated - degrade gracefully
  }
  return (
    <div className="space-y-6">
      <div>
        <p className="label mb-1 text-[#9AA3AF]">Финансы</p>
        <h1 className="font-display text-3xl font-black text-white">Кошелёк</h1>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard iconName="wallet" label="Баланс"
          value={summary ? `${summary.balance.toLocaleString("ru-RU")} ₢` : "-"}
          hint="кредиты для автодоната" />
        <StatCard iconName="zap" label="Заработано"
          value={summary ? `${summary.totalEarned.toLocaleString("ru-RU")} ₢` : "-"}
          hint="за всё время" />
        <StatCard iconName="gift" label="Потрачено"
          value={summary ? `${summary.totalSpent.toLocaleString("ru-RU")} ₢` : "-"}
          hint="покупки + услуги" />
        <StatCard iconName="server" label="Голосов / нед."
          value={summary ? String(summary.votesThisWeek) : "-"}
          hint={summary ? `×${summary.multiplier} множитель` : ""} />
      </div>
      {summary && summary.streak > 0 && (
        <div className="rounded-xl border border-[#F59E0B]/30 bg-[#F59E0B]/10 p-4">
          <p className="text-sm font-bold text-[#F59E0B]">
            🔥 Серия голосов: {summary.streak} дней подряд. Множитель ×{summary.multiplier}
          </p>
        </div>
      )}
      <div className="rounded-xl border border-white/10 bg-[#121214] p-5">
        <h2 className="font-display text-lg font-black text-white mb-4">История операций</h2>
        {txns.length === 0 ? (
          <p className="text-sm text-[#6B7268]">Операций пока нет. Голосуй за серверы и получай кредиты.</p>
        ) : (
          <div className="space-y-2">
            {txns.map((t) => (
              <div key={t.id} className="flex items-center justify-between rounded-lg bg-white/5 px-4 py-3">
                <div>
                  <p className="text-sm font-bold text-white">{t.reason}</p>
                  <p className="text-xs text-[#6B7268]">{new Date(t.createdAt).toLocaleString("ru-RU")}</p>
                </div>
                <span className={
                  "font-mono text-sm font-black " +
                  (t.amount >= 0 ? "text-[#34D399]" : "text-[#FFB3B3]")
                }>
                  {t.amount >= 0 ? "+" : ""}{t.amount} ₢
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}