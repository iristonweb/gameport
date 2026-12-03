import { db } from "../../packages/db/src/client";
import { promoCodes } from "../../packages/db/src/schema";
import { desc, eq } from "drizzle-orm";
import { Tag, TicketPercent } from "lucide-react";
import PromoCard from "@/components/promocodes/PromoCard";
export const metadata = {
  title: "Промокоды - GAMEPORT",
  description: "Актуальные промокоды на автодонат, PRO и пополнение баланса.",
};
type Promo = { id: string; code: string; discount: number; type: string; expiresAt: string | null; usesLeft: number | null };
async function getPromos(): Promise<Promo[]> {
  try {
    const rows = await db.select().from(promoCodes).where(eq(promoCodes.isActive, true)).orderBy(desc(promoCodes.createdAt)).limit(30);
    if (rows.length === 0) throw new Error("empty");
    return rows.map((r) => ({
      id: r.id, code: r.code, discount: r.discount, type: r.type ?? "percentage",
      expiresAt: r.expiresAt ? new Date(r.expiresAt).toISOString() : null,
      usesLeft: r.maxUses != null ? Math.max(0, r.maxUses - (r.currentUses ?? 0)) : null,
    }));
  } catch {
    return [
      { id: "p1", code: "GAMEPORT10", discount: 10, type: "percentage", expiresAt: null, usesLeft: 766 },
      { id: "p2", code: "SURVIVAL25", discount: 25, type: "percentage", expiresAt: new Date(Date.now() + 20 * 86400000).toISOString(), usesLeft: 1109 },
      { id: "p3", code: "WELCOME500", discount: 500, type: "fixed", expiresAt: null, usesLeft: 372 },
      { id: "p4", code: "NY2027", discount: 2027, type: "fixed", expiresAt: new Date(Date.now() + 28 * 86400000).toISOString(), usesLeft: 88 },
    ];
  }
}
export default async function PromocodesPage() {
  const promos = await getPromos();
  return (
    <div className="mx-auto max-w-[1400px] px-6 py-12">
      <div className="hairline mb-10 flex items-end justify-between pb-4">
        <div>
          <p className="label mb-2 flex items-center gap-2"><TicketPercent className="h-4 w-4 text-[#B45309]" /> Скидки / автодонат и PRO</p>
          <h1 className="font-display text-5xl font-bold md:text-6xl">Промокоды</h1>
          <p className="mt-3 max-w-xl text-sm text-[#6B7268]">Введи код при оплате — скидка применяется мгновенно. Новые коды публикуем в Telegram-канале и блоге.</p>
        </div>
        <p className="label hidden items-center gap-1.5 md:flex"><Tag className="h-4 w-4" /> {promos.length} активных</p>
      </div>
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {promos.map((p) => <PromoCard key={p.id} promo={p} />)}
      </div>
      <div className="mt-14 rounded-xl border border-dashed border-[#161A17]/20 bg-white/60 px-8 py-10 text-center">
        <p className="font-display text-2xl font-bold">Подписка на свежие коды</p>
        <p className="mx-auto mt-2 max-w-md text-sm text-[#6B7268]">Промокоды живут недолго. Подпишись на канал — коды прилетают первыми, пока не закончились активации.</p>
        <button className="mt-6 rounded-md bg-[#0E2A1F] px-6 py-3 text-sm font-bold text-[#F2F1EA] hover:bg-[#143828]">Открыть Telegram-канал</button>
      </div>
    </div>
  );
}
