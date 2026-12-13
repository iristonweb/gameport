"use client";
import { motion } from "framer-motion";
import {
  Trophy, Rocket, Crown, ShieldCheck, Server, Zap, Wallet, LifeBuoy,
  Gift, CreditCard, FileText, User, Sparkles, History, Settings, type LucideIcon,
} from "lucide-react";
const ICONS: Record<string, LucideIcon> = {
  trophy: Trophy, rocket: Rocket, crown: Crown, "shield-check": ShieldCheck,
  server: Server, zap: Zap, wallet: Wallet, "life-buoy": LifeBuoy, gift: Gift,
  "credit-card": CreditCard, "file-text": FileText, user: User, sparkles: Sparkles,
  history: History, settings: Settings,
};
type Props = {
  iconName?: string;
  label: string;
  value: string | number;
  hint?: string;
  accent?: string;
  className?: string;
};
export default function StatCard({ iconName, label, value, hint, accent = "#FF6A00", className = "" }: Props) {
  const Icon = iconName ? ICONS[iconName] : undefined;
  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      whileHover={{ y: -4, scale: 1.015 }}
      transition={{ type: "spring", stiffness: 260, damping: 20 }}
      className={"relative overflow-hidden rounded-xl border border-white/10 bg-[#121214] p-5 " + className}
    >
      <div className="pointer-events-none absolute -right-6 -top-6 h-20 w-20 rounded-full opacity-20 blur-2xl" style={{ background: accent }} />
      {Icon ? (
        <div className="mb-3 inline-grid h-9 w-9 place-items-center rounded-lg" style={{ background: accent + "22", color: accent }}>
          <Icon className="h-4 w-4" />
        </div>
      ) : null}
      <p className="label mb-1 text-[#9AA3AF]">{label}</p>
      <p className="font-display text-3xl font-black text-white">{value}</p>
      {hint ? <p className="mt-1 text-xs text-[#6B7268]">{hint}</p> : null}
    </motion.div>
  );
}