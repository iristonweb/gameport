"use client";
import { useState } from "react";
import Link from "next/link";
import { Plus, Server, CheckCircle2, AlertTriangle } from "lucide-react";
type Game = { id: string; name: string; slug: string };
type Result = { ok: boolean; existing?: boolean; serverId?: string; error?: string };
export default function AddServerForm({ games }: { games: Game[] }) {
  const [gameId, setGameId] = useState(games[0]?.id ?? "");
  const [name, setName] = useState("");
  const [address, setAddress] = useState("");
  const [port, setPort] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const submit = async () => {
    setBusy(true);
    setResult(null);
    try {
      const r = await fetch("/api/v1.1/server/add", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ gameId, name, address, port: Number(port) }),
      });
      const d = await r.json();
      setResult(d);
    } catch {
      setResult({ ok: false, error: "NETWORK_ERROR" });
    }
    setBusy(false);
  };
  if (games.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-white/15 p-10 text-center">
        <AlertTriangle className="mx-auto mb-3 h-8 w-8 text-[#FFB020]" />
        <p className="font-display text-xl font-bold text-white">Нет игр в каталоге</p>
        <p className="mt-2 text-sm text-[#9AA3AF]">Сначала должны появиться игры через импорт или вручную администратором.</p>
      </div>
    );
  }
  return (
    <div className="space-y-6">
      <div className="lift rounded-lg border border-white/10 bg-[#121214] p-6">
        <p className="label mb-4 flex items-center gap-2"><Server className="h-4 w-4 text-[#FF6A00]" />Новый сервер</p>
        <div className="grid gap-4 md:grid-cols-2">
          <div>
            <p className="label mb-2">Игра</p>
            <select value={gameId} onChange={(e) => setGameId(e.target.value)} className="w-full rounded-md border border-white/10 bg-[#17171A] px-3 py-2 text-sm text-white outline-none focus:border-[#FF6A00]">
              {games.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
            </select>
          </div>
          <div>
            <p className="label mb-2">Название сервера</p>
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="My Survival Server" className="w-full rounded-md border border-white/10 bg-[#17171A] px-3 py-2 text-sm text-white outline-none focus:border-[#FF6A00]" />
          </div>
          <div>
            <p className="label mb-2">Адрес (IP или домен)</p>
            <input value={address} onChange={(e) => setAddress(e.target.value)} placeholder="play.example.com или 95.123.45.67" className="w-full rounded-md border border-white/10 bg-[#17171A] px-3 py-2 font-mono text-sm text-white outline-none focus:border-[#FF6A00]" />
          </div>
          <div>
            <p className="label mb-2">Порт</p>
            <input value={port} onChange={(e) => setPort(e.target.value)} inputMode="numeric" placeholder="28015" className="w-full rounded-md border border-white/10 bg-[#17171A] px-3 py-2 font-mono text-sm text-white outline-none focus:border-[#FF6A00]" />
          </div>
        </div>
        <button onClick={submit} disabled={busy || !gameId || name.trim().length < 3 || address.trim().length < 3 || !port} className="shine mt-6 inline-flex items-center gap-2 rounded-md bg-[#FF6A00] px-6 py-3 text-sm font-bold text-black disabled:opacity-40">
          <Plus className="h-4 w-4" />{busy ? "Добавляю..." : "Добавить сервер"}
        </button>
      </div>
      {result && (
        <div className={"rounded-lg border p-6 " + (result.ok ? "border-[#34D399]/30 bg-[#34D399]/10" : "border-[#FF4D4D]/30 bg-[#FF4D4D]/10")}>
          {result.ok ? (
            <>
              <p className="label mb-2 flex items-center gap-2 text-[#34D399]"><CheckCircle2 className="h-4 w-4" />{result.existing ? "Сервер уже есть в каталоге" : "Сервер добавлен"}</p>
              <p className="text-sm text-[#9AA3AF]">
                {result.existing
                  ? "Он уже отслеживается порталом. Чтобы управлять им, подтверди владение через challenge-токен."
                  : "Сервер появился в каталоге со статусом offline. Worker/A2S опросит его, а ты можешь подтвердить владение."}
              </p>
              <div className="mt-4 flex flex-wrap gap-3">
                {result.serverId && <Link href={"/servers/" + result.serverId} className="rounded-md bg-white/10 px-4 py-2 text-sm font-bold text-white hover:bg-white/15">Открыть страницу сервера</Link>}
                <Link href="/dashboard/claim" className="rounded-md bg-[#FF6A00] px-4 py-2 text-sm font-bold text-black hover:bg-[#FF8A3D]">Подтвердить владение</Link>
              </div>
            </>
          ) : (
            <>
              <p className="label mb-2 text-[#FF4D4D]">Не получилось добавить</p>
              <p className="font-mono text-sm text-white">{result.error ?? "UNKNOWN_ERROR"}</p>
            </>
          )}
        </div>
      )}
    </div>
  );
}