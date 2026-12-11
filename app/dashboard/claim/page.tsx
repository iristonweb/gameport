"use client";
import { useEffect, useState } from "react";
type Server = { id: string; name: string; address: string; port: number };
type Claim = { id: string; serverId: string; challengeToken: string; status: string; verifiedAt: string | null };
export default function ClaimPage() {
  const [servers, setServers] = useState<Server[]>([]);
  const [claims, setClaims] = useState<Claim[]>([]);
  const [selected, setSelected] = useState("");
  const [active, setActive] = useState<{ challenge: string; instruction: string } | null>(null);
  const [checking, setChecking] = useState(false);
  const load = async () => {
    const [s, c] = await Promise.all([
      fetch("/api/v1.1/server/mine").then((r) => r.json()),
      fetch("/api/v1.1/server/claims").then((r) => r.json()),
    ]);
    setServers(s.servers ?? []);
    setClaims(c.claims ?? []);
  };
  useEffect(() => { load(); }, []);
  const start = async () => {
    setActive(null);
    const res = await fetch("/api/v1.1/server/claim/start", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ serverId: selected }),
    });
    const d = await res.json();
    if (d.challenge) setActive({ challenge: d.challenge, instruction: d.instruction });
  };
  const check = async () => {
    setChecking(true);
    await fetch("/api/v1.1/server/claim/check", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ serverId: selected }),
    });
    await load();
    setChecking(false);
  };
  const verified = claims.filter((c) => c.status === "verified");
  const pending = claims.filter((c) => c.status === "pending");
  return (
    <div className="mx-auto max-w-[900px] px-6 py-12">
      <p className="label mb-2">Владельцам серверов</p>
      <h1 className="font-display text-5xl font-bold">Подтверждение владения</h1>
      <p className="mt-3 text-sm text-[#6B7268]">Подтвердите, что вы администратор сервера, чтобы управлять автодонатом и получать API-ключи.</p>
      {verified.length > 0 && (
        <div className="mt-8 rounded-lg border border-[#C9F24D]/30 bg-[#C9F24D]/10 p-6">
          <p className="label text-[#C9F24D]">Подтверждено</p>
          <div className="mt-3 space-y-2">
            {verified.map((c) => (
              <div key={c.id} className="flex items-center justify-between rounded-md bg-white/50 p-3">
                <span className="font-mono text-sm">{servers.find((s) => s.id === c.serverId)?.name ?? c.serverId}</span>
                <span className="text-xs text-[#6B7268]">{new Date(c.verifiedAt!).toLocaleString("ru-RU")}</span>
              </div>
            ))}
          </div>
        </div>
      )}
      <div className="mt-8 space-y-6">
        <div className="rounded-lg border border-[#161A17]/10 bg-white p-6">
          <p className="label mb-3">Выберите сервер для подтверждения</p>
          <select value={selected} onChange={(e) => setSelected(e.target.value)} className="w-full rounded-md border border-[#161A17]/15 bg-[#F2F1EA] px-3 py-2 font-mono text-sm outline-none focus:border-[#0E2A1F]">
            <option value="">-</option>
            {servers.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.address}:{s.port})</option>)}
          </select>
          <button onClick={start} disabled={!selected} className="mt-4 rounded-md bg-[#0E2A1F] px-5 py-2 text-sm font-bold text-[#F2F1EA] disabled:opacity-40">Получить токен</button>
        </div>
        {active && (
          <div className="rounded-lg border border-[#0E2A1F]/20 bg-[#0E2A1F] p-6 text-[#F2F1EA]">
            <p className="label text-[#C9F24D]">Токен</p>
            <p className="mt-2 font-mono text-2xl font-bold">{active.challenge}</p>
            <p className="mt-3 text-sm text-[#F2F1EA]/70">{active.instruction}</p>
            <button onClick={check} disabled={checking} className="mt-4 rounded-md bg-[#C9F24D] px-5 py-2 text-sm font-bold text-[#0E2A1F] disabled:opacity-40">{checking ? "Проверяю..." : "Проверить"}</button>
          </div>
        )}
        {pending.length > 0 && (
          <div className="rounded-lg border border-[#161A17]/10 bg-white p-6">
            <p className="label mb-3">Ожидают подтверждения</p>
            <div className="space-y-2">
              {pending.map((c) => (
                <div key={c.id} className="flex items-center justify-between rounded-md bg-[#F2F1EA] p-3">
                  <span className="font-mono text-sm">{servers.find((s) => s.id === c.serverId)?.name ?? c.serverId}</span>
                  <span className="text-xs text-[#6B7268]">ждёт A2S-опрос</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}