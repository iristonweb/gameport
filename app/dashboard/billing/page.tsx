import { Wallet, Plus } from "lucide-react";
import StatCard from "@/components/dashboard/StatCard";
import { SectionCard, EmptyState } from "@/components/dashboard/Card";
import { getSessionUser } from "@/lib/auth/session";
import { getOrders, getProfile } from "@/lib/dashboard/data";
export const metadata = { title: "Биллинг - GAMEPORT" };
const STATUS_LABEL: Record<string, string> = {
  pending: "Ожидает", paid: "Оплачен", fulfilled: "Выдан", cancelled: "Отменён", refunded: "Возврат",
};
const DEMO = [
  { id: "o1", product: "VIP на 30 дней", amount: 49900, status: "fulfilled", date: new Date(Date.now() - 3 * 86400000) },
  { id: "o2", product: "Starter Kit", amount: 19900, status: "fulfilled", date: new Date(Date.now() - 9 * 86400000) },
  { id: "o3", product: "Пополнение баланса", amount: 100000, status: "paid", date: new Date(Date.now() - 12 * 86400000) },
];
export default async function BillingPage() {
  const user = (await getSessionUser())!;
  const [orders, profile] = await Promise.all([getOrders(user.id), getProfile(user.id)]);
  const list = orders && orders.length > 0 ? orders : (orders ?? DEMO)!;
  const spent = list.filter((o) => o.status === "fulfilled" || o.status === "paid").reduce((a, o) => a + o.amount, 0);
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-4">
        <StatCard iconName="wallet" label="Баланс" value={`${((profile?.balance ?? 0) / 100).toLocaleString("ru-RU")} ₽`} hint="доступен к покупкам" />
        <StatCard iconName="wallet" label="Потрачено" value={`${(spent / 100).toLocaleString("ru-RU")} ₽`} hint={`${list.length} операций`} />
      </div>
      <SectionCard title="История операций" sub="Покупки, пополнения и возвраты" action={<button className="flex items-center gap-1.5 rounded-md bg-[#0E2A1F] px-4 py-2 text-sm font-bold text-[#F2F1EA] hover:bg-[#143828]"><Plus className="h-4 w-4" /> Пополнить</button>}>
        {list.length === 0 ? (
          <EmptyState title="Операций нет" text="История появится после первой покупки" />
        ) : (
          <div className="space-y-2">
            {list.map((o) => (
              <div key={o.id} className="flex items-center justify-between rounded-lg border border-[#161A17]/10 px-4 py-3">
                <div>
                  <p className="text-sm font-semibold">{o.product}</p>
                  <p className="label mt-0.5">{new Date(o.date).toLocaleString("ru-RU")}</p>
                </div>
                <div className="flex items-center gap-4">
                  <span className="label">{STATUS_LABEL[o.status] ?? o.status}</span>
                  <span className="font-mono text-sm font-bold">{(o.amount / 100).toLocaleString("ru-RU")} ₽</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </SectionCard>
    </div>
  );
}
