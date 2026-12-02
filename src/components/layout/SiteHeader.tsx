"use client";
import { useState } from "react";
import Link from "next/link";
import { Radio, ArrowRight, Menu, X } from "lucide-react";
import CommandMenu from "@/components/cmdk/CommandMenu";
const NAV = [
  { label: "Обзор", href: "/" },
  { label: "Игры", href: "/games" },
  { label: "Мониторинг", href: "/servers" },
  { label: "Розыгрыши", href: "/giveaways" },
  { label: "Вайпы", href: "/wipes" },
  { label: "Блог", href: "/blog" },
];
export default function SiteHeader() {
  const [mobileOpen, setMobileOpen] = useState(false);
  return (
    <>
      <header className="sticky top-0 z-50 border-b border-white/5 bg-[#0E2A1F] text-[#F2F1EA]">
        <div className="mx-auto flex h-16 max-w-[1400px] items-center justify-between gap-6 px-6">
          <Link href="/" className="flex items-center gap-3">
            <span className="grid h-9 w-9 place-items-center rounded-md bg-[#C9F24D] text-[#0E2A1F]">
              <Radio className="h-5 w-5" />
            </span>
            <span className="font-display text-xl font-bold tracking-wide">
              GAME<span className="text-[#C9F24D]">PORT</span>
            </span>
          </Link>
          <nav className="hidden items-center gap-1 lg:flex">
            {NAV.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="rounded-md px-3 py-2 text-sm font-medium text-[#F2F1EA]/70 transition-colors hover:bg-white/5 hover:text-[#F2F1EA]"
              >
                {item.label}
              </Link>
            ))}
          </nav>
          <div className="flex items-center gap-3">
            <CommandMenu />
            <span className="hidden items-center gap-2 text-xs text-[#F2F1EA]/60 xl:flex">
              <span className="h-1.5 w-1.5 rounded-full bg-[#C9F24D]" />
              СРЕДА · ДОСТУПНА
            </span>
            <Link
              href="/dashboard"
              className="hidden items-center gap-2 rounded-md bg-[#F2F1EA] px-4 py-2 text-sm font-semibold text-[#0E2A1F] transition-colors hover:bg-[#C9F24D] sm:flex"
            >
              Кабинет
              <ArrowRight className="h-4 w-4" />
            </Link>
            <button
              onClick={() => setMobileOpen(!mobileOpen)}
              className="rounded-md p-2 text-[#F2F1EA]/70 hover:bg-white/5 lg:hidden"
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>
      </header>
      {mobileOpen && (
        <div className="fixed inset-0 z-40 bg-[#0E2A1F] pt-20 lg:hidden">
          <nav className="flex flex-col px-6">
            {NAV.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className="border-b border-white/5 py-4 text-lg font-medium text-[#F2F1EA]/80"
              >
                {item.label}
              </Link>
            ))}
            <Link
              href="/dashboard"
              onClick={() => setMobileOpen(false)}
              className="mt-6 rounded-md bg-[#C9F24D] px-4 py-3 text-center font-bold text-[#0E2A1F]"
            >
              Кабинет владельца →
            </Link>
          </nav>
        </div>
      )}
    </>
  );
}