"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import GlobalSearch from "./GlobalSearch";
import {
  BookOpen,
  Bomb,
  Gamepad2,
  Gift,
  Home,
  Layers,
  LayoutDashboard,
  LifeBuoy,
  LogIn,
  Menu,
  Newspaper,
  Pin,
  PinOff,
  Radar,
  Search,
  Tag,
  Trophy,
  Wrench,
  X,
} from "lucide-react";
type Item = { href: string; label: string; icon: any; group: string };
const ITEMS: Item[] = [
  { href: "/", label: "Обзор", icon: Home, group: "Портал" },
  { href: "/games", label: "Игры", icon: Gamepad2, group: "Портал" },
  { href: "/servers", label: "Мониторинг", icon: Radar, group: "Портал" },
  { href: "/rating", label: "Рейтинг", icon: Trophy, group: "Портал" },
  { href: "/projects", label: "Проекты", icon: Layers, group: "Портал" },
  { href: "/giveaways", label: "Розыгрыши", icon: Gift, group: "Сообщество" },
  { href: "/wipes", label: "Вайпы", icon: Bomb, group: "Сообщество" },
  { href: "/blog", label: "Блог", icon: Newspaper, group: "Сообщество" },
  { href: "/promocodes", label: "Промокоды", icon: Tag, group: "Сообщество" },
  { href: "/tools", label: "Утилиты", icon: Wrench, group: "Инструменты" },
  { href: "/docs", label: "Документация", icon: BookOpen, group: "Инструменты" },
  { href: "/docs/api", label: "API v1.1", icon: BookOpen, group: "Инструменты" },
  { href: "/dashboard/tickets", label: "Тикеты", icon: LifeBuoy, group: "Поддержка" },
];
function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(href + "/");
}
function RailBody({ open, user, pathname, onNavigate }: { open: boolean; user: any; pathname: string; onNavigate?: () => void }) {
  const groups = Array.from(new Set(ITEMS.map((i) => i.group)));
  const openSearch = () => {
    window.dispatchEvent(new CustomEvent("gp:search-open"));
  };
  return (
    <div className="flex h-full flex-col">
      <Link href="/" onClick={onNavigate} className="flex h-16 shrink-0 items-center gap-3 px-5">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-[#FF6A00] font-display text-lg font-black text-black">G</span>
        <AnimatePresence initial={false}>
          {open && (
            <motion.span
              initial={{ opacity: 0, x: -8 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -8 }}
              transition={{ duration: 0.16 }}
              className="font-display text-lg font-black tracking-tight text-white"
            >
              GAME<span className="text-[#FF6A00]">PORT</span>
            </motion.span>
          )}
        </AnimatePresence>
      </Link>
      <button
        onClick={openSearch}
        title="Поиск (Ctrl+K)"
        className="mx-3 mb-2 flex h-10 items-center gap-3 rounded-lg border border-white/10 bg-white/5 px-3 text-[#9AA3AF] transition hover:border-[#FF6A00]/40 hover:text-white"
      >
        <Search className="h-4 w-4 shrink-0" />
        {open && <span className="text-sm">Поиск…</span>}
        {open && <span className="ml-auto font-mono text-[10px] text-[#6B7268]">Ctrl K</span>}
      </button>
      <nav className="flex-1 overflow-y-auto overflow-x-hidden px-3 pb-4">
        {groups.map((g) => (
          <div key={g} className="mb-3">
            {open && <p className="mb-1 px-3 text-[10px] font-bold uppercase tracking-[0.16em] text-[#6B7268]">{g}</p>}
            <div className="space-y-1">
              {ITEMS.filter((i) => i.group === g).map((i) => {
                const active = isActive(pathname, i.href);
                const Icon = i.icon;
                return (
                  <Link
                    key={i.href}
                    href={i.href}
                    onClick={onNavigate}
                    title={i.label}
                    aria-current={active ? "page" : undefined}
                    className={
                      "relative flex h-11 items-center gap-3 rounded-lg px-3 transition " +
                      (active ? "bg-[#FF6A00]/12 text-[#FF6A00]" : "text-[#9AA3AF] hover:bg-white/5 hover:text-white")
                    }
                  >
                    {active && (
                      <motion.span
                        layoutId="gp-rail-active"
                        className="absolute left-0 top-1/2 h-6 w-[3px] -translate-y-1/2 rounded-r bg-[#FF6A00]"
                      />
                    )}
                    <Icon className="h-[18px] w-[18px] shrink-0" />
                    <AnimatePresence initial={false}>
                      {open && (
                        <motion.span
                          initial={{ opacity: 0, x: -6 }}
                          animate={{ opacity: 1, x: 0 }}
                          exit={{ opacity: 0, x: -6 }}
                          transition={{ duration: 0.14 }}
                          className="truncate text-sm font-semibold"
                        >
                          {i.label}
                        </motion.span>
                      )}
                    </AnimatePresence>
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>
      <div className="shrink-0 border-t border-white/10 p-3">
        {user ? (
          <Link
            href="/dashboard"
            onClick={onNavigate}
            title="Кабинет"
            className="flex h-11 items-center gap-3 rounded-lg px-3 text-[#9AA3AF] transition hover:bg-white/5 hover:text-white"
          >
            <LayoutDashboard className="h-[18px] w-[18px] shrink-0" />
            {open && <span className="truncate text-sm font-semibold">Кабинет</span>}
          </Link>
        ) : (
          <Link
            href="/login"
            onClick={onNavigate}
            title="Войти через Steam"
            className="flex h-11 items-center gap-3 rounded-lg bg-[#FF6A00] px-3 font-bold text-black transition hover:bg-[#FF8A3D]"
          >
            <LogIn className="h-[18px] w-[18px] shrink-0" />
            {open && <span className="truncate text-sm">Войти</span>}
          </Link>
        )}
      </div>
    </div>
  );
}
export default function SideNav({ user }: { user: any }) {
  const pathname = usePathname() ?? "/";
  const [pinned, setPinned] = useState(false);
  const [hover, setHover] = useState(false);
  const [mobile, setMobile] = useState(false);
  const open = pinned || hover;
  useEffect(() => {
    if (localStorage.getItem("gp-rail-pinned") === "1") setPinned(true);
  }, []);
  useEffect(() => {
    document.documentElement.style.setProperty("--gp-rail", open ? "264px" : "76px");
  }, [open]);
  useEffect(() => {
    setMobile(false);
  }, [pathname]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.key.toLowerCase() === "b") {
        e.preventDefault();
        setPinned((p) => {
          const n = !p;
          localStorage.setItem("gp-rail-pinned", n ? "1" : "0");
          return n;
        });
      }
      if (e.key === "Escape") setMobile(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  return (
    <>
      <GlobalSearch />
      <motion.aside
        data-gp-rail="1"
        onMouseEnter={() => setHover(true)}
        onMouseLeave={() => setHover(false)}
        animate={{ width: open ? 264 : 76 }}
        transition={{ type: "spring", stiffness: 320, damping: 34 }}
        className="fixed left-0 top-0 z-50 hidden h-screen flex-col border-r border-white/10 bg-[#121214]/95 backdrop-blur-xl lg:flex"
      >
        <RailBody open={open} user={user} pathname={pathname} />
        <button
          onClick={() =>
            setPinned((p) => {
              const n = !p;
              localStorage.setItem("gp-rail-pinned", n ? "1" : "0");
              return n;
            })
          }
          title={pinned ? "Открепить (Ctrl+B)" : "Закрепить (Ctrl+B)"}
          className="absolute -right-3 top-20 grid h-6 w-6 place-items-center rounded-full border border-white/15 bg-[#121214] text-[#9AA3AF] transition hover:border-[#FF6A00]/50 hover:text-[#FF6A00]"
        >
          {pinned ? <PinOff className="h-3 w-3" /> : <Pin className="h-3 w-3" />}
        </button>
      </motion.aside>
      <header
        data-gp-topbar="1"
        className="fixed inset-x-0 top-0 z-50 flex h-14 items-center justify-between border-b border-white/10 bg-[#0A0A0B]/90 px-4 backdrop-blur-xl lg:hidden"
      >
        <button
          onClick={() => setMobile(true)}
          aria-label="Меню"
          className="grid h-10 w-10 place-items-center rounded-lg text-white transition hover:bg-white/5"
        >
          <Menu className="h-5 w-5" />
        </button>
        <Link href="/" className="font-display text-lg font-black tracking-tight text-white">
          GAME<span className="text-[#FF6A00]">PORT</span>
        </Link>
        <div className="flex items-center gap-1">
          <button
            onClick={() => window.dispatchEvent(new CustomEvent("gp:search-open"))}
            aria-label="Поиск"
            className="grid h-10 w-10 place-items-center rounded-lg text-[#9AA3AF] transition hover:bg-white/5 hover:text-white"
          >
            <Search className="h-5 w-5" />
          </button>
          <Link
            href={user ? "/dashboard" : "/login"}
            className="grid h-10 w-10 place-items-center rounded-lg text-[#9AA3AF] transition hover:bg-white/5 hover:text-white"
          >
            {user ? <LayoutDashboard className="h-5 w-5" /> : <LogIn className="h-5 w-5" />}
          </Link>
        </div>
      </header>
      <AnimatePresence>
        {mobile && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobile(false)}
              className="fixed inset-0 z-[60] bg-black/70 backdrop-blur-sm lg:hidden"
            />
            <motion.aside
              initial={{ x: -300 }}
              animate={{ x: 0 }}
              exit={{ x: -300 }}
              transition={{ type: "spring", stiffness: 340, damping: 36 }}
              className="fixed left-0 top-0 z-[70] h-screen w-[272px] border-r border-white/10 bg-[#121214] lg:hidden"
            >
              <button
                onClick={() => setMobile(false)}
                aria-label="Закрыть"
                className="absolute right-3 top-4 grid h-9 w-9 place-items-center rounded-lg text-[#9AA3AF] hover:bg-white/5 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
              <RailBody open user={user} pathname={pathname} onNavigate={() => setMobile(false)} />
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </>
  );
}