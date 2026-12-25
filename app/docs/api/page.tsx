import Link from "next/link";
import { ArrowLeft } from "lucide-react";
export const metadata = {
  title: "API v1.1 - GAMEPORT",
  description: "Справочник REST API GAMEPORT v1.1: мониторинг серверов, каталог игр, поиск, автодонат, кошельки, claim и бейджи.",
};
export const dynamic = "force-static";
const endpoints = [
  { method: "GET", path: "/api/v1.1/health", auth: false, desc: "Проверка доступности сервиса и версии API." },
  { method: "GET", path: "/api/v1.1/games", auth: false, desc: "Каталог игр с агрегатами: серверы, онлайн, игроки, обложки, жанры." },
  { method: "GET", path: "/api/v1.1/server/catalog", auth: false, desc: "Витрина серверов: топ по играм, VIP, баннеры, рейтинг, флаг suspect." },
  { method: "GET", path: "/api/v1.1/server/status", auth: false, desc: "Статус сервера по адресу и порту через кэш A2S-мониторинга." },
  { method: "GET", path: "/api/v1.1/search", auth: false, desc: "Поиск по играм и серверам. Используется в Ctrl+K и умном поиске." },
  { method: "GET", path: "/api/v1.1/server/badge", auth: false, desc: "Бейдж/оверлей сервера для встраивания на сайты проектов и ботов." },
  { method: "GET", path: "/api/v1.1/shop/products", auth: false, desc: "Публичный каталог автодонат-позиций." },
  { method: "GET", path: "/api/v1.1/shop/[serverId]/products", auth: false, desc: "Магазин конкретного сервера, если владелец настроил товары." },
  { method: "POST", path: "/api/v1.1/shop/checkout", auth: true, desc: "Создание платёжной сессии. Требует сессию пользователя и валидный Zod-body." },
  { method: "GET", path: "/api/v1.1/wallet", auth: true, desc: "Баланс, кредиты, история операций пользователя." },
  { method: "POST", path: "/api/v1.1/server/claim/start", auth: true, desc: "Начало подтверждения владения сервером." },
  { method: "GET", path: "/api/v1.1/server/claims", auth: true, desc: "Список claim-заявок пользователя." },
  { method: "GET", path: "/api/v1.1/server/apikeys", auth: true, desc: "API-ключи владельца сервера для интеграций." },
  { method: "POST", path: "/api/v1.1/promo/apply", auth: true, desc: "Применение промокода к заказу/подписке." },
  { method: "GET", path: "/api/v1.1/me", auth: true, desc: "Текущий профиль пользователя, тариф, баланс, социальные связи." },
  { method: "GET", path: "/api/v1.1/activity", auth: false, desc: "Живая лента последних голосов для главной и виджетов." },
  { method: "GET", path: "/api/v1.1/wipes/upcoming", auth: false, desc: "Ближайшие вайпы серверов для тизеров, ботов и календаря." },
  { method: "GET", path: "/api/v1.1/me/achievements", auth: true, desc: "Прогресс достижений игрока: редкость, цель, XP-награда." },
  { method: "GET", path: "/api/v1.1/me/streaks", auth: true, desc: "Текущая серия, рекорд, XP, монеты, freeze и дневные челленджи." },
  { method: "POST", path: "/api/v1.1/me/streaks/freeze", auth: true, desc: "Покупка freeze за кредиты: защита серии от одного пропуска дня." },
];
const serverFields = [
  ["id", "UUID сервера в GAMEPORT."],
  ["name", "Название сервера из A2S/Steam."],
  ["address", "IP или домен сервера."],
  ["port", "Игровой порт."],
  ["game_name", "Название игры."],
  ["players", "Текущий онлайн. Для suspect-серверов не используется в честной статистике."],
  ["max_players", "Максимум игроков."],
  ["map", "Текущая карта."],
  ["mode", "Режим/модификация."],
  ["votes", "Голоса на GAMEPORT."],
  ["rating", "Честный рейтинг активности."],
  ["vip", "VIP-статус в каталоге."],
  ["suspect", "Признак аномального онлайна / возможного бот-фарма."],
];
const errors = [
  ["400 INVALID_BODY", "Тело запроса не прошло Zod-валидацию."],
  ["401 UNAUTHORIZED", "Требуется сессия пользователя."],
  ["403 FORBIDDEN", "Недостаточно прав, например не admin для /api/admin/*."],
  ["404 NOT_FOUND", "Ресурс или сервер не найден."],
  ["409 CONFLICT", "Дубликат, например slug проекта уже занят."],
  ["429 RATE_LIMITED", "Превышен лимит запросов по IP или пользователю."],
  ["503 DB_UNAVAILABLE", "База временно недоступна. Клиент должен retry с Retry-After."],
  ["402 INSUFFICIENT_CREDITS", "Недостаточно кредитов для покупки freeze или товара."],
  ["405 METHOD_NOT_ALLOWED", "Метод не поддерживается маршрутом (например GET вместо POST)."],
];
export default function DocsApiPage() {
  return (
    <main className="min-h-screen bg-[#0A0A0B] text-white">
      <div className="mx-auto max-w-[1100px] px-4 py-10 sm:px-6">
        <Link href="/docs" className="label mb-6 inline-flex items-center gap-2 text-[#9AA3AF] transition hover:text-[#FF6A00]">
          <ArrowLeft className="h-4 w-4" /> К документации
        </Link>
        <div className="border-b border-white/10 pb-8">
          <p className="label mb-2 text-[#FF6A00]">REST API</p>
          <h1 className="font-display text-4xl font-black md:text-5xl">GAMEPORT API v1.1</h1>
          <p className="mt-4 max-w-3xl text-sm leading-relaxed text-[#9AA3AF]">
            API v1.1 предназначен для интеграций мониторинга, сайтов проектов, Discord/Telegram-ботов,
            автодоната и личных кабинетов. Публичные read-эндпоинты не требуют авторизации,
            пользовательские и админские операции защищены сессией, Zod-валидацией и rate limiting.
          </p>
        </div>
        <section className="mt-10">
          <h2 className="font-display text-2xl font-black">Базовый URL</h2>
          <div className="mt-4 rounded-xl border border-white/10 bg-[#121214] p-5">
            <p className="label mb-2 text-[#FF6A00]">Production</p>
            <pre className="overflow-x-auto rounded-lg bg-[#121214] p-4 font-mono text-sm text-[#C7CDD6]">
              <code>https://gameport-tau.vercel.app</code>
            </pre>
          </div>
        </section>
        <section className="mt-10">
          <h2 className="font-display text-2xl font-black">Эндпоинты</h2>
          <div className="mt-5 overflow-x-auto rounded-xl border border-white/10 bg-[#121214]">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-white/10 text-left label">
                  <th className="px-4 py-3">Метод</th>
                  <th className="px-4 py-3">Путь</th>
                  <th className="px-4 py-3">Auth</th>
                  <th className="px-4 py-3">Назначение</th>
                </tr>
              </thead>
              <tbody>
                {endpoints.map((e) => (
                  <tr key={e.method + e.path} className="border-b border-white/5 hover:bg-white/5">
                    <td className="px-4 py-3 font-mono text-[#FF6A00]">{e.method}</td>
                    <td className="px-4 py-3 font-mono text-white">{e.path}</td>
                    <td className="px-4 py-3 text-[#9AA3AF]">{e.auth ? "сессия" : "публично"}</td>
                    <td className="px-4 py-3 text-[#9AA3AF]">{e.desc}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
        <section className="mt-12 border-t border-white/10 pt-10">
          <h2 className="font-display text-2xl font-black">Примеры запросов</h2>
          <div className="mt-5 grid gap-4 lg:grid-cols-2">
            <div className="rounded-xl border border-white/10 bg-[#121214] p-5">
              <p className="label mb-3 text-[#FF6A00]">Health</p>
              <pre className="overflow-x-auto rounded-lg bg-[#121214] p-4 font-mono text-xs text-[#C7CDD6]">
                <code>{'curl -s https://gameport-tau.vercel.app/api/v1.1/health'}</code>
              </pre>
            </div>
            <div className="rounded-xl border border-white/10 bg-[#121214] p-5">
              <p className="label mb-3 text-[#FF6A00]">Каталог серверов</p>
              <pre className="overflow-x-auto rounded-lg bg-[#121214] p-4 font-mono text-xs text-[#C7CDD6]">
                <code>{'curl -s "https://gameport-tau.vercel.app/api/v1.1/server/catalog?limit=100"'}</code>
              </pre>
            </div>
            <div className="rounded-xl border border-white/10 bg-[#121214] p-5">
              <p className="label mb-3 text-[#FF6A00]">Поиск</p>
              <pre className="overflow-x-auto rounded-lg bg-[#121214] p-4 font-mono text-xs text-[#C7CDD6]">
                <code>{'curl -s "https://gameport-tau.vercel.app/api/v1.1/search?q=rust"'}</code>
              </pre>
            </div>
            <div className="rounded-xl border border-white/10 bg-[#121214] p-5">
              <p className="label mb-3 text-[#FF6A00]">Статус сервера</p>
              <pre className="overflow-x-auto rounded-lg bg-[#121214] p-4 font-mono text-xs text-[#C7CDD6]">
                <code>{'curl -s "https://gameport-tau.vercel.app/api/v1.1/server/status?addr=145.239.10.10:28015"'}</code>
              </pre>
            </div>
          </div>
                    <div className="rounded-xl border border-white/10 bg-[#121214] p-5">
              <p className="label mb-3 text-[#FF6A00]">Живая лента</p>
              <pre className="overflow-x-auto rounded-lg bg-[#121214] p-4 font-mono text-xs text-[#C7CDD6]">
                <code>{'curl -s https://gameport-tau.vercel.app/api/v1.1/activity'}</code>
              </pre>
            </div>
            <div className="rounded-xl border border-white/10 bg-[#121214] p-5">
              <p className="label mb-3 text-[#FF6A00]">Ближайшие вайпы</p>
              <pre className="overflow-x-auto rounded-lg bg-[#121214] p-4 font-mono text-xs text-[#C7CDD6]">
                <code>{'curl -s https://gameport-tau.vercel.app/api/v1.1/wipes/upcoming'}</code>
              </pre>
            </div>
            <div className="rounded-xl border border-white/10 bg-[#121214] p-5">
              <p className="label mb-3 text-[#FF6A00]">Достижения (сессия)</p>
              <pre className="overflow-x-auto rounded-lg bg-[#121214] p-4 font-mono text-xs text-[#C7CDD6]">
                <code>{'curl -s -b cookies.txt https://gameport-tau.vercel.app/api/v1.1/me/achievements'}</code>
              </pre>
            </div>
            <div className="rounded-xl border border-white/10 bg-[#121214] p-5">
              <p className="label mb-3 text-[#FF6A00]">Стрик и freeze (сессия)</p>
              <pre className="overflow-x-auto rounded-lg bg-[#121214] p-4 font-mono text-xs text-[#C7CDD6]">
                <code>{'curl -s -b cookies.txt https://gameport-tau.vercel.app/api/v1.1/me/streaks'}</code>
              </pre>
            </div>
</section>
        <section className="mt-12 border-t border-white/10 pt-10">
          <h2 className="font-display text-2xl font-black">Поля сервера</h2>
          <p className="mt-2 text-sm text-[#9AA3AF]">
            В каталоге и поиске сервер возвращается объект с полем <span className="font-mono text-white">suspect</span>.
            Оно означает, что онлайн выглядит аномально и не должен учитываться в честной статистике.
          </p>
          <div className="mt-5 overflow-x-auto rounded-xl border border-white/10 bg-[#121214]">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-white/10 text-left label">
                  <th className="px-4 py-3">Поле</th>
                  <th className="px-4 py-3">Описание</th>
                </tr>
              </thead>
              <tbody>
                {serverFields.map(([k, v]) => (
                  <tr key={k} className="border-b border-white/5 hover:bg-white/5">
                    <td className="px-4 py-3 font-mono text-[#FF6A00]">{k}</td>
                    <td className="px-4 py-3 text-[#9AA3AF]">{v}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
        <section className="mt-12 border-t border-white/10 pt-10">
          <h2 className="font-display text-2xl font-black">Ошибки</h2>
          <div className="mt-5 overflow-x-auto rounded-xl border border-white/10 bg-[#121214]">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-white/10 text-left label">
                  <th className="px-4 py-3">Код</th>
                  <th className="px-4 py-3">Смысл</th>
                </tr>
              </thead>
              <tbody>
                {errors.map(([k, v]) => (
                  <tr key={k} className="border-b border-white/5 hover:bg-white/5">
                    <td className="px-4 py-3 font-mono text-[#FF4D4D]">{k}</td>
                    <td className="px-4 py-3 text-[#9AA3AF]">{v}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
        <section className="mt-12 border-t border-white/10 pt-10">
          <h2 className="font-display text-2xl font-black">Безопасность</h2>
          <div className="mt-5 grid gap-4 md:grid-cols-2">
            <div className="rounded-xl border border-white/10 bg-[#121214] p-5">
              <p className="font-display text-lg font-black">Zod</p>
              <p className="mt-2 text-sm text-[#9AA3AF]">Все POST/PATCH-тела проходят строгую схему. Неизвестные поля и неверные типы отклоняются до БД.</p>
            </div>
            <div className="rounded-xl border border-white/10 bg-[#121214] p-5">
              <p className="font-display text-lg font-black">Rate Limit</p>
              <p className="mt-2 text-sm text-[#9AA3AF]">Голоса, тикеты, checkout, claim и поисковые нагрузки имеют отдельные лимиты по IP и пользователю.</p>
            </div>
            <div className="rounded-xl border border-white/10 bg-[#121214] p-5">
              <p className="font-display text-lg font-black">HMAC</p>
              <p className="mt-2 text-sm text-[#9AA3AF]">Webhook-события и платёжные интеграции проверяются подписью для защиты от подделки.</p>
            </div>
            <div className="rounded-xl border border-white/10 bg-[#121214] p-5">
              <p className="font-display text-lg font-black">Anti-bot fairness</p>
              <p className="mt-2 text-sm text-[#9AA3AF]">Серверы с признаками бот-фарма помечаются suspect и не влияют на headline/rating.</p>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}