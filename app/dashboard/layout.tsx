import AdminNavLink from "@/components/dashboard/AdminNavLink";
import Link from "next/link";
import { redirect } from "next/navigation";
import { User, Server, ShoppingBag, CreditCard, Gift, FileText } from "lucide-react";
import { getSessionUser } from "@/lib/auth/session";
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
  return (
    <div className="mx-auto max-w-[1400px] px-6 py-10">
      <div className="hairline mb-8 flex flex-wrap items-end justify-between gap-4 pb-4">
        <div>
          <p className="label mb-2">Кабинет / {user.name}</p>
          <h1 className="font-display text-5xl font-bold md:text-6xl">Твоя база</h1>
        </div>
        <p className="label">STEAM {user.steamId}</p>
      </div>
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[240px_1fr]">
        <aside className="lg:sticky lg:top-24 lg:self-start">
          <nav className="flex gap-2 overflow-x-auto lg:flex-col">
            {MENU.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="flex shrink-0 items-center gap-2 rounded-md border border-[#161A17]/10 bg-white px-3 py-2 text-sm font-medium text-[#6B7268] transition-colors hover:border-[#0E2A1F] hover:text-[#0E2A1F]"
              >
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
