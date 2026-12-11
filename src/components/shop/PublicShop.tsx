"use client";
import { useState } from "react";
import { ShoppingBag } from "lucide-react";
const RUB = "\u20BD";
const MUL = "\u00D7";
type Product = { id: string; name: string; description: string | null; price: number; category: string | null };
export default function PublicShop({ serverId, products }: { serverId: string; products: Product[] }) {
  const [cart, setCart] = useState<Record<string, number>>({});
  const [busy, setBusy] = useState(false);
  const add = (id: string) => setCart((c) => ({ ...c, [id]: (c[id] ?? 0) + 1 }));
  const remove = (id: string) => setCart((c) => { const n = { ...c }; delete n[id]; return n; });
  const total = Object.entries(cart).reduce((s, [id, q]) => s + (products.find((p) => p.id === id)?.price ?? 0) * q, 0);
  const checkout = async () => {
    setBusy(true);
    const items = Object.entries(cart).map(([productId, quantity]) => ({ productId, quantity }));
    const r = await fetch("/api/v1.1/shop/checkout", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ serverId, items }) });
    const d = await r.json();
    if (d.paymentUrl) window.location.href = d.paymentUrl;
    setBusy(false);
  };
  if (products.length === 0) return <div className="rounded-lg border border-dashed border-white/15 p-16 text-center"><p className="font-display text-2xl font-bold text-white">Магазин пуст</p><p className="label mt-2">Владелец ещё не добавил товары</p></div>;
  const cats = [...new Set(products.map((p) => p.category ?? "Другое"))];
  return (
    <div className="space-y-8">
      {cats.map((cat) => (
        <div key={cat}>
          <p className="label mb-4">{cat}</p>
          <div className="grid gap-4 md:grid-cols-2">
            {products.filter((p) => (p.category ?? "Другое") === cat).map((p) => (
              <div key={p.id} className="lift rounded-lg border border-white/10 bg-[#121214] p-5">
                <div className="flex items-start justify-between gap-4">
                  <div><h3 className="font-display text-lg font-bold text-white">{p.name}</h3>{p.description && <p className="mt-1 text-sm text-[#9AA3AF]">{p.description}</p>}</div>
                  <p className="font-display text-2xl font-black text-[#FF6A00]">{(p.price / 100).toFixed(0)} {RUB}</p>
                </div>
                <button onClick={() => add(p.id)} className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-md bg-[#FF6A00] px-4 py-2 text-sm font-bold text-black hover:bg-[#FF8A3D]"><ShoppingBag className="h-4 w-4" />В корзину</button>
              </div>
            ))}
          </div>
        </div>
      ))}
      {Object.keys(cart).length > 0 && (
        <div className="rounded-lg border border-[#FF6A00]/30 bg-[#121214] p-6">
          <p className="label text-[#FF6A00]">Корзина</p>
          <div className="mt-4 space-y-2">
            {Object.entries(cart).map(([id, q]) => { const p = products.find((x) => x.id === id); if (!p) return null; return (
              <div key={id} className="flex items-center justify-between text-sm text-white"><span>{p.name} {MUL} {q}</span><span className="flex items-center gap-3"><span className="text-[#9AA3AF]">{((p.price * q) / 100).toFixed(0)} {RUB}</span><button onClick={() => remove(id)} className="text-xs text-[#FF4D4D]">убрать</button></span></div>
            ); })}
          </div>
          <div className="mt-4 flex items-center justify-between border-t border-white/10 pt-4">
            <p className="font-display text-2xl font-black text-white">{(total / 100).toFixed(0)} {RUB}</p>
            <button onClick={checkout} disabled={busy} className="shine rounded-md bg-[#FF6A00] px-6 py-3 text-sm font-bold text-black disabled:opacity-40">{busy ? "Переход к оплате..." : "Оплатить"}</button>
          </div>
        </div>
      )}
    </div>
  );
}