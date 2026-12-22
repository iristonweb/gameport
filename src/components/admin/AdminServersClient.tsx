"use client";
import { useState } from "react";
import { Plus, Search, Edit2, Trash2, Loader2 } from "lucide-react";
import ServerFormModal from "./ServerFormModal";

type Server = { id: string; name: string; gameId: string; address: string; port: number; maxPlayers: number; currentPlayers: number; isVip: boolean; banner: string | null; logo: string | null; status: string; createdAt: string; };

export default function AdminServersClient({ initialServers, games, initialTotal }: { initialServers: Server[]; games: { id: string; name: string }[]; initialTotal: number }) {
  const [servers, setServers] = useState(initialServers);
  const [total, setTotal] = useState(initialTotal);
  const [q, setQ] = useState("");
  const [gameFilter, setGameFilter] = useState("");
  const [page, setPage] = useState(1);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Server | null>(null);
  const [loading, setLoading] = useState(false);

  const fetchServers = async (p: number, query: string, game: string) => {
    setLoading(true);
    const params = new URLSearchParams({ page: String(p) });
    if (query) params.set("q", query);
    if (game) params.set("gameId", game);
    const res = await fetch(`/api/admin/servers?${params}`);
    const data = await res.json();
    setServers(data.servers);
    setTotal(data.total);
    setLoading(false);
  };

  const save = async (data: any) => {
    await fetch("/api/admin/servers", { method: data.id ? "PUT" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) });
    fetchServers(page, q, gameFilter);
  };

  const remove = async (id: string) => {
    if (!confirm("Удалить?")) return;
    await fetch(`/api/admin/servers?id=${id}`, { method: "DELETE" });
    fetchServers(page, q, gameFilter);
  };

  return (
    <div className="mx-auto max-w-[1600px] px-4 py-8">
      <div className="mb-8 flex items-center justify-between">
        <div>
          <p className="label mb-2 text-[#9AA3AF]">Админ / Серверы</p>
          <h1 className="font-display text-4xl font-black text-white">Управление серверами</h1>
          <p className="mt-2 text-sm text-[#9AA3AF]">Всего: {total}</p>
        </div>
        <button onClick={() => { setEditing(null); setModalOpen(true); }} className="inline-flex items-center gap-2 rounded-md bg-[#FF6A00] px-5 py-2.5 text-sm font-bold text-black hover:bg-[#FF8A3D]">
          <Plus className="h-4 w-4" />Добавить сервер
        </button>
      </div>

      <div className="mb-6 flex flex-wrap gap-3 rounded-xl border border-white/10 bg-[#121214] p-4">
        <div className="flex min-w-[240px] flex-1 items-center gap-2 rounded-md bg-[#17171A] px-3 py-2 ring-1 ring-white/10 focus-within:ring-[#FF6A00]/60">
          <Search className="h-4 w-4 text-[#9A9186]" />
          <input value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === "Enter" && fetchServers(1, q, gameFilter)} placeholder="Поиск..." className="w-full bg-transparent text-base text-white outline-none" />
        </div>
        <select value={gameFilter} onChange={(e) => setGameFilter(e.target.value)} className="rounded-md border border-white/10 bg-[#17171A] px-3 py-2 text-sm text-white outline-none">
          <option value="">Все игры</option>
          {games.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
        </select>
        <button onClick={() => fetchServers(1, q, gameFilter)} className="rounded-md bg-white/10 px-5 py-2 text-sm font-bold text-white hover:bg-white/15">Найти</button>
      </div>

      {loading ? <div className="flex items-center justify-center py-20"><Loader2 className="h-8 w-8 animate-spin text-[#FF6A00]" /></div> : (
        <div className="overflow-hidden rounded-xl border border-white/10">
          <table className="w-full">
            <thead className="border-b border-white/10 bg-[#17171A]">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-bold uppercase text-[#9AA3AF]">Сервер</th>
                <th className="px-4 py-3 text-left text-xs font-bold uppercase text-[#9AA3AF]">Игра</th>
                <th className="px-4 py-3 text-left text-xs font-bold uppercase text-[#9AA3AF]">Адрес</th>
                <th className="px-4 py-3 text-center text-xs font-bold uppercase text-[#9AA3AF]">Онлайн</th>
                <th className="px-4 py-3 text-center text-xs font-bold uppercase text-[#9AA3AF]">Действия</th>
              </tr>
            </thead>
            <tbody>
              {servers.map((s, i) => (
                <tr key={s.id} className={`border-b border-white/5 transition hover:bg-white/5 ${i % 2 === 0 ? "bg-[#121214]" : "bg-[#17171A]"}`}>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      {s.logo ? <img src={s.logo} alt="" className="h-10 w-10 rounded object-cover" /> : <div className="h-10 w-10 rounded bg-gradient-to-br from-[#FF6A00]/20 to-[#FF6A00]/5" />}
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-white">{s.name}</span>
                          {s.isVip && <span className="rounded bg-[#FFB020]/20 px-1.5 py-0.5 text-[10px] font-black text-[#FFB020]">VIP</span>}
                        </div>
                        <span className="text-xs text-[#9A9186]">{s.id.slice(0, 8)}...</span>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-sm text-[#9AA3AF]">{games.find((g) => g.id === s.gameId)?.name ?? "-"}</td>
                  <td className="px-4 py-3 font-mono text-sm text-[#9AA3AF]">{s.address}:{s.port}</td>
                  <td className="px-4 py-3 text-center font-mono text-sm font-bold text-[#FF8A3D]">{s.currentPlayers}/{s.maxPlayers}</td>
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-center gap-2">
                      <button onClick={() => { setEditing(s); setModalOpen(true); }} className="rounded p-1.5 text-[#9AA3AF] hover:bg-white/10 hover:text-white"><Edit2 className="h-4 w-4" /></button>
                      <button onClick={() => remove(s.id)} className="rounded p-1.5 text-red-400 hover:bg-red-500/20"><Trash2 className="h-4 w-4" /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <ServerFormModal open={modalOpen} onClose={() => setModalOpen(false)} games={games} server={editing} onSave={save} />
    </div>
  );
}