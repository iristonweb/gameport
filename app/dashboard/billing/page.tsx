import { redirect } from "next/navigation";
import { getCheckedSessionUser } from "@/lib/auth/session-server";
import { getWalletSummary, getTransactions } from "@/lib/wallet";
import StatCard from "@/components/dashboard/StatCard";
export const metadata = { title: "Кошелёк - GAMEPORT" };
export const dynamic = "force-dynamic";
type WalletTransaction = {
  id: string;
  reason: string;
  amount: number;
  createdAt: Date;
};
type WalletSummary = {
  balance: number;
  totalEarned: number;
  totalSpent: number;
  votesThisWeek: number;
  streak: number;
  multiplier: number;
};
function asRecord(value: unknown): Record<string, unknown> | null {
  if (typeof value === "object" && value !== null) {
    return value as Record<string, unknown>;
  }
  return null;
}
function firstDefined(values: unknown[]): unknown {
  for (const value of values) {
    if (value !== undefined && value !== null) return value;
  }
  return undefined;
}
function firstString(values: unknown[], fallback: string): string {
  for (const value of values) {
    if (typeof value === "string" && value.trim().length > 0) return value;
  }
  return fallback;
}
function firstNumber(values: unknown[]): number | null {
  for (const value of values) {
    if (typeof value === "number" && Number.isFinite(value)) return value;
    if (typeof value === "string" && value.trim().length > 0) {
      const parsed = Number(value);
      if (Number.isFinite(parsed)) return parsed;
    }
  }
  return null;
}
function toNumber(value: unknown, fallback: number): number {
  const parsed = firstNumber([value]);
  return parsed ?? fallback;
}
function toDate(value: unknown): Date {
  if (value instanceof Date && !Number.isNaN(value.getTime())) return value;
  const parsed = new Date(String(value ?? ""));
  return Number.isNaN(parsed.getTime()) ? new Date() : parsed;
}
function normalizeSummary(value: unknown): WalletSummary | null {
  const record = asRecord(value);
  if (!record) return null;
  const balance = firstNumber([record.balance, record.credits, record.amount]);
  if (balance === null) return null;
  return {
    balance,
    totalEarned: toNumber(firstDefined([record.totalEarned, record.earned, record.income]), 0),
    totalSpent: toNumber(firstDefined([record.totalSpent, record.spent, record.expense]), 0),
    votesThisWeek: toNumber(firstDefined([record.votesThisWeek, record.weekVotes, record.votesWeek]), 0),
    streak: toNumber(firstDefined([record.streak, record.voteStreak, record.series]), 0),
    multiplier: toNumber(firstDefined([record.multiplier, record.bonusMultiplier, record.bonus]), 1),
  };
}
function normalizeTransactions(value: unknown): WalletTransaction[] {
  if (!Array.isArray(value)) return [];
  return value.map((item, index) => {
    const record = asRecord(item) ?? {};
    return {
      id: firstString([record.id], `txn-${index}`),
      reason: firstString([record.reason, record.type, record.title, record.label], "Операция"),
      amount: toNumber(firstDefined([record.amount]), 0),
      createdAt: toDate(firstDefined([record.createdAt, record.created_at, record.date])),
    };
  });
}
function formatCredits(value: number): string {
  return `${Math.round(value).toLocaleString("ru-RU")} ₢`;
}
function formatAmount(value: number): string {
  const sign = value >= 0 ? "+" : "";
  return `${sign}${Math.round(value).toLocaleString("ru-RU")} ₢`;
}
export default async function BillingPage() {
  const session = await getCheckedSessionUser();
  if (!session) redirect("/login?next=/dashboard/billing");
  let summary: WalletSummary | null = null;
  let txns: WalletTransaction[] = [];
  try {
    const [rawSummary, rawTxns] = await Promise.all([
      getWalletSummary(session.id),
      getTransactions(session.id, 30),
    ]);
    summary = normalizeSummary(rawSummary);
    txns = normalizeTransactions(rawTxns);
  } catch (error) {
    // eslint-disable-next-line no-console
    console.error("[billing] wallet load failed", error instanceof Error ? error.message : "unknown");
  }
  return (
    <div className="space-y-6">
      <div>
        <p className="label mb-1 text-[#9AA3AF]">Финансы</p>
        <h1 className="font-display text-3xl font-black text-white">Кошелёк</h1>
        <p className="mt-2 text-sm text-[#9AA3AF]">
          Реальные кредиты, серия голосов и история операций. Без демо-данных.
        </p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          iconName="wallet"
          label="Баланс"
          value={summary ? formatCredits(summary.balance) : "-"}
          hint="кредиты для автодоната"
        />
        <StatCard
          iconName="zap"
          label="Заработано"
          value={summary ? formatCredits(summary.totalEarned) : "-"}
          hint="за всё время"
        />
        <StatCard
          iconName="gift"
          label="Потрачено"
          value={summary ? formatCredits(summary.totalSpent) : "-"}
          hint="покупки и услуги"
        />
        <StatCard
          iconName="server"
          label="Голосов / неделя"
          value={summary ? String(summary.votesThisWeek) : "-"}
          hint={summary ? `множитель ×${summary.multiplier}` : "нет данных"}
        />
      </div>
      {summary && summary.streak > 0 && (
        <div className="rounded-xl border border-[#F59E0B]/30 bg-[#F59E0B]/10 p-4">
          <p className="text-sm font-bold text-[#F59E0B]">
            Серия голосов: {summary.streak} дней подряд. Множитель ×{summary.multiplier}
          </p>
        </div>
      )}
      {!summary && (
        <div className="rounded-xl border border-white/10 bg-[#121214] p-4">
          <p className="text-sm text-[#9AA3AF]">
            Кошелёк временно недоступен. Проверь миграции и логи Vercel, но портал не падает.
          </p>
        </div>
      )}
      <div className="rounded-xl border border-white/10 bg-[#121214] p-5">
        <h2 className="mb-4 font-display text-lg font-black text-white">История операций</h2>
        {txns.length === 0 ? (
          <p className="text-sm text-[#6B7268]">
            Операций пока нет. Голосуй за серверы, участвуй в розыгрышах и получай кредиты.
          </p>
        ) : (
          <div className="space-y-2">
            {txns.map((txn) => (
              <div
                key={txn.id}
                className="flex items-center justify-between rounded-lg bg-white/5 px-4 py-3"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-white">{txn.reason}</p>
                  <p className="text-xs text-[#6B7268]">
                    {txn.createdAt.toLocaleString("ru-RU")}
                  </p>
                </div>
                <span
                  className={
                    "shrink-0 font-mono text-sm font-black " +
                    (txn.amount >= 0 ? "text-[#34D399]" : "text-[#FFB3B3]")
                  }
                >
                  {formatAmount(txn.amount)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}