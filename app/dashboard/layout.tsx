import Link from "next/link";
import { redirect } from "next/navigation";
import { User, Server, ShoppingBag, CreditCard, Gift, FileText, Sparkles } from "lucide-react";
import { getSessionUser } from "@/lib/auth/session";
import { db } from "../../packages/db/src/client";
import { users } from "../../packages/db/src/schema";
import { eq } from "drizzle-orm";
import AdminNavLink from "@/components/dashboard/AdminNavLink";
import Avatar from "@/components/dashboard/Avatar";

export const metadata = { title: "Кабинет - GAMEPORT" };

const MENU = [
  { label: "Профиль", href: "/dashboard/profile", icon: User },
  { label: "Проекты и серверы", href: "/dashboard/projects", icon: Server },
  { label: "Магазин", href: "/dashboard/shop", icon: ShoppingBag },
  { label: "Биллинг", href: "/dashboard/billing", icon: CreditCard },
  { label: "Подписки", href: "/dashboard/subscriptions", icon: Gift },
  { label: "Тикеты", href: "/dashboard/tickets", icon: FileText },
];

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const user = await getSessionUser();
  if (!user) redirect("/login?next=/dashboard");

  let role = "user";
  let tier = "free";
  try {
    const [row] = await db.select({ role: users.role, premiumTier: users.premiumTier })
      .from(users).where(eq(users.id, user.id)).limit(1);
    role = row?.role ?? "user";
    tier = row?.premiumTier ?? "free";
  } catch {}

  const ring = role === "admin" || role === "owner" ? "admin" : (tier !== "free" ? "pro" : "none");
  const badge = role === "admin" ? "ADMIN" : role === "owner" ? "OWNER" : role === "moderator" ? "MODER" : tier !== "free" ? tier.toUpperCase() : "USER";
  const badgeColor = role === "admin" || role === "owner" ? "#FF6A00" : tier !== "free" ? "#10B981" : "#6B7268";

  return (
    <div className="mx-auto max-w-[1400px] px-6 py-10">
      <div className="hairline mb-8 flex flex-wrap items-center justify-between gap-4 pb-4">
        <div className="flex items-center gap-4">
          <Avatar src={user.avatar} name={user.name} size={56} ring={ring as any} />
          <div>
            <p className="label mb-1 text-[#9AA3AF]">Кабинет / {user.name}</p>
            <h1 className="font-display text-4xl font-black text-white md:text-5xl">Твоя база</h1>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-black"
            style={{ background: badgeColor + "1f", color: badgeColor }}>
            <Sparkles className="h-3 w-3" /> {badge}
          </span>
          <p className="label text-[#6B7268]">STEAM {user.steamId}</p>
        </div>
      </div>
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[240px_1fr]">
        <aside className="lg:sticky lg:top-24 lg:self-start">
          <nav className="flex gap-2 overflow-x-auto lg:flex-col">
            {MENU.map((item) => (
              <Link key={item.href} href={item.href}
                className="flex shrink-0 items-center gap-2 rounded-md border border-white/10 bg-white/5 px-3 py-2 text-sm font-medium text-[#9AA3AF] transition-colors hover:border-[#FF6A00]/50 hover:text-white">
                <item.icon className="h-4 w-4" /> {item.label}
              </Link>
            ))}
          </nav>
          <div className="mt-2"><AdminNavLink /></div>
        </aside>
        <section className="min-w-0">{children}</section>
      </div>
    </div>
  );
}