"use client";
import { useEffect, useState, useCallback } from "react";
import { Shield, Server, Users, CreditCard, Trophy, Gift, FileText, RefreshCw, Trash2, Rocket, Check } from "lucide-react";
type Row = Record<string, any>;
const TABS = [
  { id: "overview", label: "Обзор", icon: Shield },
  { id: "servers", label: "Серверы", icon: Server },
  { id: "users", label: "Пользователи", icon: Users },
  { id: "payments", label: "Платежи", icon: CreditCard },
  { id: "votes", label: "Голоса", icon: Trophy },
  { id: "giveaways", label: "Розыгрыши", icon: Gift },
  { id: "blog", label: "Блог", icon: FileText },
] as const;
type TabId = typeof TABS[number]["id"];
export default function AdminPage() {
  const [tab, setTab] = useState<TabId>("overview");
  const [rows, setRows] = useState<Row[]>([]);
  const [stats, setStats] = useState<Row | null>(null);
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const load = useCallback(async (t: TabId) => {
    setLoading(true); setMsg(null);
    const r = await fetch("/api/admin/" + t);
    if (r.status === 403) { setMsg("Нет доступа: роль не admin"); setRows([]); setStats(null); setLoading(false); return; }
    const d = await r.json();
    setRows(d.rows ?? []); setStats(d.stats ?? null);
    setLoading(false);
  }, []);
  useEffect(() => { load(tab); }, [tab, load]);
  const act = async (method: string, body: Row) => {
    const r = await fetch("/api/admin/" + tab, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const d = await r.json();
    setMsg(d.ok ? "Готово" + (d.winner ? " · победитель: " + d.winner : "") : (d.error ?? "Ошибка"));
    load(tab);
  };
  const cell = (r: Row, k: string) => {
    const v = r[k];
    if (v == null) return "-";
    if (typeof v === "boolean") return v ? "да" : "нет";
    if (k.endsWith("At") || k === "timestamp") return new Date(v).toLocaleString("ru-RU");
    if (k === "amount") return (v / 100).toFixed(0) + " ₽";
    return String(v);
  };
  const cols: Record<TabId, string[]> = {
    overview: [],
    servers: ["name", "address", "port", "status", "currentPlayers", "votes", "isVip"],
    users: ["name", "steamId", "role", "premiumTier", "boosters", "createdAt"],
    payments: ["id", "amount", "status", "provider", "createdAt"],
    votes: ["serverId", "userId", "ipHash", "votedDay"],
    giveaways: ["title", "prize", "status", "participants", "endDate"],
    blog: ["title", "slug", "published", "publishedAt"],
  };
  return (
    <div className="mx-auto max-w-[1400px] px-6 py-10">
      <div className="flex items-center justify-between">
        <div><p className="label mb-1 text-[#FF6A00]">Панель управления</p><h1 className="font-display text-4xl font-black text-white">Админка GAMEPORT</h1></div>
        <button onClick={() => load(tab)} className="inline-flex items-center gap-2 rounded-md bg-white/10 px-4 py-2 text-sm font-bold text-white hover:bg-white/15"><RefreshCw className="h-4 w-4" />Обновить</button>
      </div>
      <div className="mt-6 flex flex-wrap gap-2">
        {TABS.map((t) => (
          <button key={t.id} onClick={() => setTab(t.id)} className={"inline-flex items-center gap-2 rounded-md px-4 py-2 text-sm font-bold " + (tab === t.id ? "bg-[#FF6A00] text-black" : "bg-white/5 text-[#9AA3AF] hover:bg-white/10 hover:text-white")}>
            <t.icon className="h-4 w-4" />{t.label}
          </button>
        ))}
      </div>
      {msg && <p className="label mt-4 text-[#FF6A00]">{msg}</p>}
      {loading && <p className="label mt-6">Загрузка…</p>}
      {tab === "overview" && stats && (
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[["Серверов", stats.servers], ["Онлайн", stats.online], ["Пользователей", stats.users], ["Premium", stats.premium], ["Платежей", stats.payments], ["Выручка", (stats.revenue / 100).toFixed(0) + " ₽"], ["Голосов сегодня", stats.votesToday]].map(([l, v]) => (
            <div key={String(l)} className="lift rounded-lg border border-white/10 bg-[#121214] p-5"><p className="label mb-1">{l}</p><p className="font-display text-3xl font-black text-[#FF6A00]">{v}</p></div>
          ))}
        </div>
      )}
      {tab !== "overview" && !loading && (
        <div className="mt-6 overflow-x-auto rounded-lg border border-white/10 bg-[#121214]">
          <table className="w-full text-sm">
            <thead><tr className="border-b border-white/10">{cols[tab].map((c) => <th key={c} className="px-3 py-2 text-left label">{c}</th>)}<th className="px-3 py-2 text-left label">Действия</th></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="border-b border-white/5 hover:bg-white/5">
                  {cols[tab].map((c) => <td key={c} className="px-3 py-2 text-[#C7CDD6]">{cell(r, c)}</td>)}
                  <td className="px-3 py-2">
                    <div className="flex gap-1">
                      {tab === "servers" && <>
                        <button title="VIP" onClick={() => act("PATCH", { id: r.id, action: r.isVip ? "unvip" : "vip" })} className="rounded bg-[#FF6A00]/20 p-1.5 text-[#FF6A00]"><Rocket className="h-3.5 w-3.5" /></button>
                        <button title="Удалить" onClick={() => act("DELETE", { id: r.id })} className="rounded bg-[#FF4D4D]/20 p-1.5 text-[#FF4D4D]"><Trash2 className="h-3.5 w-3.5" /></button>
                      </>}
                      {tab === "users" && <>
                        <button title="Сделать admin" onClick={() => act("PATCH", { id: r.id, role: "admin" })} className="rounded bg-[#FF6A00]/20 p-1.5 text-[#FF6A00]"><Shield className="h-3.5 w-3.5" /></button>
                        <button title="+5 бустеров" onClick={() => act("PATCH", { id: r.id, boosters: (r.boosters ?? 0) + 5 })} className="rounded bg-[#34D399]/20 p-1.5 text-[#34D399]"><Rocket className="h-3.5 w-3.5" /></button>
                      </>}
                      {tab === "giveaways" && r.status === "active" && <button title="Розыгрыш" onClick={() => act("PATCH", { id: r.id, action: "draw" })} className="rounded bg-[#FF6A00]/20 p-1.5 text-[#FF6A00]"><Gift className="h-3.5 w-3.5" /></button>}
                      {tab === "blog" && !r.published && <button title="Опубликовать" onClick={() => act("PATCH", { id: r.id, action: "publish" })} className="rounded bg-[#34D399]/20 p-1.5 text-[#34D399]"><Check className="h-3.5 w-3.5" /></button>}
                      {tab === "blog" && <button title="Удалить" onClick={() => act("DELETE", { id: r.id })} className="rounded bg-[#FF4D4D]/20 p-1.5 text-[#FF4D4D]"><Trash2 className="h-3.5 w-3.5" /></button>}
                    </div>
                  </td>
                </tr>
              ))}
              {rows.length === 0 && <tr><td colSpan={cols[tab].length + 1} className="px-3 py-6 text-center text-[#9AA3AF]">Пусто</td></tr>}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}