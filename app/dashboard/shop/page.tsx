"use client";
import { useEffect, useState } from "react";
type Key = { id: string; prefix: string; label: string; createdAt: string; serverId: string };
type Product = { id: string; name: string; price: number; rconCommand: string | null; category: string | null };
export default function ShopPage() {
  const [keys, setKeys] = useState<Key[]>([]);
  const [newKey, setNewKey] = useState<string | null>(null);
  const [serverId, setServerId] = useState("");
  const [products, setProducts] = useState<Product[]>([]);
  useEffect(() => { fetch("/api/v1.1/server/apikeys").then((r) => r.json()).then((d) => setKeys(d.keys || [])); }, []);
  const create = async () => {
    if (!serverId) return;
    const r = await fetch("/api/v1.1/server/apikeys", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ serverId }) });
    const d = await r.json();
    if (d.plaintext) { setNewKey(d.plaintext); fetch("/api/v1.1/server/apikeys").then((r) => r.json()).then((d) => setKeys(d.keys || [])); }
  };
  const revoke = async (id: string) => {
    await fetch("/api/v1.1/server/apikeys", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id }) });
    setKeys((ks) => ks.filter((k) => k.id !== id));
  };
  return (
    <div className="mx-auto max-w-[1100px] px-6 py-12">
      <p className="label mb-2">Владельцам</p>
      <h1 className="font-display text-5xl font-bold">Автодонат</h1>
      <p className="mt-3 text-sm text-[#6B7268]">API-ключи для интеграции с сайтом/плагином. Платежи через Robokassa, выдача - через RCON на ваш сервер.</p>
      <div className="mt-8 space-y-6">
        <div className="rounded-lg border border-[#161A17]/10 bg-white p-6">
          <p className="label mb-3">Новый API-ключ</p>
          <div className="flex gap-2">
            <select value={serverId} onChange={(e) => setServerId(e.target.value)} className="flex-1 rounded-md border border-[#161A17]/15 bg-[#F2F1EA] px-3 py-2 font-mono text-sm">
              <option value="">- выберите сервер -</option>
              {keys.map((k) => <option key={k.serverId} value={k.serverId}>{k.serverId}</option>)}
            </select>
            <button onClick={create} disabled={!serverId} className="rounded-md bg-[#0E2A1F] px-5 py-2 text-sm font-bold text-[#F2F1EA] disabled:opacity-40">Создать</button>
          </div>
          {newKey && (
            <div className="mt-4 rounded-md bg-[#C9F24D] p-4 text-[#0E2A1F]">
              <p className="label">Ключ (сохраните - больше не покажем)</p>
              <p className="mt-1 font-mono text-sm font-bold break-all">{newKey}</p>
            </div>
          )}
        </div>
        <div className="rounded-lg border border-[#161A17]/10 bg-white p-6">
          <p className="label mb-3">Мои ключи</p>
          {keys.length === 0 && <p className="text-sm text-[#6B7268]">Ключей нет</p>}
          <div className="space-y-2">
            {keys.map((k) => (
              <div key={k.id} className="flex items-center justify-between rounded-md border border-[#161A17]/10 bg-[#F2F1EA] p-3">
                <div><p className="font-mono text-sm font-bold">{k.prefix}…</p><p className="text-xs text-[#6B7268]">{k.label} · создан {new Date(k.createdAt).toLocaleString("ru-RU")}</p></div>
                <button onClick={() => revoke(k.id)} className="rounded-md border border-red-300 px-3 py-1 text-xs font-bold text-red-700 hover:bg-red-50">Отозвать</button>
              </div>
            ))}
          </div>
        </div>
        <div className="rounded-lg border border-dashed border-[#161A17]/20 p-6">
          <p className="label mb-2">Документация</p>
          <p className="text-sm text-[#6B7268]">Примеры интеграции (cURL, Lua, C#) и полный контракт API v1.1 - в разделе <a className="underline hover:text-[#0E2A1F]" href="/docs/api">API</a>. Вебхук Robokassa: <code className="font-mono text-xs">POST /api/v1.1/webhooks/robokassa</code>.</p>
        </div>
      </div>
    </div>
  );
}