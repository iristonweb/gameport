import Link from "next/link";
const COLS = [
  { title: "Портал", links: [
    { label: "Игры", href: "/games" },
    { label: "Мониторинг", href: "/servers" },
    { label: "Проекты", href: "/projects" },
    { label: "Розыгрыши", href: "/giveaways" },
    { label: "Промокоды", href: "/promocodes" },
  ]},
  { title: "Владельцам", links: [
    { label: "Добавить сервер", href: "/dashboard/projects" },
    { label: "Автодонат", href: "/dashboard/shop" },
    { label: "API v1.1", href: "/docs/api" },
    { label: "Виджеты", href: "/docs/widgets" },
    { label: "Утилиты", href: "/tools" },
  ]},
  { title: "Контент", links: [
    { label: "Блог", href: "/blog" },
    { label: "Вайпы", href: "/wipes" },
    { label: "Документация", href: "/docs/api" },
    { label: "Тикеты", href: "/dashboard/tickets" },
  ]},
  { title: "Юридическое", links: [
    { label: "Правила", href: "/rules" },
    { label: "Оферта", href: "/terms" },
    { label: "Конфиденциальность", href: "/privacy" },
  ]},
];
export default function SiteFooter() {
  return (
    <footer className="mt-20 border-t border-[#161A17]/10 bg-[#0E2A1F] text-[#F2F1EA]">
      <div className="mx-auto grid max-w-[1400px] grid-cols-2 gap-10 px-6 py-14 md:grid-cols-4 lg:grid-cols-5">
        <div className="col-span-2 md:col-span-4 lg:col-span-1">
          <img src="/logo.jpg" alt="GAMEPORT" className="mb-3 h-9 w-9 object-contain mix-blend-screen" /><p className="font-display text-lg font-bold">
            GAME<span className="text-[#C9F24D]">PORT</span>
          </p>
          <p className="mt-3 text-sm text-[#F2F1EA]/50">
            Мониторинг и сообщество игровых серверов. Проверенные сигналы - без шума.
          </p>
          <div className="mt-6 flex gap-3">
            {["TG", "VK", "DS"].map((s) => (
              <a key={s} href="#" className="grid h-8 w-8 place-items-center rounded-md border border-white/10 text-xs font-bold hover:bg-white/5">{s}</a>
            ))}
          </div>
        </div>
        {COLS.map((col) => (
          <div key={col.title}>
            <p className="label mb-4 text-[#C9F24D]">{col.title}</p>
            <ul className="space-y-2">
              {col.links.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} className="text-sm text-[#F2F1EA]/60 transition-colors hover:text-[#F2F1EA]">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="border-t border-white/5">
        <div className="mx-auto flex max-w-[1400px] flex-wrap items-center justify-between gap-4 px-6 py-6 text-xs text-[#F2F1EA]/40">
          <span>© 2026 GAMEPORT. Все сигналы проверены.</span>
          <span className="label">RU / 55°45' МСК</span>
        </div>
      </div>
    </footer>
  );
}