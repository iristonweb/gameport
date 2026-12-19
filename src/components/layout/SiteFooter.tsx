import Link from "next/link";
export default function SiteFooter() {
  return (
    <footer className="border-t border-white/10 bg-[#0A0A0B]">
      <div className="mx-auto grid max-w-[1400px] gap-8 px-6 py-12 md:grid-cols-4">
        <div>
          <p className="font-display text-xl font-black text-white">GAME<span className="text-[#FF6A00]">PORT</span></p>
          <p className="mt-3 text-sm text-[#9AA3AF]">Мониторинг survival-серверов, автодонат и сообщество. Мониторинг 24/7: каждый сервер проверяется по кругу.</p>
        </div>
        <div><p className="label mb-3">Портал</p><div className="space-y-2 text-sm text-[#9AA3AF]"><Link className="block hover:text-[#FF6A00]" href="/servers">Мониторинг</Link><Link className="block hover:text-[#FF6A00]" href="/games">Игры</Link><Link className="block hover:text-[#FF6A00]" href="/giveaways">Розыгрыши</Link><Link className="block hover:text-[#FF6A00]" href="/dashboard/add-server">Добавить сервер</Link><Link className="block hover:text-[#FF6A00]" href="/wipes">Вайпы</Link></div></div>
        <div><p className="label mb-3">Разработчикам</p><div className="space-y-2 text-sm text-[#9AA3AF]"><Link className="block hover:text-[#FF6A00]" href="/docs/api">API v1.1</Link><Link className="block hover:text-[#FF6A00]" href="/docs#widgets">Виджеты</Link><Link className="block hover:text-[#FF6A00]" href="/docs#plugins">Плагины</Link></div></div>
        <div><p className="label mb-3">Правовое</p><div className="space-y-2 text-sm text-[#9AA3AF]"><Link className="block hover:text-[#FF6A00]" href="/terms">Условия</Link><Link className="block hover:text-[#FF6A00]" href="/privacy">Конфиденциальность</Link><Link className="block hover:text-[#FF6A00]" href="/rules">Правила</Link></div></div>
      </div>
      <div className="border-t border-white/10 px-6 py-4 text-center text-xs text-[#6B7280]">GAMEPORT · данные серверов обновляются автоматически по кругу · не аффилирован с Valve / Facepunch / Bohemia Interactive</div>
    </footer>
  );
}