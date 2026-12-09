"use client";
import { useState } from "react";
type ServerRow = { id: string; name: string; address: string; port: number };
export default function ClaimPage() {
  const [servers, setServers] = useState<ServerRow[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [serverId, setServerId] = useState("");
  const [state, setState] = useState<{ challenge?: string; instruction?: string; verified?: boolean } | null>(null);
  const [checking, setChecking] = useState(false);
  const load = async () => {
    const r = await fetch("/api/v1.1/server/mine");
    const d = await r.json();
    setServers(d.servers ?? []);
    setLoaded(true);
  };
  const start = async () => {
    setState(null);
    const res = await fetch("/api/v1.1/server/claim/start", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ serverId }) });
    setState(await res.json());
  };
  const check = async () => {
    setChecking(true);
    const res = await fetch("/api/v1.1/server/claim/check", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ serverId }) });
    const d = await res.json();
    setState((s) => ({ ...s, verified: d.verified }));
    setChecking(false);
  };
  return (
    <div className="mx-auto max-w-[900px] px-6 py-12">
      <p className="label mb-2">Владельцам серверов</p>
      <h1 className="font-display text-5xl font-bold">Подтверждение владения</h1>
      <p className="mt-3 text-sm text-[#6B7268]">Подтвердите, что вы администратор сервера, чтобы управлять автодонатом и API-ключами.</p>
      <div className="mt-8 space-y-6">
        <div className="rounded-lg border border-[#161A17]/10 bg-white p-6">
          {!loaded && <button onClick={load} className="rounded-md bg-[#0E2A1F] px-5 py-2 text-sm font-bold text-[#F2F1EA]">Показать мои серверы</button>}
          {loaded && (
            <>
              <p className="label mb-3">Выберите сервер</p>
              <select value={serverId} onChange={(e) => setServerId(e.target.value)} className="w-full rounded-md border border-[#161A17]/15 bg-[#F2F1EA] px-3 py-2 font-mono text-sm outline-none focus:border-[#0E2A1F]">
                <option value="">-</option>
                {servers.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.address}:{s.port})</option>)}
              </select>
              <button onClick={start} disabled={!serverId} className="mt-4 rounded-md bg-[#0E2A1F] px-5 py-2 text-sm font-bold text-[#F2F1EA] disabled:opacity-40">Получить токен</button>
            </>
          )}
        </div>
        {state?.challenge && (
          <div className="rounded-lg border border-[#0E2A1F]/20 bg-[#0E2A1F] p-6 text-[#F2F1EA]">
            <p className="label text-[#C9F24D]">Токен</p>
            <p className="mt-2 font-mono text-2xl font-bold">{state.challenge}</p>
            <p className="mt-3 text-sm text-[#F2F1EA]/70">{state.instruction}</p>
            <button onClick={check} disabled={checking} className="mt-4 rounded-md bg-[#C9F24D] px-5 py-2 text-sm font-bold text-[#0E2A1F] disabled:opacity-40">{checking ? "Проверяю..." : "Проверить"}</button>
            {state.verified === true && <p className="mt-3 text-sm text-[#C9F24D]">Подтверждено! Можно создавать API-ключи и настраивать автодонат.</p>}
            {state.verified === false && <p className="mt-3 text-sm text-[#F2F1EA]/70">Токен пока не найден в ответе сервера. Подождите до 10 минут и повторите.</p>}
          </div>
        )}
      </div>
    </div>
  );
}