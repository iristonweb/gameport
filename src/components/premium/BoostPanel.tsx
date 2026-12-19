"use client";
import { useEffect, useState } from "react";
import { Loader2, Rocket } from "lucide-react";
type Server = { id: string; name: string };
type Boost = { serverId: string; endsAt: string; name: string };
export default function BoostPanel() {
  const [servers, setServers] = useState<Server[]>([]);
  const [boosts, setBoosts] = useState<Record<string, string>>({});
  const [boosters, setBoosters] = useState(0);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  async function load() {
    const [mineRes, boostsRes, meRes] = await Promise.all([
      fetch("/api/v1.1/server/mine"),
      fetch("/api/v1.1/server/boosts"),
      fetch("/api/v1/premium/me"),
    ]);
    const mine = await mineRes.json();
    const b = await boostsRes.json();
    const me = await meRes.json();
    setServers(mine.servers ?? []);
    const map: Record<string, string> = {};
    for (const x of (b.boosts ?? []) as Boost[]) map[x.serverId] = x.endsAt;
    setBoosts(map);
    setBoosters(me.boosters ?? 0);
  }
  useEffect(() => { load(); }, []);
  async function boost(id: string) {
    setBusy(id);
    setMsg(null);
    const r = await fetch("/api/v1.1/server/boost", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ serverId: id }),
    });
    const d = await r.json();
    if (d.ok) {
      setMsg("Буст активирован на 24 часа");
      await load();
    } else {
      setMsg(d.error ?? "Ошибка активации буста");
    }
    setBusy(null);
  }
  if (servers.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-white/15 p-8 text-center">
        <p className="font-display text-lg font-bold text-white">Нет подтверждённых серверов</p>
        <p className="mt-2 text-sm text-[#9AA3AF]">Сначала добавь сервер и подтверди владение через challenge-токен.</p>
      </div>
    );
  }
  return (
    <div className="rounded-lg border border-white/10 bg-[#121214] p-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <p className="label mb-1">Бустеры</p>
          <p className="font-display text-3xl font-black text-[#FF6A00]">{boosters}</p>
        </div>
        <p className="max-w-xs text-right text-sm text-[#9AA3AF]">1 бустер = 24 часа в топе мониторинга и слот для автоголосования.</p>
      </div>
      <div className="mt-5 space-y-2">
        {servers.map((s) => {
          const ends = boosts[s.id];
          return (
            <div key={s.id} className="flex items-center justify-between gap-4 rounded-md border border-white/10 bg-[#17171A] p-3">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-white">{s.name}</p>
                {ends
                  ? <p className="label mt-1 text-[#FF8A3D]">буст до {new Date(ends).toLocaleString("ru-RU")}</p>
                  : <p className="label mt-1">без активного буста</p>}
              </div>
              <button
                onClick={() => boost(s.id)}
                disabled={busy !== null || boosters <= 0}
                className="inline-flex shrink-0 items-center gap-2 rounded-md bg-[#FF6A00] px-3 py-2 text-xs font-bold text-black disabled:opacity-40"
              >
                {busy === s.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Rocket className="h-4 w-4" />}
                {ends ? "Продлить" : "Буст 24ч"}
              </button>
            </div>
          );
        })}
      </div>
      {msg && <p className="label mt-4 text-[#FF6A00]">{msg}</p>}
    </div>
  );
}