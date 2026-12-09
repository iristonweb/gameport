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
    <div className="rounded-lg border border-[#161A17]/10 bg-white p-6">
      <p className="label mb-3">Попробовать прямо сейчас</p>
      <div className="flex gap-2">
        <input value={addr} onChange={(e) => setAddr(e.target.value)} placeholder="ip:port, например 145.239.149.79:2302" className="flex-1 rounded-md border border-[#161A17]/15 bg-[#F2F1EA] px-3 py-2 font-mono text-sm outline-none focus:border-[#0E2A1F]" />
        <button onClick={run} disabled={loading || !addr} className="rounded-md bg-[#0E2A1F] px-5 py-2 text-sm font-bold text-[#F2F1EA] disabled:opacity-40">{loading ? "…" : "GET"}</button>
      </div>
      {result && <pre className="mt-4 overflow-auto rounded-md bg-[#0E2A1F] p-4 font-mono text-xs text-[#C9F24D]">{result}</pre>}
    </div>
  );
}