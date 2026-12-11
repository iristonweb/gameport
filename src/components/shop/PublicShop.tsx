"use client";
import { useState } from "react";
import { ShoppingBag } from "lucide-react";
type Product = { id: string; name: string; description: string | null; price: number; category: string | null };
export default function PublicShop({ serverId, products }: { serverId: string; products: Product[] }) {
  const [cart, setCart] = useState<Record<string, number>>({});
  const [checking, setChecking] = useState(false);
  const add = (id: string) => setCart((c) => ({ ...c, [id]: (c[id] ?? 0) + 1 }));
  const remove = (id: string) => setCart((c) => { const n = { ...c }; delete n[id]; return n; });
  const total = Object.entries(cart).reduce((sum, [id, qty]) => {
    const p = products.find((p) => p.id === id);
    return sum + (p ? p.price * qty : 0);
  }, 0);
  const checkout = async () => {
    setChecking(true);
    const items = Object.entries(cart).map(([productId, quantity]) => ({ productId, quantity }));
    const res = await fetch("/api/v1.1/shop/checkout", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ serverId, items }),
    });
    const d = await res.json();
    if (d.paymentUrl) window.location.href = d.paymentUrl;
    setChecking(false);
  };
  if (products.length === 0) return <div className="rounded-lg border border-dashed border-[#161A17]/20 p-16 text-center"><p className="font-display text-2xl font-bold">Магазин пуст</p><p className="label mt-2">Владелец ещё не добавил товары</p></div>;
  const byCat = products.reduce((acc, p) => {
    const cat = p.category ?? "Другое";
    (acc[cat] ??= []).push(p);
    return acc;
  }, {} as Record<string, Product[]>);
  return (
    <div className="space-y-8">
      {Object.entries(byCat).map(([cat, items]) => (
        <div key={cat}>
          <p className="label mb-4">{cat}</p>
          <div className="grid gap-4 md:grid-cols-2">
            {items.map((p) => (
              <div key={p.id} className="rounded-lg border border-[#161A17]/10 bg-white p-5">
                <div className="flex items-start justify-between">
                  <div>
                    <h3 className="font-display text-lg font-bold">{p.name}</h3>
                    {p.description && <p className="mt-1 text-sm text-[#6B7268]">{p.description}</p>}
                  </div>
                  <p className="font-display text-2xl font-bold text-[#0E2A1F]">{p.price} ₽</p>
                </div>
                <button onClick={() => add(p.id)} className="mt-4 w-full rounded-md bg-[#0E2A1F] px-4 py-2 text-sm font-bold text-[#F2F1EA] hover:bg-[#143828]">
                  <ShoppingBag className="inline h-4 w-4" /> В корзину
                </button>
              </div>
            ))}
          </div>
        </div>
      ))}
      {Object.keys(cart).length > 0 && (
        <div className="rounded-lg border border-[#0E2A1F]/20 bg-[#0E2A1F] p-6 text-[#F2F1EA]">
          <p className="label text-[#C9F24D]">Корзина</p>
          <div className="mt-4 space-y-2">
            {Object.entries(cart).map(([id, qty]) => {
              const p = products.find((p) => p.id === id);
              if (!p) return null;
              return (
                <div key={id} className="flex items-center justify-between">
                  <div>
                    <p className="text-sm">{p.name} × {qty}</p>
                    <p className="text-xs text-[#F2F1EA]/60">{p.price * qty} ₽</p>
                  </div>
                  <button onClick={() => remove(id)} className="text-xs text-[#F2F1EA]/60 hover:text-white">Удалить</button>
                </div>
              );
            })}
          </div>
          <div className="mt-4 flex items-center justify-between border-t border-[#F2F1EA]/20 pt-4">
            <p className="font-display text-2xl font-bold">{total} ₽</p>
            <button onClick={checkout} disabled={checking} className="rounded-md bg-[#C9F24D] px-6 py-3 text-sm font-bold text-[#0E2A1F] disabled:opacity-40">
              {checking ? "Переход к оплате..." : "Оплатить"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}