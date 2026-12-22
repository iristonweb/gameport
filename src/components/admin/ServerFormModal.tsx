"use client";
import { useState, useEffect } from "react";
import { X, Loader2 } from "lucide-react";
import ImageUploader from "./ImageUploader";
type Server = { id?: string; name: string; gameId: string; address: string; port: number; rconPort?: number | null; maxPlayers: number; isVip?: boolean; banner?: string | null; logo?: string | null; description?: string | null; };
export default function ServerFormModal({ open, onClose, games, server, onSave }: { open: boolean; onClose: () => void; games: { id: string; name: string }[]; server: Server | null; onSave: (data: Server) => Promise<void> }) {
  const [form, setForm] = useState<Server>({ name: "", gameId: games[0]?.id ?? "", address: "", port: 28015, maxPlayers: 100, isVip: false, banner: null, logo: null, description: "" });
  const [saving, setSaving] = useState(false);
  useEffect(() => { if (server) setForm(server); else setForm({ name: "", gameId: games[0]?.id ?? "", address: "", port: 28015, maxPlayers: 100, isVip: false, banner: null, logo: null, description: "" }); }, [server, games, open]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm" onClick={onClose}>
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-white/10 bg-[#121214] p-6" onClick={(e) => e.stopPropagation()}>
        <div className="mb-6 flex items-center justify-between">
          <h2 className="font-display text-2xl font-black text-white">{server ? "Редактировать" : "Добавить"} сервер</h2>
          <button onClick={onClose} className="rounded-lg p-2 text-[#9A9186] hover:bg-white/5 hover:text-white"><X className="h-5 w-5" /></button>
        </div>
        <div className="space-y-4">
          <select value={form.gameId} onChange={(e) => setForm({ ...form, gameId: e.target.value })} className="w-full rounded-md border border-white/10 bg-[#17171A] px-3 py-2.5 text-white outline-none focus:border-[#FF6A00]">
            {games.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
          </select>
          <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Название сервера" className="w-full rounded-md border border-white/10 bg-[#17171A] px-3 py-2.5 text-white outline-none focus:border-[#FF6A00]" />
          <div className="grid grid-cols-2 gap-4">
            <input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} placeholder="IP адрес" className="rounded-md border border-white/10 bg-[#17171A] px-3 py-2.5 text-white outline-none focus:border-[#FF6A00]" />
            <input type="number" value={form.port} onChange={(e) => setForm({ ...form, port: Number(e.target.value) })} className="rounded-md border border-white/10 bg-[#17171A] px-3 py-2.5 text-white outline-none focus:border-[#FF6A00]" />
          </div>
          <input type="number" value={form.rconPort ?? ""} onChange={(e) => setForm({ ...form, rconPort: e.target.value === "" ? null : Number(e.target.value) })} placeholder="RCON port (blank = game port)" className="w-full rounded-md border border-white/10 bg-[#17171A] px-3 py-2.5 text-white outline-none focus:border-[#FF6A00]" />
<input type="number" value={form.maxPlayers} onChange={(e) => setForm({ ...form, maxPlayers: Number(e.target.value) })} placeholder="Max players" className="w-full rounded-md border border-white/10 bg-[#17171A] px-3 py-2.5 text-white outline-none focus:border-[#FF6A00]" />
          <textarea value={form.description ?? ""} onChange={(e) => setForm({ ...form, description: e.target.value })} rows={3} placeholder="Описание" className="w-full rounded-md border border-white/10 bg-[#17171A] px-3 py-2.5 text-white outline-none focus:border-[#FF6A00]" />
          <div className="flex items-center gap-2">
            <input type="checkbox" id="isVip" checked={!!form.isVip} onChange={(e) => setForm({ ...form, isVip: e.target.checked })} className="h-4 w-4 rounded" />
            <label htmlFor="isVip" className="text-sm text-white">VIP сервер</label>
          </div>
          <ImageUploader value={form.banner ?? null} onChange={(url) => setForm({ ...form, banner: url })} kind="banner" label="Баннер" />
          <ImageUploader value={form.logo ?? null} onChange={(url) => setForm({ ...form, logo: url })} kind="logo" label="Логотип" />
        </div>
        <div className="mt-6 flex justify-end gap-3">
          <button onClick={onClose} className="rounded-md border border-white/10 bg-white/5 px-5 py-2.5 text-sm font-bold text-white hover:bg-white/10">Отмена</button>
          <button onClick={async () => { setSaving(true); try { await onSave(form); onClose(); } finally { setSaving(false); } }} disabled={saving} className="inline-flex items-center gap-2 rounded-md bg-[#FF6A00] px-5 py-2.5 text-sm font-bold text-black hover:bg-[#FF8A3D] disabled:opacity-50">
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            {server ? "Сохранить" : "Добавить"}
          </button>
        </div>
      </div>
    </div>
  );
}