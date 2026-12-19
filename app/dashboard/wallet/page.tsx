import Link from "next/link";
import { redirect } from "next/navigation";
import { getCheckedSessionUser } from "@/lib/auth/session-server";
import { getWalletSummary, getTransactions } from "@/lib/wallet";
export const metadata = { title: "Кошелёк - GAMEPORT" };
export const dynamic = "force-dynamic";
export default async function WalletPage() {
  const session = await getCheckedSessionUser();
  if (!session) redirect("/login?next=/dashboard/wallet");
  let summary: Awaited<ReturnType<typeof getWalletSummary>> | null = null;
  let history: Awaited<ReturnType<typeof getTransactions>> = [];
  try { summary = await getWalletSummary(session.id); history = await getTransactions(session.id, 30, 0); } catch {}
  return (
    <div className="space-y-6">
      <div>
        <p className="label mb-1 text-[#9AA3AF]">Финансы</p>
        <h1 className="font-display text-3xl font-black text-white">Кошелёк</h1>
        <p className="mt-2 text-sm text-[#9AA3AF]">Голосуй за серверы - получай кредиты. Трать их в магазинах проектов на предметы, VIP и услуги.</p>
      </div>
      <div className="rounded-2xl border border-[#FF6A00]/25 bg-gradient-to-br from-[#0D1110] via-[#121214] to-[#0D1110] p-6">
        <p className="label mb-2 text-[#9AA3AF]">Баланс</p>
        <p className="font-display text-5xl font-black text-white">{summary ? summary.balance.toLocaleString("ru-RU") : "-"} <span className="text-lg text-[#9AA3AF]">кредитов</span></p>
        <div className="mt-4 flex flex-wrap gap-4 text-sm">
          <span className="text-[#FF8A3D]">Заработано: {summary?.totalEarned ?? 0}</span>
          <span className="text-[#FF6A00]">Потрачено: {summary?.totalSpent ?? 0}</span>
          <span className="text-[#F59E0B]">Серия: {summary?.streak ?? 0}</span>
          <span className="text-[#9AA3AF]">Множитель: ×{summary?.multiplier ?? 1}</span>
        </div>
        <Link href="/servers" className="mt-5 inline-flex min-h-[44px] items-center rounded-md bg-[#FF6A00] px-5 py-2.5 text-base font-black text-black hover:bg-[#FF8A3D]">Голосовать за серверы</Link>
      </div>
      <div className="rounded-xl border border-white/10 bg-[#121214] p-5">
        <h2 className="mb-4 font-display text-lg font-black text-white">История операций</h2>
        {history.length === 0 ? (
          <p className="text-sm text-[#6B7268]">Операций пока нет. Проголосуй за сервер - кредиты придут сразу.</p>
        ) : (
          <div className="space-y-2">
            {history.map((t) => (
              <div key={t.id} className="flex items-center justify-between rounded-lg bg-white/5 px-4 py-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-white">{t.reason}</p>
                  <p className="text-xs text-[#6B7268]">{new Date(t.createdAt).toLocaleString("ru-RU")}</p>
                </div>
                <span className={"font-mono text-sm font-black " + (t.amount >= 0 ? "text-[#FF8A3D]" : "text-[#FFB3B3]")}>{t.amount >= 0 ? "+" : ""}{t.amount}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}