import DashboardImmersion from "@/components/dashboard/DashboardImmersion";
import { redirect } from "next/navigation";
import { getCheckedSessionUser } from "@/lib/auth/session-server";
import { db } from "../../packages/db/src/client";
import { users } from "../../packages/db/src/schema";
import { eq } from "drizzle-orm";
import AdminNavLink from "@/components/dashboard/AdminNavLink";
import Avatar from "@/components/dashboard/Avatar";
import DashboardNav, { type NavItem } from "@/components/dashboard/DashboardNav";
export const metadata = { title: "Кабинет - GAMEPORT" };
const ITEMS: NavItem[] = [
  { href: "/dashboard/profile", label: "Профиль", iconName: "user" },
  { href: "/dashboard/projects", label: "Серверы", iconName: "server" },
  { href: "/dashboard/shop", label: "Магазин", iconName: "shopping-bag" },
  { href: "/dashboard/wallet", label: "Кошелёк", iconName: "credit-card" },
  { href: "/dashboard/credits-shop", label: "Магазин кредитов", iconName: "shopping-bag" },
  { href: "/dashboard/billing", label: "Биллинг", iconName: "credit-card" },
  { href: "/dashboard/subscriptions", label: "Подписки", iconName: "gift" },
  { href: "/dashboard/tickets", label: "Тикеты", iconName: "file-text" },
];
export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const user = await getCheckedSessionUser();
  if (!user) redirect("/login?next=/dashboard");
  let role = "user";
  let tier = "free";
  try {
    const [row] = await db
      .select({ role: users.role, premiumTier: users.premiumTier })
      .from(users)
      .where(eq(users.id, user.id))
      .limit(1);
    role = row?.role ?? "user";
    tier = row?.premiumTier ?? "free";
  } catch {}
  const ring = role === "admin" || role === "owner" ? "admin" : tier !== "free" ? "pro" : "none";
  const badge =
    role === "admin"
      ? "ADMIN"
      : role === "owner"
        ? "OWNER"
        : role === "moderator"
          ? "MODER"
          : tier !== "free"
            ? tier.toUpperCase()
            : "USER";
  const badgeColor = role === "admin" || role === "owner" ? "#FF6A00" : tier !== "free" ? "#FF6A00" : "#9A9186";
  return (
    <div className="mx-auto max-w-[1400px] px-4 py-8 sm:px-6 lg:py-10">
      <div className="hairline mb-6 flex flex-wrap items-center justify-between gap-4 pb-4 sm:mb-8">
        <div className="flex min-w-0 items-center gap-3 sm:gap-4">
          <Avatar src={user.avatar} name={user.name} size={48} ring={ring as any} />
          <div className="min-w-0">
            <p className="label mb-1 truncate text-[#9AA3AF]">Кабинет / {user.name}</p>
            <h1 className="font-display text-3xl font-black text-white sm:text-4xl lg:text-5xl">
              Твоя база
            </h1>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <span
            className="inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-black"
            style={{ background: badgeColor + "1f", color: badgeColor }}
          >
            {badge}
          </span>
          <p className="hidden label text-[#9A9186] sm:block">STEAM {user.steamId}</p>
        </div>
      </div>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[240px_1fr] lg:gap-8">
        <aside className="lg:sticky lg:top-24 lg:self-start">
          <DashboardNav items={ITEMS} />
          <div className="mt-3">
            <AdminNavLink />
          </div>
        </aside>
        <section className="min-w-0 pb-12 lg:pb-0"><DashboardImmersion />
      <div data-gp-dashboard>{children}</div></section>
      </div>
    </div>
  );
}