"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Search, Menu, X, LogOut, LayoutDashboard } from "lucide-react";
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
  const pathname = usePathname();
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  useEffect(() => {
    setOpen(false);
  }, [pathname]);
  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);
  return (
    <header
      className={
        "fixed inset-x-0 top-0 z-50 border-b transition-colors " +
        (scrolled
          ? "border-white/10 bg-[#0A0A0B]/90 backdrop-blur-md"
          : "border-transparent bg-[#0A0A0B]/60 backdrop-blur-sm")
      }
    >
      <div className="mx-auto flex h-16 max-w-[1400px] items-center justify-between px-4 sm:px-6">
        <Link href="/" className="font-display text-xl font-black tracking-tight text-white">
          GAME<span className="text-[#FF6A00]">PORT</span>
        </Link>
        <nav className="hidden items-center gap-6 md:flex">
          {NAV.map((n) => (
            <Link
              key={n.href}
              href={n.href}
              className="text-sm text-[#9AA3AF] transition-colors hover:text-[#FF6A00]"
            >
              {n.label}
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-2 sm:gap-3">
          <Link
            href="/servers"
            className="hidden items-center gap-2 rounded-md border border-white/10 bg-white/5 px-3 py-2 text-sm text-[#9AA3AF] transition hover:border-[#FF6A00]/50 hover:text-white sm:flex"
          >
            <Search className="h-4 w-4" />
            Поиск
          </Link>
          {user ? (
            <div className="hidden items-center gap-2 md:flex">
              <Link
                href="/dashboard"
                className="flex items-center gap-2 rounded-md border border-white/10 bg-white/5 px-3 py-2 text-sm text-white transition hover:border-[#FF6A00]/50"
              >
                {user.avatar ? (
                  <img src={user.avatar} alt="" className="h-5 w-5 rounded-full object-cover" />
                ) : null}
                <span className="max-w-[120px] truncate">{user.name}</span>
              </Link>
              <a
                href="/api/auth/logout"
                title="Выйти"
                className="grid h-9 w-9 place-items-center rounded-md text-[#9AA3AF] transition hover:bg-white/5 hover:text-[#FF4D4D]"
              >
                <LogOut className="h-4 w-4" />
              </a>
            </div>
          ) : (
            <Link
              href="/login"
              className="hidden rounded-md bg-[#FF6A00] px-4 py-2 text-sm font-bold text-black transition-colors hover:bg-[#FF8A3D] md:inline-flex"
            >
              Войти
            </Link>
          )}
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            className="inline-grid h-[44px] w-[44px] place-items-center rounded-md text-white transition hover:bg-white/5 md:hidden"
            aria-label="Меню"
            aria-expanded={open}
            aria-controls="mobile-menu"
          >
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>
      {open ? (
        <>
          <div
            className="fixed inset-0 z-[55] bg-black/75 backdrop-blur-sm md:hidden"
            onClick={() => setOpen(false)}
            aria-hidden="true"
          />
          <div
            id="mobile-menu"
            className="gp-drawer fixed inset-0 z-[60] flex flex-col bg-[#0A0A0B] px-4 md:hidden"
          >
            <div className="mb-6 flex items-center justify-between">
              <span className="font-display text-xl font-black tracking-tight text-white">
                GAME<span className="text-[#FF6A00]">PORT</span>
              </span>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="inline-grid h-[44px] w-[44px] place-items-center rounded-md text-white transition hover:bg-white/5"
                aria-label="Закрыть меню"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="grid gap-2">
              {NAV.map((n) => (
                <Link
                  key={n.href}
                  href={n.href}
                  onClick={() => setOpen(false)}
                  className="flex min-h-[48px] items-center rounded-lg border border-white/10 bg-white/5 px-4 text-base font-medium text-[#C7CDD6] transition hover:border-[#FF6A00]/50 hover:text-white"
                >
                  {n.label}
                </Link>
              ))}
            </nav>
            <div className="mt-6 grid gap-2 border-t border-white/10 pt-6">
              <Link
                href="/servers"
                onClick={() => setOpen(false)}
                className="flex min-h-[48px] items-center gap-2 rounded-lg border border-white/10 bg-white/5 px-4 text-base font-medium text-[#C7CDD6] transition hover:border-[#FF6A00]/50 hover:text-white"
              >
                <Search className="h-4 w-4" />
                Поиск серверов
              </Link>
              {user ? (
                <>
                  <Link
                    href="/dashboard"
                    onClick={() => setOpen(false)}
                    className="flex min-h-[48px] items-center gap-2 rounded-lg bg-[#FF6A00]/15 px-4 text-base font-black text-[#FF8A3D] transition hover:bg-[#FF6A00]/25"
                  >
                    <LayoutDashboard className="h-4 w-4" />
                    Кабинет
                  </Link>
                  <a
                    href="/api/auth/logout"
                    className="flex min-h-[48px] items-center gap-2 rounded-lg border border-[#FF4D4D]/25 bg-[#FF4D4D]/10 px-4 text-base font-bold text-[#FFB3B3] transition hover:bg-[#FF4D4D]/20"
                  >
                    <LogOut className="h-4 w-4" />
                    Выйти
                  </a>
                </>
              ) : (
                <Link
                  href="/login"
                  onClick={() => setOpen(false)}
                  className="flex min-h-[48px] items-center justify-center rounded-lg bg-[#FF6A00] px-4 text-base font-black text-black transition hover:bg-[#FF8A3D]"
                >
                  Войти
                </Link>
              )}
            </div>
            <p className="mt-auto pt-6 text-xs text-[#6B7268]">
              GAMEPORT · мобильный режим · Android / iOS / Windows
            </p>
          </div>
        </>
      ) : null}
    </header>
  );
}