import Link from "next/link";
import { ArrowLeft, MonitorSmartphone } from "lucide-react";
export const metadata = { title: "Виджеты - GAMEPORT", description: "Виджеты онлайна и статуса сервера для твоего сайта или Discord." };
const SNIPPET = `<script
  src="https://gameport.ru/widgets/status.js"
  data-server="SERVER_ID"
  data-theme="forest"
  async>
</script>
<div id="gp-status"></div>`;
export default function WidgetsDocsPage() {
  return (
    <div className="mx-auto max-w-3xl px-6 py-12">
      <Link href="/docs/api" className="label mb-8 inline-flex items-center gap-2 hover:text-[#0E2A1F]">
        <ArrowLeft className="h-4 w-4" /> Документация API
      </Link>
      <div className="hairline mb-8 pb-4">
        <p className="label mb-2 flex items-center gap-2"><MonitorSmartphone className="h-4 w-4 text-[#B45309]" /> Интеграции / сайт и Discord</p>
        <h1 className="font-display text-5xl font-bold">Виджеты</h1>
        <p className="mt-3 text-sm text-[#6B7268]">Живой статус сервера на любом сайте: онлайн, карта, следующий вайп. Один скрипт — ноль зависимостей.</p>
      </div>
      <div className="space-y-6">
        <section className="card-shadow rounded-xl border border-[#161A17]/10 bg-white p-6">
          <h2 className="font-display text-2xl font-bold">Быстрый старт</h2>
          <p className="mt-2 text-sm text-[#6B7268]">Вставь на страницу, замени SERVER_ID на ID сервера из мониторинга:</p>
          <pre className="mt-4 overflow-x-auto rounded-lg bg-[#0E2A1F] p-4 font-mono text-xs leading-relaxed text-[#F2F1EA]">{SNIPPET}</pre>
        </section>
        <section className="card-shadow rounded-xl border border-[#161A17]/10 bg-white p-6">
          <h2 className="font-display text-2xl font-bold">Параметры</h2>
          <ul className="mt-4 space-y-2 text-sm">
            {[
              ["data-server", "ID сервера (виден в URL страницы сервера)"],
              ["data-theme", "forest (тёмная) или paper (светлая)"],
              ["data-lang", "ru или en"],
              ["data-compact", "true — однострочная строка статуса"],
            ].map(([k, v]) => (
              <li key={k} className="flex gap-3 border-b border-[#161A17]/8 pb-2 last:border-0">
                <code className="shrink-0 font-mono text-xs font-bold text-[#0E2A1F]">{k}</code>
                <span className="text-[#6B7268]">{v}</span>
              </li>
            ))}
          </ul>
        </section>
        <section className="card-shadow rounded-xl border border-[#161A17]/10 bg-white p-6">
          <h2 className="font-display text-2xl font-bold">Discord-бот</h2>
          <p className="mt-2 text-sm leading-relaxed text-[#6B7268]">
            Бот публикует статус в канал каждые 5 минут и пингует роль при падении сервера. Добавление — из кабинета владельца, раздел «Интеграции».
          </p>
          <p className="label mt-4">бот запускается вместе с воркером мониторинга — отдельный хостинг не нужен</p>
        </section>
      </div>
    </div>
  );
}
