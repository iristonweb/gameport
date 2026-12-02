import { Plus, Package } from "lucide-react";
import { SectionCard, EmptyState } from "@/components/dashboard/StatCard";
import { getSessionUser } from "@/lib/auth/session";
import { getMyProducts } from "@/lib/dashboard/data";
export const metadata = { title: "Магазин - GAMEPORT" };
const DEMO = [
  { id: "d1", name: "VIP на 30 дней", price: 49900, category: "vip", available: true, server: "ТЕРРИТОРИЯ PvE | Чернорусь" },
  { id: "d2", name: "Starter Kit", price: 19900, category: "kits", available: true, server: "РАССВЕТ PVE #1 | X10" },
  { id: "d3", name: "Private Base (4x4)", price: 29900, category: "base", available: false, server: "BLACKOUT | Vanilla++" },
];
export default async function ShopPage() {
  const user = (await getSessionUser())!;
  const products = await getMyProducts(user.id);
  const list = products && products.length > 0 ? products : (products ?? DEMO)!;
  return (
    <SectionCard
      title="Магазин проекта"
      sub="Товары автодоната: выдача через RCON сразу после оплаты"
      action={<button className="flex items-center gap-1.5 rounded-md bg-[#0E2A1F] px-4 py-2 text-sm font-bold text-[#F2F1EA] hover:bg-[#143828]"><Plus className="h-4 w-4" /> Новый товар</button>}
    >
      {list.length === 0 ? (
        <EmptyState title="Товаров нет" text="Создай первый товар после добавления сервера" />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="label border-b border-[#161A17]/10">
                <th className="pb-3 pr-4 font-normal">Товар</th>
                <th className="pb-3 pr-4 font-normal">Сервер</th>
                <th className="pb-3 pr-4 font-normal">Категория</th>
                <th className="pb-3 pr-4 font-normal">Цена</th>
                <th className="pb-3 font-normal">Статус</th>
              </tr>
            </thead>
            <tbody>
              {list.map((p) => (
                <tr key={p.id} className="border-b border-[#161A17]/8 last:border-0">
                  <td className="py-3 pr-4">
                    <span className="flex items-center gap-2 font-semibold"><Package className="h-4 w-4 text-[#6B7268]" /> {p.name}</span>
                  </td>
                  <td className="py-3 pr-4 text-[#6B7268]">{p.server ?? "—"}</td>
                  <td className="py-3 pr-4"><span className="label">{p.category ?? "разное"}</span></td>
                  <td className="py-3 pr-4 font-mono font-semibold">{(p.price / 100).toLocaleString("ru-RU")} ₽</td>
                  <td className="py-3">
                    <span className={`inline-flex items-center gap-1.5 text-xs font-bold ${p.available ? "text-[#0E2A1F]" : "text-[#B45309]"}`}>
                      <span className={`h-1.5 w-1.5 rounded-full ${p.available ? "bg-[#C9F24D]" : "bg-[#B45309]"}`} />
                      {p.available ? "Активен" : "Скрыт"}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="label mt-4">Комиссия GAMEPORT 10% · выплаты в биллинге · RCON-команды выполняет воркер</p>
    </SectionCard>
  );
}
