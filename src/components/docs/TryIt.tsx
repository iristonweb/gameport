"use client";
import { useState } from "react";
export default function TryIt() {
  const [addr, setAddr] = useState("");
  const [result, setResult] = useState("");
  const [loading, setLoading] = useState(false);
  const run = async () => {
    setLoading(true); setResult("");
    try {
      const res = await fetch(`/api/v1.1/server/status?addr=${encodeURIComponent(addr)}`);
      setResult(JSON.stringify(await res.json(), null, 2));
    } catch (e) { setResult(String(e)); }
    setLoading(false);
  };
  return (
    <div className="rounded-lg border border-white/10 bg-[#121214] p-6">
      <p className="label mb-3">Попробовать прямо сейчас</p>
      <div className="flex gap-2">
        <input value={addr} onChange={(e) => setAddr(e.target.value)} placeholder="ip:port, например 145.239.149.79:2302" className="flex-1 rounded-md border border-white/15 bg-[#17171A] px-3 py-2 font-mono text-sm outline-none focus:border-[#FF6A00]" />
        <button onClick={run} disabled={loading || !addr} className="rounded-md bg-[#FF6A00] px-5 py-2 text-sm font-bold text-black hover:bg-[#FF8A3D] disabled:opacity-40">{loading ? "…" : "GET"}</button>
      </div>
      {result && <pre className="mt-4 overflow-auto rounded-md bg-[#121214] p-4 font-mono text-xs text-[#FFB020]">{result}</pre>}
    </div>
  );
}