import Link from "next/link";
const COLS: Array<[string, Array<[string, string]>]> = [
  ["Портал", [["Игры", "/games"], ["Мониторинг", "/servers"], ["Проекты", "/projects"], ["Розыгрыши", "/giveaways"]]],
  ["Владельцам", [["Добавить сервер", "/dashboard/projects"], ["Автодонат", "/dashboard/shop"], ["API v1.1", "/docs/api"], ["Утилиты", "/tools"]]],
  ["Юридическое", [["Правила", "/rules"], ["Оферта", "/terms"], ["Конфиденциальность", "/privacy"], ["Тикеты", "/dashboard/tickets"]]],
];
export default function SiteFooter() {
  return (
    <footer className="bg-[#0E2A1F] text-[#F2F1EA]">
      <div className="mx-auto grid max-w-[1400px] grid-cols-1 gap-10 px-6 py-14 md:grid-cols-4">
        <div>
          <p className="font-display text-lg font-bold">
            GAME<span className="text-[#C9F24D]">PORT</span>
          </p>
          <p className="mt-3 text-sm text-[#F2F1EA]/50">
            Мониторинг и сообщество игровых серверов. Проверенные сигналы - без шума.
          </p>
        </div>
        {COLS.map(([title, links]) => (
          <div key={title}>
            <p className="label mb-4 text-[#C9F24D]">{title}</p>
            <ul className="space-y-2">
              {links.map(([label, href]) => (
                <li key={href}>
                  <Link href={href} className="text-sm text-[#F2F1EA]/70 hover:text-[#F2F1EA]">
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="border-t border-white/10">
        <div className="mx-auto flex max-w-[1400px] flex-wrap items-center justify-between gap-4 px-6 py-6 text-xs text-[#F2F1EA]/40">
          <span>© 2026 GAMEPORT. Все сигналы проверены.</span>
          <span className="label">RU / 55°45' МСК</span>
        </div>
      </div>
    </footer>
  );
}