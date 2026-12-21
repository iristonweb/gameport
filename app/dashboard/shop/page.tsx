"use client";
import { useEffect, useState } from "react";
type Server = { id: string; name: string };
type Product = { id: string; serverId: string; name: string; description: string | null; priceRub: number | null; category: string | null; rconCommand: string | null };
type Key = { id: string; prefix: string; label: string; createdAt: string; serverId: string };
type Payment = { id: string; serverId: string; amount: number; status: string; paidAt: string | null; productName?: string };
export default function ShopPage() {
  const [servers, setServers] = useState<Server[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [keys, setKeys] = useState<Key[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [selected, setSelected] = useState("");
  const [newKey, setNewKey] = useState<string | null>(null);
  const [form, setForm] = useState({ name: "", description: "", price: 100, category: "vip", rconCommand: "" });
  const load = async () => {
    const [s, p, k, pay] = await Promise.all([
      fetch("/api/v1.1/server/mine").then((r) => r.json()),
      fetch("/api/v1.1/shop/products").then((r) => r.json()),
      fetch("/api/v1.1/server/apikeys").then((r) => r.json()),
      fetch("/api/v1.1/shop/payments").then((r) => r.json()),
    ]);
    setServers(s.servers ?? []);
    setProducts(p.products ?? []);
    setKeys(k.keys ?? []);
    setPayments(pay.payments ?? []);
  };
  useEffect(() => { load(); }, []);
  const createProduct = async () => {
    if (!selected || !form.name) return;
    await fetch("/api/v1.1/shop/products", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ serverId: selected, name: form.name, description: form.description || undefined, priceRub: Math.round(Number(form.price) * 100), category: form.category, rconCommand: form.rconCommand || undefined }),
    });
    setForm({ name: "", description: "", price: 100, category: "vip", rconCommand: "" });
    await load();
  };
  const deleteProduct = async (id: string) => {
    await fetch("/api/v1.1/shop/products", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ productId: id }),
    });
    await load();
  };
  const createKey = async () => {
    if (!selected) return;
    const r = await fetch("/api/v1.1/server/apikeys", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ serverId: selected }),
    });
    const d = await r.json();
    if (d.plaintext) { setNewKey(d.plaintext); await load(); }
  };
  const revokeKey = async (id: string) => {
    await fetch("/api/v1.1/server/apikeys", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    });
    await load();
  };
  const mine = products.filter((p) => p.serverId === selected);
  const minePayments = payments.filter((p) => p.serverId === selected);
  return (
    <div className="mx-auto max-w-[1200px] px-6 py-12">
      <p className="label mb-2">Владельцам</p>
      <h1 className="font-display text-5xl font-bold">Автодонат</h1>
      <p className="mt-3 text-sm text-[#6B7268]">Управление товарами, API-ключами и историей платежей.</p>
      <div className="mt-8">
        <p className="label mb-3">Выберите сервер</p>
        <select value={selected} onChange={(e) => setSelected(e.target.value)} className="w-full rounded-md border border-[white]/15 bg-[white] px-3 py-2 font-mono text-sm">
          <option value="">-</option>
          {servers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
      </div>
      {selected && (
        <div className="mt-8 space-y-8">
          <div className="rounded-lg border border-[white]/10 bg-white p-6">
            <p className="label mb-4">Добавить товар</p>
            <div className="space-y-3">
              <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Название (VIP на 30 дней)" className="w-full rounded-md border border-[white]/15 bg-[white] px-3 py-2 text-sm" />
              <input value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Описание" className="w-full rounded-md border border-[white]/15 bg-[white] px-3 py-2 text-sm" />
              <input type="number" value={form.price} onChange={(e) => setForm({ ...form, price: Number(e.target.value) })} placeholder="Цена (руб)" className="w-full rounded-md border border-[white]/15 bg-[white] px-3 py-2 text-sm" />
              <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="w-full rounded-md border border-[white]/15 bg-[white] px-3 py-2 text-sm">
                <option value="vip">VIP</option>
                <option value="kits">Киты</option>
                <option value="weapons">Оружие</option>
                <option value="vehicles">Транспорт</option>
                <option value="base">База</option>
              </select>
              <input value={form.rconCommand} onChange={(e) => setForm({ ...form, rconCommand: e.target.value })} placeholder="RCON-команда: give vip {steamId}" className="w-full rounded-md border border-[white]/15 bg-[white] px-3 py-2 text-sm font-mono" />
              <button onClick={createProduct} disabled={!form.name} className="rounded-md bg-[#0D1110] px-5 py-2 text-sm font-bold text-[white] disabled:opacity-40">Добавить</button>
            </div>
          </div>
          {mine.length > 0 && (
            <div className="rounded-lg border border-[white]/10 bg-white p-6">
              <p className="label mb-4">Товары ({mine.length})</p>
              <div className="space-y-3">
                {mine.map((p) => (
                  <div key={p.id} className="flex items-center justify-between rounded-md border border-[white]/10 bg-[white] p-3">
                    <div>
                      <p className="font-semibold">{p.name}</p>
                      <p className="text-xs text-[#6B7268]">{(Number(p.priceRub ?? 0) / 100).toFixed(0)} {"\u20BD"} · {p.category}</p>
                    </div>
                    <button onClick={() => deleteProduct(p.id)} className="rounded-md border border-red-300 px-3 py-1 text-xs font-bold text-red-700 hover:bg-red-50">Удалить</button>
                  </div>
                ))}
              </div>
            </div>
          )}
          <div className="rounded-lg border border-[white]/10 bg-white p-6">
            <p className="label mb-4">API-ключи</p>
            <div className="flex gap-2 mb-4">
              <button onClick={createKey} className="rounded-md bg-[#0D1110] px-5 py-2 text-sm font-bold text-[white]">Создать ключ</button>
            </div>
            {newKey && (
              <div className="mb-4 rounded-md bg-[#F59E0B] p-4 text-[#0D1110]">
                <p className="label">Сохраните - больше не покажем</p>
                <p className="mt-1 font-mono text-sm font-bold break-all">{newKey}</p>
              </div>
            )}
            {keys.length > 0 && (
              <div className="space-y-2">
                {keys.filter((k) => k.serverId === selected).map((k) => (
                  <div key={k.id} className="flex items-center justify-between rounded-md border border-[white]/10 bg-[white] p-3">
                    <div>
                      <p className="font-mono text-sm font-bold">{k.prefix}…</p>
                      <p className="text-xs text-[#6B7268]">{k.label} · {new Date(k.createdAt).toLocaleString("ru-RU")}</p>
                    </div>
                    <button onClick={() => revokeKey(k.id)} className="rounded-md border border-red-300 px-3 py-1 text-xs font-bold text-red-700 hover:bg-red-50">Отозвать</button>
                  </div>
                ))}
              </div>
            )}
          </div>
          {minePayments.length > 0 && (
            <div className="rounded-lg border border-[white]/10 bg-white p-6">
              <p className="label mb-4">История платежей ({minePayments.length})</p>
              <div className="space-y-2">
                {minePayments.map((p) => (
                  <div key={p.id} className="flex items-center justify-between rounded-md border border-[white]/10 bg-[white] p-3">
                    <div>
                      <p className="font-semibold">{(p.amount / 100).toFixed(0)} {"\u20BD"}</p>
                      <p className="text-xs text-[#6B7268]">{p.status} · {p.paidAt ? new Date(p.paidAt).toLocaleString("ru-RU") : "-"}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}