"use client";
import { useState } from "react";
import Link from "next/link";
import { ArrowRight, LogOut, Menu, User, X } from "lucide-react";
import CommandMenu from "@/components/cmdk/CommandMenu";
import type { SessionUser } from "@/lib/auth/session";
const NAV = [
  { label: "Обзор", href: "/" },
  { label: "Игры", href: "/games" },
  { label: "Мониторинг", href: "/servers" },
  { label: "Розыгрыши", href: "/giveaways" },
  { label: "Вайпы", href: "/wipes" },
  { label: "Блог", href: "/blog" },
];
export default function SiteHeader({ user }: { user: SessionUser | null }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  return (
    <>
      <header className="sticky top-0 z-50 border-b border-white/5 bg-[#0E2A1F] text-[#F2F1EA]">
        <div className="mx-auto flex h-16 max-w-[1400px] items-center justify-between gap-6 px-6">
          <Link href="/" className="flex items-center gap-3">
            <span className="font-display text-xl font-bold tracking-wide text-[#F2F1EA]">GAME<span className="text-[#C9F24D]">PORT</span></span>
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
            {user ? <UserMenu user={user} /> : (
              <Link
                href="/login"
                className="hidden items-center gap-2 rounded-md bg-[#F2F1EA] px-4 py-2 text-sm font-semibold text-[#0E2A1F] transition-colors hover:bg-[#C9F24D] sm:flex"
              >
                Войти
                <ArrowRight className="h-4 w-4" />
              </Link>
            )}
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
            {user ? (
              <>
                <div className="flex items-center gap-3 border-b border-white/5 py-4">
                  <Avatar user={user} />
                  <span className="text-lg font-medium text-[#F2F1EA]/80">{user.name}</span>
                </div>
                <Link href="/dashboard" onClick={() => setMobileOpen(false)} className="border-b border-white/5 py-4 text-lg font-medium text-[#F2F1EA]/80">Кабинет</Link>
                <a href="/api/auth/logout" className="mt-6 rounded-md border border-white/15 px-4 py-3 text-center font-bold text-[#F2F1EA]/80">Выйти</a>
              </>
            ) : (
              <Link
                href="/login"
                onClick={() => setMobileOpen(false)}
                className="mt-6 rounded-md bg-[#C9F24D] px-4 py-3 text-center font-bold text-[#0E2A1F]"
              >
                Войти через Steam →
              </Link>
            )}
          </nav>
        </div>
      )}
    </>
  );
}
function UserMenu({ user }: { user: SessionUser }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="relative">
      <button
        onClick={() => setOpen((o) => !o)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        className="flex items-center gap-2 rounded-md border border-white/10 bg-white/5 py-1.5 pl-1.5 pr-3 transition-colors hover:bg-white/10"
      >
        <Avatar user={user} />
        <span className="hidden max-w-[120px] truncate text-sm font-medium sm:inline">{user.name}</span>
      </button>
      {open && (
        <div className="absolute right-0 top-full z-50 mt-2 w-56 overflow-hidden rounded-lg border border-[#161A17]/10 bg-white text-[#161A17] shadow-xl">
          <div className="border-b border-[#161A17]/10 px-4 py-3">
            <p className="truncate text-sm font-bold">{user.name}</p>
            <p className="label mt-0.5">Steam {user.steamId}</p>
          </div>
          {[
            { label: "Кабинет", href: "/dashboard", icon: User },
            { label: "Мои серверы", href: "/dashboard/projects", icon: ArrowRight },
          ].map((i) => (
            <Link key={i.href} href={i.href} className="flex items-center gap-2 px-4 py-2.5 text-sm hover:bg-[#F2F1EA]">
              <i.icon className="h-4 w-4 text-[#6B7268]" /> {i.label}
            </Link>
          ))}
          <a href="/api/auth/logout" className="flex items-center gap-2 border-t border-[#161A17]/10 px-4 py-2.5 text-sm text-[#B45309] hover:bg-[#F2F1EA]">
            <LogOut className="h-4 w-4" /> Выйти
          </a>
        </div>
      )}
    </div>
  );
}
function Avatar({ user, size = "h-7 w-7" }: { user: SessionUser; size?: string }) {
  if (user.avatar) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={user.avatar} alt={user.name} className={`${size} rounded-md object-cover`} />;
  }
  return (
    <span className={`${size} grid place-items-center rounded-md bg-[#C9F24D] font-display text-xs font-bold text-[#0E2A1F]`}>
      {user.name.slice(0, 1).toUpperCase()}
    </span>
  );
}
