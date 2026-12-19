import { sql } from "drizzle-orm";
import { db } from "../../../../../packages/db/src/client";
import Link from "next/link";
import { ArrowLeft, ShoppingCart } from "lucide-react";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;
export const metadata = {
  title: "Магазин сервера - GAMEPORT",
  description: "Автодонат: внутриигровые товары, VIP и валюта сервера",
};
type Row = Record<string, any>;
function rowsOf(r: unknown): Row[] {
  const w = r as { rows?: Row[] };
  return w.rows ?? (r as Row[]);
}
function num(v: unknown): number {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}
function str(v: unknown, f = ""): string {
  if (v == null) return f;
  const s = String(v);
  return s.length > 0 ? s : f;
}
export default async function ServerShopPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const serverRows = rowsOf(await db.execute(sql`
    SELECT s.*, g.name AS game_name
    FROM servers s
    LEFT JOIN games g ON g.id = s.game_id
    WHERE s.id = ${id}
    LIMIT 1
  `));
  const server = serverRows[0];
  if (!server) {
    return (
      <main className="min-h-screen bg-[#0A0A0B] text-white">
        <div className="mx-auto max-w-[1400px] px-6 py-24 text-center">
          <h1 className="font-display text-4xl font-black">Сервер не найден</h1>
          <Link href="/servers" className="mt-6 inline-flex items-center gap-2 text-[#FF6A00] hover:text-[#FF8A3D]">
            <ArrowLeft className="h-4 w-4" /> К мониторингу
          </Link>
        </div>
      </main>
    );
  }
  const products = rowsOf(await db.execute(sql`
    SELECT * FROM shop_products
    WHERE server_id = ${id} AND is_active = true
    ORDER BY COALESCE(price_rub, 0) ASC
  `));
  const fmt = (n: number) => n.toLocaleString("ru-RU");
  return (
    <main className="min-h-screen bg-[#0A0A0B] text-white">
      <div className="mx-auto max-w-[1400px] px-4 py-10 sm:px-6">
        <Link href={`/servers/${id}`} className="mb-5 inline-flex items-center gap-2 text-sm text-[#9AA3AF] transition hover:text-[#FF6A00]">
          <ArrowLeft className="h-4 w-4" /> Назад к серверу
        </Link>
        <div className="border-b border-white/10 pb-6">
          <p className="label mb-2 text-[#FF6A00]">Автодонат</p>
          <h1 className="font-display text-3xl font-black sm:text-4xl md:text-5xl">{str(server.name, "Сервер")}</h1>
          <p className="mt-2 font-mono text-sm text-[#6B7268]">
            {str(server.game_name, "Игра")} · {str(server.address)}:{num(server.port)}
          </p>
        </div>
        {products.length === 0 ? (
          <div className="mt-8 rounded-xl border border-dashed border-white/15 bg-[#121214] p-14 text-center">
            <ShoppingCart className="mx-auto h-8 w-8 text-[#6B7268]" />
            <p className="font-display mt-4 text-2xl font-bold">Магазин пока пуст</p>
            <p className="mt-2 text-sm text-[#9AA3AF]">Владелец сервера ещё не добавил товары автодоната.</p>
          </div>
        ) : (
          <>
            <p className="label mt-6 mb-4 text-[#9AA3AF]">Товаров: {products.length}</p>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {products.map((p) => {
                const title = str(p.name ?? p.title, "Товар");
                const rub = num(p.price_rub ?? p.price);
                const credits = num(p.price_credits);
                const cat = str(p.category, "item");
                return (
                  <div key={String(p.id)} className="group flex flex-col rounded-xl border border-white/10 bg-[#121214] p-5 transition hover:border-[#FF6A00]/40">
                    <span className="mb-3 w-fit rounded-md border border-[#FF6A00]/20 bg-[#FF6A00]/10 px-2 py-0.5 text-[10px] font-black uppercase tracking-wide text-[#FF6A00]">
                      {cat}
                    </span>
                    <h3 className="font-display text-lg font-bold transition group-hover:text-[#FF6A00]">{title}</h3>
                    {str(p.description) && (
                      <p className="mt-2 line-clamp-3 text-sm text-[#9AA3AF]">{str(p.description)}</p>
                    )}
                    <div className="mt-auto flex items-end justify-between border-t border-white/10 pt-4">
                      <div>
                        <p className="label text-[#6B7268]">Цена</p>
                        <p className="font-display text-2xl font-black text-[#FF6A00]">{fmt(rub)} ₽</p>
                        {credits > 0 && <p className="mt-0.5 text-xs text-[#9AA3AF]">или {fmt(credits)} кредитов</p>}
                      </div>
                      <Link
                        href={`/login?next=/servers/${id}/shop`}
                        className="rounded-md bg-[#FF6A00] px-4 py-2 text-sm font-bold text-black transition hover:bg-[#FF8A3D]"
                      >
                        Купить
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
            <p className="mt-4 text-xs text-[#6B7268]">Для покупки войдите через Steam - оплата спишется с баланса GAMEPORT или пройдёт через платёжный шлюз.</p>
          </>
        )}
        <div className="mt-10 rounded-xl border border-[#F59E0B]/20 bg-[#F59E0B]/5 p-6">
          <h2 className="font-display text-xl font-bold">Как работает автодонат</h2>
          <ol className="mt-3 space-y-2 text-sm text-[#9AA3AF]">
            <li>1. Пополняете баланс или платите картой через платёжный шлюз.</li>
            <li>2. После подтверждения оплаты заказ попадает в очередь выдачи.</li>
            <li>3. Плагин/RCON сервера выдаёт товар в игре; если сервер офлайн - выдача при следующем запуске.</li>
          </ol>
        </div>
      </div>
    </main>
  );
}