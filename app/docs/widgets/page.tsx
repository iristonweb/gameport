"use client";
import { useState } from "react";
export default function Widgets() {
  const [addr, setAddr] = useState("");
  const [copied, setCopied] = useState("");
  const base = typeof window !== "undefined" ? window.location.origin : "https://gameport.ru";
  const badgeUrl = addr ? `${base}/api/v1.1/server/badge?addr=${encodeURIComponent(addr)}` : "";
  const copy = async (key: string, text: string) => { await navigator.clipboard.writeText(text); setCopied(key); setTimeout(() => setCopied(""), 1500); };
  const snippets: Array<{ key: string; label: string; code: string }> = addr ? [
    { key: "html", label: "HTML", code: `<img src="${badgeUrl}" alt="server status" width="190" height="30" />` },
    { key: "md", label: "Markdown", code: `[![status](${badgeUrl})](${base}/servers)` },
    { key: "bb", label: "BBCode (форумы)", code: `[url=${base}/servers][img]${badgeUrl}[/img][/url]` },
    { key: "url", label: "Прямая ссылка", code: badgeUrl },
  ] : [];
  return (
    <div className="mx-auto max-w-[1000px] px-6 py-12">
      <p className="label mb-2">Владельцам серверов</p>
      <h1 className="font-display text-5xl font-bold">Виджеты</h1>
      <p className="mt-3 text-sm text-[#9A9186]">Живой статус вашего сервера на сайте, форуме или в Discord. Обновляется каждые 5 минут, без ключа.</p>
      <div className="mt-8 rounded-lg border border-white/10 bg-[#121214] p-6">
        <p className="label mb-3">Адрес сервера</p>
        <input value={addr} onChange={(e) => setAddr(e.target.value)} placeholder="ip:port, например 145.239.149.79:2302" className="w-full rounded-md border border-white/15 bg-[#17171A] px-3 py-2 font-mono text-sm outline-none focus:border-[#FF6A00]" />
        {addr && (
          <div className="mt-6">
            <p className="label mb-3">Предпросмотр</p>
            <img src={badgeUrl} alt="server status" width={190} height={30} className="rounded" />
          </div>
        )}
      </div>
      {snippets.length > 0 && (
        <div className="mt-6 space-y-4">
          {snippets.map((s) => (
            <div key={s.key} className="rounded-lg border border-white/10 bg-[#121214] p-5">
              <div className="mb-3 flex items-center justify-between"><p className="label">{s.label}</p><button onClick={() => copy(s.key, s.code)} className="rounded-md bg-[#FF6A00] px-3 py-1 text-xs font-bold text-black hover:bg-[#FF8A3D]">{copied === s.key ? "Скопировано" : "Копировать"}</button></div>
              <pre className="overflow-auto rounded-md bg-[#121214] p-4 font-mono text-xs text-white">{s.code}</pre>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}