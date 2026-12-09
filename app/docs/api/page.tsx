import TryIt from "@/components/docs/TryIt";
export const metadata = { title: "API v1.1 - GAMEPORT" };
const CURL = "curl \"https://gameport.ru/api/v1.1/server/status?addr=1.2.3.4:27015\"\n\n# response\n{\n  \"name\": \"My Server\", \"online\": true,\n  \"players\": 42, \"maxPlayers\": 100,\n  \"map\": \"Chernarus\", \"pingMs\": 38\n}";
const LUA = "local http = require(\"socket.http\")\nlocal body = http.request(\"https://gameport.ru/api/v1.1/server/status?addr=\" .. addr)\nprint(body)";
const CSHARP = "using (var wc = new System.Net.WebClient()) {\n    var json = wc.DownloadString(\n        \"https://gameport.ru/api/v1.1/server/status?addr=\" + addr);\n    Puts(json);\n}";
const EMBED = "<img src=\"https://gameport.ru/api/v1.1/server/badge?addr=1.2.3.4:27015\"\n     alt=\"status\" width=\"190\" height=\"30\" />";
export default function ApiDocs() {
  return (
    <div className="mx-auto max-w-[1000px] px-6 py-12">
      <p className="label mb-2">Разработчикам</p>
      <h1 className="font-display text-5xl font-bold">API v1.1</h1>
      <p className="mt-3 text-sm text-[#6B7268]">Публичный REST для статуса и виджетов. Без ключа, 60 запросов/мин на IP. Данные обновляются каждые 5 минут.</p>
      <div className="mt-8"><TryIt /></div>
      <div className="mt-8 space-y-4">
        <div className="rounded-lg border border-[#161A17]/10 bg-white p-5"><div className="flex items-center gap-3"><span className="rounded bg-[#C9F24D] px-2 py-0.5 font-mono text-xs font-bold text-[#0E2A1F]">GET</span><code className="font-mono text-sm font-semibold">/api/v1.1/server/status</code></div><p className="mt-2 text-sm text-[#6B7268]">Онлайн, игроки, карта, пинг, голоса. Параметры: addr=ip:port или id=uuid.</p></div>
        <div className="rounded-lg border border-[#161A17]/10 bg-white p-5"><div className="flex items-center gap-3"><span className="rounded bg-[#C9F24D] px-2 py-0.5 font-mono text-xs font-bold text-[#0E2A1F]">GET</span><code className="font-mono text-sm font-semibold">/api/v1.1/server/badge</code></div><p className="mt-2 text-sm text-[#6B7268]">SVG-виджет статуса. Те же параметры. Генератор кода - в разделе Виджеты.</p></div>
      </div>
      <div className="mt-8 grid gap-6 md:grid-cols-2">
        <Code title="cURL" code={CURL} /><Code title="Встраивание" code={EMBED} /><Code title="Lua" code={LUA} /><Code title="C# (Oxide/uMod)" code={CSHARP} />
      </div>
      <div className="mt-8 rounded-lg border border-dashed border-[#161A17]/20 p-6"><p className="label mb-2">Следующая фаза</p><p className="text-sm text-[#6B7268]">POST /server/heartbeat (push для игр без A2S), GET /server/votes/check (плагин-награды), /shop/* (автодонат RCON). Нужны API-ключ и подтверждение владения.</p></div>
    </div>
  );
}
function Code({ title, code }: { title: string; code: string }) {
  return <div className="rounded-lg border border-[#161A17]/10 bg-white p-5"><p className="label mb-3">{title}</p><pre className="overflow-auto rounded-md bg-[#0E2A1F] p-4 font-mono text-xs leading-relaxed text-[#F2F1EA]">{code}</pre></div>;
}