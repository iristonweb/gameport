"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  User,
  Server,
  ShoppingBag,
  CreditCard,
  Gift,
  FileText,
  Sparkles,
  Crown,
  Home,
  type LucideIcon,
} from "lucide-react";
export type NavItem = {
  href: string;
  label: string;
  iconName: string;
};
const ICONS: Record<string, LucideIcon> = {
  home: Home,
  user: User,
  server: Server,
  "shopping-bag": ShoppingBag,
  "credit-card": CreditCard,
  gift: Gift,
  "file-text": FileText,
  sparkles: Sparkles,
  crown: Crown,
};
export default function DashboardNav({ items }: { items: NavItem[] }) {
  const pathname = usePathname();
  return (
    <nav className="gp-hide-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-2 sm:mx-0 sm:px-0 lg:flex-col lg:overflow-visible lg:pb-0">
      {items.map((item) => {
        const Icon = ICONS[item.iconName];
        const active =
          item.href === "/dashboard"
            ? pathname === "/dashboard"
            : pathname === item.href || pathname.startsWith(item.href + "/");
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={
              "flex min-h-[44px] shrink-0 items-center gap-2 rounded-md border px-3 py-2.5 text-sm font-medium transition-colors lg:text-base " +
              (active
                ? "border-[#FF6A00]/60 bg-[#FF6A00]/10 text-white"
                : "border-white/10 bg-white/5 text-[#9AA3AF] hover:border-[#FF6A00]/50 hover:text-white")
            }
          >
            {Icon ? <Icon className="h-4 w-4" /> : null}
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}