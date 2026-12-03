import Link from "next/link";
import { BookOpen, KeyRound, ShieldCheck, Webhook } from "lucide-react";
export const metadata = {
  title: "API v1.1 - GAMEPORT",
  description: "REST API v1.1 для владельцев серверов: мониторинг, автодонат, виджеты. HMAC-подпись и rate limits.",
};
const ENDPOINTS = [
  { m: "GET", p: "/api/v1/server/:id", d: "Состояние сервера: онлайн, карта, игроки, следующий вайп", auth: false },
  { m: "POST", p: "/api/v1/server/vote", d: "Голос за сервер. 1 голос с IP в 12 часов, лимит 20/час", auth: false },
  { m: "POST", p: "/api/v1/server/:id/wipe", d: "Обновить дату вайпа (попадает в календарь)", auth: true },
  { m: "GET", p: "/api/v1/shop/products", d: "Каталог товаров автодоната сервера", auth: false },
  { m: "POST", p: "/api/v1/shop/order", d: "Создать заказ: выдача через RCON после вебхука оплаты", auth: true },
  { m: "POST", p: "/api/v1/webhooks/payment", d: "Вебхук провайдера платежей. Подпись HMAC-SHA256", auth: "hmac" },
  { m: "POST", p: "/api/v1/giveaways/:id/enter", d: "Участие в розыгрыше (Steam-сессия обязательна)", auth: "session" },
  { m: "POST", p: "/api/v1/tickets", d: "Создать тикет поддержки (5 в час с IP)", auth: "session" },
];
const METHOD_STYLE: Record<string, string> = {
  GET: "bg-[#C9F24D] text-[#0E2A1F]",
  POST: "bg-[#0E2A1F] text-[#F2F1EA]",
};
export default function ApiDocsPage() {
  return (
    <div className="mx-auto max-w-[1400px] px-6 py-12">
      <div className="hairline mb-10 flex items-end justify-between pb-4">
        <div>
          <p className="label mb-2 flex items-center gap-2"><BookOpen className="h-4 w-4 text-[#B45309]" /> Документация / владельцам</p>
          <h1 className="font-display text-5xl font-bold md:text-6xl">API v1.1</h1>
          <p className="mt-3 max-w-xl text-sm text-[#6B7268]">
            Программный доступ к мониторингу и автодонату. Все ответы — JSON, кодировка UTF-8, базовый URL — домен портала.
          </p>
        </div>
        <code className="label hidden rounded-md border border-[#161A17]/10 bg-white px-3 py-2 md:block">Accept: application/json</code>
      </div>
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[1fr_360px]">
        <section className="card-shadow overflow-hidden rounded-xl border border-[#161A17]/10 bg-white">
          <div className="hairline flex items-center justify-between px-5 py-4">
            <h2 className="font-display text-2xl font-bold">Эндпоинты</h2>
            <p className="label">{ENDPOINTS.length} методов</p>
          </div>
          {ENDPOINTS.map((e, i) => (
            <div key={e.p} className={`flex flex-wrap items-center gap-3 px-5 py-4 ${i !== ENDPOINTS.length - 1 ? "border-b border-[#161A17]/8" : ""}`}>
              <span className={`w-14 shrink-0 rounded px-2 py-1 text-center font-mono text-xs font-bold ${METHOD_STYLE[e.m]}`}>{e.m}</span>
              <code className="shrink-0 font-mono text-sm font-semibold">{e.p}</code>
              <p className="min-w-0 flex-1 text-sm text-[#6B7268]">{e.d}</p>
              <span className="label shrink-0">
                {e.auth === true ? "api-key" : e.auth === "hmac" ? "hmac" : e.auth === "session" ? "сессия" : "публичный"}
              </span>
            </div>
          ))}
        </section>
        <aside className="space-y-6">
          <div className="card-shadow rounded-xl border border-[#161A17]/10 bg-white p-6">
            <div className="flex items-center gap-2"><KeyRound className="h-5 w-5 text-[#0E2A1F]" /><h2 className="font-display text-xl font-bold">Аутентификация</h2></div>
            <p className="mt-3 text-sm leading-relaxed text-[#6B7268]">
              Ключи выдаются в кабинете владельца. Передавайте в заголовке:
            </p>
            <pre className="mt-3 overflow-x-auto rounded-lg bg-[#0E2A1F] p-4 font-mono text-xs leading-relaxed text-[#F2F1EA]">{`X-API-Key: gp_live_…
X-API-Timestamp: 1733232000
X-API-Signature: <hmac>`}</pre>
            <p className="label mt-3">подпись: HMAC-SHA256(secret, method+path+timestamp)</p>
          </div>
          <div className="card-shadow rounded-xl border border-[#161A17]/10 bg-white p-6">
            <div className="flex items-center gap-2"><ShieldCheck className="h-5 w-5 text-[#0E2A1F]" /><h2 className="font-display text-xl font-bold">Rate limits</h2></div>
            <ul className="mt-3 space-y-2 text-sm text-[#6B7268]">
              <li className="flex justify-between border-b border-[#161A17]/8 pb-2"><span>Публичные</span><span className="font-mono font-semibold text-[#161A17]">5/сек · 150/5мин</span></li>
              <li className="flex justify-between border-b border-[#161A17]/8 pb-2"><span>С ключом</span><span className="font-mono font-semibold text-[#161A17]">20/сек</span></li>
              <li className="flex justify-between"><span>Голоса</span><span className="font-mono font-semibold text-[#161A17]">1/12ч с IP</span></li>
            </ul>
            <p className="label mt-3">превышение → 429 + заголовок Retry-After</p>
          </div>
          <div className="card-shadow rounded-xl border border-[#161A17]/10 bg-white p-6">
            <div className="flex items-center gap-2"><Webhook className="h-5 w-5 text-[#0E2A1F]" /><h2 className="font-display text-xl font-bold">Вебхуки</h2></div>
            <p className="mt-3 text-sm leading-relaxed text-[#6B7268]">
              Платёжный провайдер шлёт уведомления на <code className="font-mono text-xs">/api/v1/webhooks/payment</code>. Проверяйте подпись заголовка <code className="font-mono text-xs">X-Signature</code> секретом <code className="font-mono text-xs">WEBHOOK_HMAC_SECRET</code> — без проверки выдача RCON-команд невозможна.
            </p>
          </div>
          <div className="rounded-xl bg-[#0E2A1F] p-6 text-[#F2F1EA]">
            <p className="label text-[#C9F24D]">Дальше</p>
            <div className="mt-3 space-y-2">
              <Link href="/docs/widgets" className="block text-sm font-semibold hover:text-[#C9F24D]">→ Виджеты онлайна для сайта</Link>
              <Link href="/docs/plugins" className="block text-sm font-semibold hover:text-[#C9F24D]">→ Плагины для серверов</Link>
              <Link href="/dashboard" className="block text-sm font-semibold hover:text-[#C9F24D]">→ Получить API-ключ в кабинете</Link>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
