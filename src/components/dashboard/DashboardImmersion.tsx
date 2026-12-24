"use client";
import { useState } from "react";
import Link from "next/link";
import { motion, useScroll, useSpring, useReducedMotion } from "framer-motion";
import { Plus, LifeBuoy, Wallet, Crown, Keyboard, X } from "lucide-react";
const QUICK = [
  { href: "/dashboard/add-server", label: "Добавить сервер", Icon: Plus },
  { href: "/dashboard/tickets", label: "Тикеты", Icon: LifeBuoy },
  { href: "/dashboard/wallet", label: "Кошелёк", Icon: Wallet },
  { href: "/dashboard/premium", label: "Premium", Icon: Crown },
];
export default function DashboardImmersion() {
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll();
  const progress = useSpring(scrollYProgress, { stiffness: 120, damping: 30, mass: 0.4 });
  const [help, setHelp] = useState(false);
  return (
    <>
      {/* ambient background */}
      <div aria-hidden className="pointer-events-none fixed inset-0 -z-10">
        <div className="absolute inset-0 bg-[radial-gradient(900px_480px_at_85%_-10%,rgba(16,185,129,0.10),transparent_60%),radial-gradient(700px_420px_at_5%_110%,rgba(245,158,11,0.08),transparent_60%)]" />
        {!reduce && (
          <motion.div
            className="absolute inset-0 bg-[radial-gradient(600px_320px_at_50%_50%,rgba(16,185,129,0.05),transparent_70%)]"
            animate={{ opacity: [0.4, 0.9, 0.4] }}
            transition={{ duration: 9, repeat: Infinity, ease: "easeInOut" }}
          />
        )}
      </div>
      {/* scroll progress */}
      <motion.div
        aria-hidden
        style={{ scaleX: reduce ? 1 : progress }}
        className="fixed left-0 top-0 z-50 h-0.5 w-full origin-left bg-gradient-to-r from-[#10B981] via-[#34D399] to-[#F59E0B]"
      />
      {/* quick dock */}
      <div className="fixed bottom-5 right-5 z-40 hidden flex-col gap-2 md:flex">
        {QUICK.map(({ href, label, Icon }) => (
          <Link
            key={href}
            href={href}
            title={label}
            aria-label={label}
            className="group flex h-11 w-11 items-center justify-center rounded-full border border-white/10 bg-[#121214]/80 text-[#9AA3AF] backdrop-blur transition hover:border-[#10B981]/50 hover:text-[#10B981] hover:shadow-[0_0_24px_rgba(16,185,129,0.25)]"
          >
            <Icon className="h-5 w-5 transition group-hover:scale-110" />
          </Link>
        ))}
        <button
          type="button"
          onClick={() => setHelp(v => !v)}
          title="Горячие клавиши"
          aria-label="Горячие клавиши"
          className="flex h-11 w-11 items-center justify-center rounded-full border border-white/10 bg-[#121214]/80 text-[#9AA3AF] backdrop-blur transition hover:border-[#F59E0B]/50 hover:text-[#F59E0B]"
        >
          {help ? <X className="h-5 w-5" /> : <Keyboard className="h-5 w-5" />}
        </button>
      </div>
      {/* help panel */}
      {help && (
        <div className="fixed bottom-20 right-5 z-40 w-64 rounded-xl border border-white/10 bg-[#121214]/95 p-4 backdrop-blur">
          <p className="mb-2 text-xs font-bold uppercase tracking-wide text-[#9A9186]">Горячие клавиши</p>
          <ul className="space-y-1 text-sm text-[#E6EDF3]">
            <li><kbd className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-xs">Ctrl K</kbd> глобальный поиск</li>
            <li><kbd className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-xs">Esc</kbd> закрыть панель</li>
            <li><kbd className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-xs">Tab</kbd> навигация с фокусом</li>
          </ul>
        </div>
      )}
    </>
  );
}