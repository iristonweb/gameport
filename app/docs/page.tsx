import Link from "next/link";
export const metadata = {
  title: "Документация - GAMEPORT",
  description: "REST API v1.1, виджеты, плагины, безопасность, лимиты и интеграции GAMEPORT.",
};
export const dynamic = "force-static";
const endpoints = [
  { method: "GET", path: "/api/v1.1/health", desc: "Статус сервиса, версия, время ответа." },
  { method: "GET", path: "/api/v1.1/games", desc: "Каталог игр с серверами, обложками и агрегатами." },
  { method: "GET", path: "/api/v1.1/server/catalog", desc: "Витрина серверов: топ по играм, онлайн, рейтинг, VIP, бот-фильтры." },
  { method: "GET", path: "/api/v1.1/server/status", desc: "Статус конкретного сервера по адресу и порту." },
  { method: "GET", path: "/api/v1.1/search", desc: "Умный поиск по играм и серверам, используется в Ctrl+K." },
  { method: "GET", path: "/api/v1.1/shop/products", desc: "Каталог автодонат-позиций." },
  { method: "POST", path: "/api/v1.1/shop/checkout", desc: "Создание платёжной сессии." },
  { method: "GET", path: "/api/v1.1/wallet", desc: "Баланс, кредиты, история операций пользователя." },
  { method: "POST", path: "/api/v1.1/server/claim/start", desc: "Начало подтверждения владения сервером." },
  { method: "GET", path: "/api/v1.1/server/badge", desc: "Бейдж/оверлей для встраивания на сайт проекта." },
];
export default function DocsPage() {
  return (
    <main className="min-h-screen bg-[#0A0A0B] text-white">
      <div className="mx-auto max-w-[1100px] px-4 py-10 sm:px-6">
        <div className="border-b border-white/10 pb-8">
          <p className="label mb-2 text-[#FF6A00]">Документация</p>
          <h1 className="font-display text-4xl font-black md:text-5xl">GAMEPORT Platform Docs</h1>
          <p className="mt-4 max-w-3xl text-sm leading-relaxed text-[#9AA3AF]">
            GAMEPORT предоставляет публичный REST API v1.1 для мониторинга серверов, каталога игр, поиска, автодоната,
            бейджей и интеграций. Ниже - базовые эндпоинты, правила безопасности и готовые примеры.
          </p>
          <div className="mt-6 flex flex-wrap gap-2">
            <a href="#api" className="rounded-md bg-[#FF6A00] px-4 py-2 text-sm font-bold text-black transition hover:bg-[#FF8A3D]">API v1.1</a>
            <a href="#widgets" className="rounded-md border border-white/10 bg-white/5 px-4 py-2 text-sm font-bold text-[#9AA3AF] transition hover:text-white">Виджеты</a>
            <a href="#plugins" className="rounded-md border border-white/10 bg-white/5 px-4 py-2 text-sm font-bold text-[#9AA3AF] transition hover:text-white">Плагины</a>
            <a href="#security" className="rounded-md border border-white/10 bg-white/5 px-4 py-2 text-sm font-bold text-[#9AA3AF] transition hover:text-white">Безопасность</a>
            <Link href="/docs/api" className="rounded-md border border-[#FF6A00]/30 bg-[#FF6A00]/10 px-4 py-2 text-sm font-bold text-[#FF6A00] transition hover:bg-[#FF6A00]/20">Полная справка API</Link>
          </div>
        </div>
        <section id="api" className="mt-10">
          <h2 className="font-display text-2xl font-black">REST API v1.1</h2>
          <p className="mt-2 text-sm text-[#9AA3AF]">Базовый URL: <span className="font-mono text-white">https://gameport-tau.vercel.app</span></p>
          <div className="mt-5 overflow-x-auto rounded-xl border border-white/10 bg-[#121214]">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-white/10 text-left label">
                  <th className="px-4 py-3">Метод</th>
                  <th className="px-4 py-3">Путь</th>
                  <th className="px-4 py-3">Назначение</th>
                </tr>
              </thead>
              <tbody>
                {endpoints.map((e) => (
                  <tr key={e.method + e.path} className="border-b border-white/5 hover:bg-white/5">
                    <td className="px-4 py-3 font-mono text-[#FF6A00]">{e.method}</td>
                    <td className="px-4 py-3 font-mono text-white">{e.path}</td>
                    <td className="px-4 py-3 text-[#9AA3AF]">{e.desc}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mt-6 rounded-xl border border-white/10 bg-[#121214] p-5">
            <p className="label mb-3 text-[#FF6A00]">Пример: проверка статуса</p>
            <pre className="overflow-x-auto rounded-lg bg-[#0D1110] p-4 font-mono text-xs text-[#C7CDD6]">
              <code>{'curl -s https://gameport-tau.vercel.app/api/v1.1/health'}</code>
            </pre>
            <pre className="mt-3 overflow-x-auto rounded-lg bg-[#0D1110] p-4 font-mono text-xs text-[#C7CDD6]">
              <code>{'{ "ok": true, "version": "v1.1", "time": "..." }'}</code>
            </pre>
          </div>
        </section>
        <section id="widgets" className="mt-12 border-t border-white/10 pt-10">
          <h2 className="font-display text-2xl font-black">Виджеты и Steam Overlay</h2>
          <p className="mt-2 text-sm text-[#9AA3AF]">
            Бейдж сервера используется для встраивания статуса на сайты проектов, Discord-лендинги и оверлей-страницы.
            Эндпоинт отдаёт компактный JSON/HTML-фрагмент с названием, онлайном, картой и статусом.
          </p>
          <div className="mt-5 rounded-xl border border-white/10 bg-[#121214] p-5">
            <p className="label mb-3 text-[#FF6A00]">Пример запроса бейджа</p>
            <pre className="overflow-x-auto rounded-lg bg-[#0D1110] p-4 font-mono text-xs text-[#C7CDD6]">
              <code>{'GET /api/v1.1/server/badge?address=145.239.10.10&port=28015'}</code>
            </pre>
          </div>
          <div className="mt-5 grid gap-4 md:grid-cols-2">
            <div className="rounded-xl border border-white/10 bg-[#121214] p-5">
              <p className="font-display text-lg font-black">Для сайтов проектов</p>
              <p className="mt-2 text-sm text-[#9AA3AF]">Встраивай статус сервера через iframe или fetch + рендер в UI. Данные берутся из кэша мониторинга и обновляются по кругу A2S.</p>
            </div>
            <div className="rounded-xl border border-white/10 bg-[#121214] p-5">
              <p className="font-display text-lg font-black">Для Discord/Telegram</p>
              <p className="mt-2 text-sm text-[#9AA3AF]">Используй JSON-ответ для ботов: название, карта, игроки, онлайн, VIP, подозрение на бот-фарм.</p>
            </div>
          </div>
        </section>
        <section id="plugins" className="mt-12 border-t border-white/10 pt-10">
          <h2 className="font-display text-2xl font-black">Плагины и серверные интеграции</h2>
          <p className="mt-2 text-sm text-[#9AA3AF]">
            GAMEPORT опрашивает серверы по A2S и поддерживает интеграции через RCON/steam://connect для владельцев, прошедших подтверждение.
            Плагины на стороне сервера могут отправлять события в API проекта, а витрина GAMEPORT отображает их как часть карточки.
          </p>
          <div className="mt-5 rounded-xl border border-white/10 bg-[#121214] p-5">
            <p className="label mb-3 text-[#FF6A00]">Сценарий подключения</p>
            <ol className="list-decimal space-y-2 pl-5 text-sm text-[#C7CDD6]">
              <li>Владелец добавляет сервер через кабинет или <span className="font-mono text-white">/api/v1.1/server/add</span>.</li>
              <li>GAMEPORT проверяет доступность по A2S и фиксирует базовые метрики.</li>
              <li>Владелец проходит claim: подтверждение через токен/RCON/Steam-параметры.</li>
              <li>После модерации сервер получает VIP/медиа/автодонат и попадает в каталог.</li>
            </ol>
          </div>
        </section>
        <section id="security" className="mt-12 border-t border-white/10 pt-10">
          <h2 className="font-display text-2xl font-black">Безопасность и лимиты</h2>
          <div className="mt-5 grid gap-4 md:grid-cols-2">
            <div className="rounded-xl border border-white/10 bg-[#121214] p-5">
              <p className="font-display text-lg font-black">Rate Limiting</p>
              <p className="mt-2 text-sm text-[#9AA3AF]">Публичные эндпоинты ограничены по IP и пользователю. Голоса, тикеты, checkout и claim имеют отдельные лимиты.</p>
            </div>
            <div className="rounded-xl border border-white/10 bg-[#121214] p-5">
              <p className="font-display text-lg font-black">HMAC-подписи</p>
              <p className="mt-2 text-sm text-[#9AA3AF]">Webhook-события и серверные интеграции проверяются подписью, чтобы исключить подделку платежей и статусов.</p>
            </div>
            <div className="rounded-xl border border-white/10 bg-[#121214] p-5">
              <p className="font-display text-lg font-black">Zod-валидация</p>
              <p className="mt-2 text-sm text-[#9AA3AF]">Все тела запросов проходят строгую схему. Неизвестные поля и неверные типы отклоняются до обращения к БД.</p>
            </div>
            <div className="rounded-xl border border-white/10 bg-[#121214] p-5">
              <p className="font-display text-lg font-black">Anti-bot fairness</p>
              <p className="mt-2 text-sm text-[#9AA3AF]">Серверы с аномальным онлайном помечаются <span className="font-mono text-white">players_suspect</span> и не влияют на headline/rating.</p>
            </div>
          </div>
        </section>
        <section className="mt-12 border-t border-white/10 pt-10">
          <h2 className="font-display text-2xl font-black">Быстрые ссылки</h2>
          <div className="mt-5 flex flex-wrap gap-2">
            <Link href="/docs/api" className="rounded-md bg-[#FF6A00] px-4 py-2 text-sm font-bold text-black transition hover:bg-[#FF8A3D]">API reference</Link>
            <Link href="/servers" className="rounded-md border border-white/10 bg-white/5 px-4 py-2 text-sm font-bold text-[#9AA3AF] transition hover:text-white">Мониторинг</Link>
            <Link href="/projects" className="rounded-md border border-white/10 bg-white/5 px-4 py-2 text-sm font-bold text-[#9AA3AF] transition hover:text-white">Проекты</Link>
            <Link href="/dashboard/add-server" className="rounded-md border border-white/10 bg-white/5 px-4 py-2 text-sm font-bold text-[#9AA3AF] transition hover:text-white">Добавить сервер</Link>
            <Link href="/dashboard/tickets" className="rounded-md border border-white/10 bg-white/5 px-4 py-2 text-sm font-bold text-[#9AA3AF] transition hover:text-white">Поддержка</Link>
          </div>
        </section>
      </div>
    </main>
  );
}