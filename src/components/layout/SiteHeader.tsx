"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Search, Menu, X, LogOut } from "lucide-react";
import type { SessionUser } from "@/lib/auth/session";
const NAV = [
  { href: "/", label: "Обзор" },
  { href: "/games", label: "Игры" },
  { href: "/servers", label: "Мониторинг" },
  { href: "/giveaways", label: "Розыгрыши" },
  { href: "/wipes", label: "Вайпы" },
  { href: "/blog", label: "Блог" },
];
export default function SiteHeader({ user }: { user?: SessionUser | null }) {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 8);
    on(); window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);
  return (
    <header className={"fixed inset-x-0 top-0 z-50 border-b transition-colors " + (scrolled ? "border-white/10 bg-[#0A0A0B]/90 backdrop-blur-md" : "border-transparent bg-[#0A0A0B]/60 backdrop-blur-sm")}>
      <div className="mx-auto flex h-16 max-w-[1400px] items-center justify-between px-6">
        <Link href="/" className="font-display text-xl font-black tracking-tight text-white">GAME<span className="text-[#FF6A00]">PORT</span></Link>
        <nav className="hidden items-center gap-6 md:flex">
          {NAV.map((n) => <Link key={n.href} href={n.href} className="text-sm text-[#9AA3AF] transition-colors hover:text-[#FF6A00]">{n.label}</Link>)}
        </nav>
        <div className="flex items-center gap-3">
          <Link href="/servers" className="hidden items-center gap-2 rounded-md border border-white/10 bg-white/5 px-3 py-1.5 text-sm text-[#9AA3AF] hover:border-[#FF6A00]/50 hover:text-white sm:flex"><Search className="h-4 w-4" />Поиск</Link>
          {user ? (
            <div className="flex items-center gap-2">
              <Link href="/dashboard" className="flex items-center gap-2 rounded-md border border-white/10 bg-white/5 px-3 py-1.5 text-sm text-white hover:border-[#FF6A00]/50">
                {user.avatar ? <img src={user.avatar} alt="" className="h-5 w-5 rounded-full" /> : null}
                <span className="max-w-[120px] truncate">{user.name}</span>
              </Link>
              <a href="/api/auth/logout" title="Выйти" className="text-[#9AA3AF] hover:text-[#FF4D4D]"><LogOut className="h-4 w-4" /></a>
            </div>
          ) : (
            <Link href="/login" className="rounded-md bg-[#FF6A00] px-4 py-2 text-sm font-bold text-black transition-colors hover:bg-[#FF8A3D]">Войти</Link>
          )}
          <button onClick={() => setOpen(!open)} className="md:hidden text-white" aria-label="menu">{open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}</button>
        </div>
      </div>
      {open && (
        <div className="border-t border-white/10 bg-[#0A0A0B] px-6 py-4 md:hidden">
          {NAV.map((n) => <Link key={n.href} href={n.href} onClick={() => setOpen(false)} className="block py-2 text-sm text-[#9AA3AF] hover:text-[#FF6A00]">{n.label}</Link>)}
          {user ? <a href="/api/auth/logout" className="block py-2 text-sm text-[#FF4D4D]">Выйти</a> : <Link href="/login" className="block py-2 text-sm font-bold text-[#FF6A00]">Войти</Link>}
        </div>
      )}
    </header>
  );
}