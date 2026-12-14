"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Loader2, Plus } from "lucide-react";
type Server = { id: string; name: string };
type Product = { id: string; name: string; priceCredits: number; category: string; rconCommand: string | null; isActive: boolean };
export default function OwnerCreditsShopPage() {
  const [servers, setServers] = useState<Server[]>([]);
  const [serverId, setServerId] = useState("");
  const [products, setProducts] = useState<Product[]>([]);
  const [form, setForm] = useState({ name: "", description: "", priceCredits: 10, category: "resource", rconCommand: "", stock: "" });
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    (async () => {
      const res = await fetch("/api/v1.1/server/mine");
      const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
      const list = (data.servers ?? data.items ?? data.mine ?? []) as Server[];
      setServers(Array.isArray(list) ? list : []);
      if (Array.isArray(list) && list.length > 0) setServerId(list[0].id);
    })();
  }, []);
  useEffect(() => {
    if (!serverId) return;
    (async () => {
      const res = await fetch("/api/v1.1/shop/credits/products?serverId=" + serverId);
      const data = (await res.json().catch(() => ({}))) as { products?: Product[] };
      setProducts(data.products ?? []);
    })();
  }, [serverId]);
  async function create(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    setErr(null);
    try {
      const res = await fetch("/api/v1.1/shop/credits/products", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          serverId,
          name: form.name,
          description: form.description || undefined,
          priceCredits: Number(form.priceCredits),
          category: form.category,
          rconCommand: form.rconCommand || undefined,
          stock: form.stock === "" ? undefined : Number(form.stock),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string; ok?: boolean };
      if (!res.ok || !data.ok) {
        setErr(data.error ?? "Не удалось создать товар");
        return;
      }
      setMsg("Товар создан");
      setForm({ name: "", description: "", priceCredits: 10, category: "resource", rconCommand: "", stock: "" });
      const list = await fetch("/api/v1.1/shop/credits/products?serverId=" + serverId);
      const ld = (await list.json().catch(() => ({}))) as { products?: Product[] };
      setProducts(ld.products ?? []);
    } catch {
      setErr("Сетевая ошибка");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="space-y-6">
      <div>
        <p className="label mb-1 text-[#9AA3AF]">Владельцу</p>
        <h1 className="font-display text-3xl font-black text-white">Магазин за кредиты</h1>
        <p className="mt-2 text-sm text-[#9AA3AF]">Игроки голосуют за сервер, получают кредиты и тратят их здесь. Выдача - RCON-шаблоном с подстановкой SteamID.</p>
      </div>
      {servers.length === 0 ? (
        <div className="rounded-xl border border-white/10 bg-[#121214] p-6">
          <p className="text-sm text-[#9AA3AF]">Нет подтверждённых серверов. Подтверди владение, чтобы открыть магазин.</p>
          <Link href="/dashboard/claim" className="mt-3 inline-flex min-h-[44px] items-center rounded-md bg-[#FF6A00] px-5 py-2.5 text-base font-black text-black">Подтвердить владение</Link>
        </div>
      ) : (
        <>
          <label className="grid gap-1.5">
            <span className="label text-[#9AA3AF]">Сервер</span>
            <select value={serverId} onChange={(e) => setServerId(e.target.value)} className="min-h-[44px] w-full rounded-md border border-white/10 bg-[#17171A] px-3 py-2.5 text-base text-white outline-none focus:border-[#FF6A00]">
              {servers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </label>
          <form onSubmit={create} className="grid gap-3 rounded-xl border border-white/10 bg-[#121214] p-5">
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="grid gap-1.5">
                <span className="label text-[#9AA3AF]">Название</span>
                <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required minLength={2} maxLength={100} className="min-h-[44px] w-full rounded-md border border-white/10 bg-[#17171A] px-3 py-2.5 text-base text-white outline-none focus:border-[#FF6A00]" />
              </label>
              <label className="grid gap-1.5">
                <span className="label text-[#9AA3AF]">Цена в кредитах</span>
                <input type="number" min={1} max={100000} value={form.priceCredits} onChange={(e) => setForm({ ...form, priceCredits: Number(e.target.value) })} required className="min-h-[44px] w-full rounded-md border border-white/10 bg-[#17171A] px-3 py-2.5 text-base text-white outline-none focus:border-[#FF6A00]" />
              </label>
            </div>
            <label className="grid gap-1.5">
              <span className="label text-[#9AA3AF]">Описание</span>
              <input value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} maxLength={500} className="min-h-[44px] w-full rounded-md border border-white/10 bg-[#17171A] px-3 py-2.5 text-base text-white outline-none focus:border-[#FF6A00]" />
            </label>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="grid gap-1.5">
                <span className="label text-[#9AA3AF]">Категория</span>
                <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="min-h-[44px] w-full rounded-md border border-white/10 bg-[#17171A] px-3 py-2.5 text-base text-white outline-none focus:border-[#FF6A00]">
                  <option value="vip">VIP</option>
                  <option value="resource">Ресурсы</option>
                  <option value="service">Услуга</option>
                  <option value="cosmetic">Косметика</option>
                  <option value="bundle">Набор</option>
                </select>
              </label>
              <label className="grid gap-1.5">
                <span className="label text-[#9AA3AF]">Остаток (пусто = без лимита)</span>
                <input type="number" min={0} value={form.stock} onChange={(e) => setForm({ ...form, stock: e.target.value })} className="min-h-[44px] w-full rounded-md border border-white/10 bg-[#17171A] px-3 py-2.5 text-base text-white outline-none focus:border-[#FF6A00]" />
              </label>
            </div>
            <label className="grid gap-1.5">
              <span className="label text-[#9AA3AF]">RCON-шаблон (пусто = ручная выдача)</span>
              <input value={form.rconCommand} onChange={(e) => setForm({ ...form, rconCommand: e.target.value })} placeholder="give vip {steamId} 30" maxLength={500} className="min-h-[44px] w-full rounded-md border border-white/10 bg-[#17171A] px-3 py-2.5 font-mono text-base text-white outline-none focus:border-[#FF6A00]" />
            </label>
            {err && <p className="text-sm font-bold text-[#FFB3B3]">{err}</p>}
            {msg && <p className="text-sm font-bold text-[#34D399]">{msg}</p>}
            <button type="submit" disabled={busy || !serverId} className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-md bg-[#10B981] px-5 py-2.5 text-base font-black text-black disabled:opacity-50">
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />} Добавить товар
            </button>
          </form>
          <div className="rounded-xl border border-white/10 bg-[#121214] p-5">
            <h2 className="mb-3 font-display text-lg font-black text-white">Товары сервера</h2>
            {products.length === 0 ? (
              <p className="text-sm text-[#6B7268]">Товаров пока нет.</p>
            ) : (
              <div className="space-y-2">
                {products.map((p) => (
                  <div key={p.id} className="flex items-center justify-between rounded-lg bg-white/5 px-4 py-3">
                    <div>
                      <p className="text-sm font-bold text-white">{p.name}</p>
                      <p className="text-xs text-[#6B7268]">{p.category} · {p.rconCommand ? "RCON" : "ручная выдача"}</p>
                    </div>
                    <span className="font-mono text-sm font-black text-[#10B981]">{p.priceCredits} кр.</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}