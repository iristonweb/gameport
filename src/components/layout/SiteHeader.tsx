import Link from "next/link";
import { Radio, ArrowRight } from "lucide-react";
const NAV: Array<[string, string]> = [
  ["Обзор", "/"],
  ["Игры", "/games"],
  ["Мониторинг", "/servers"],
  ["Розыгрыши", "/giveaways"],
  ["Для владельцев", "/dashboard"],
];
export default function SiteHeader() {
  return (
    <header className="sticky top-0 z-50 bg-[#0E2A1F] text-[#F2F1EA]">
      <div className="mx-auto flex h-16 max-w-[1400px] items-center justify-between gap-6 px-6">
        <Link href="/" className="flex items-center gap-3">
          <span className="grid h-9 w-9 place-items-center rounded-md bg-[#C9F24D] text-[#0E2A1F]">
            <Radio className="h-5 w-5" />
          </span>
          <span className="font-display text-xl font-bold tracking-wide">
            GAME<span className="text-[#C9F24D]">PORT</span>
          </span>
        </Link>
        <nav className="hidden items-center gap-1 md:flex">
          {NAV.map(([label, href]) => (
            <Link
              key={href}
              href={href}
              className="rounded-md px-3 py-2 text-sm font-medium text-[#F2F1EA]/70 transition-colors hover:bg-white/5 hover:text-[#F2F1EA]"
            >
              {label}
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-4">
          <span className="hidden items-center gap-2 text-xs text-[#F2F1EA]/60 lg:flex">
            <span className="h-1.5 w-1.5 rounded-full bg-[#C9F24D]" />
            СРЕДА · ДОСТУПНА
          </span>
          <Link
            href="/dashboard"
            className="flex items-center gap-2 rounded-md bg-[#F2F1EA] px-4 py-2 text-sm font-semibold text-[#0E2A1F] transition-colors hover:bg-[#C9F24D]"
          >
            Кабинет владельца
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    </header>
  );
}