export const dynamic = "force-dynamic";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Crown, Zap, Server, Wallet, LifeBuoy, type LucideIcon } from "lucide-react";
import { getSessionUser } from "@/lib/auth/session";
import { db } from "../../packages/db/src/client";
import { users } from "../../packages/db/src/schema";
import { eq } from "drizzle-orm";
import StatCard from "@/components/dashboard/StatCard";
import Avatar from "@/components/dashboard/Avatar";
const QUICK: { href: string; label: string; icon: LucideIcon; accent: string }[] = [
  { href: "/dashboard/premium", label: "Оформить Premium", icon: Crown, accent: "#F59E0B" },
  { href: "/dashboard/projects", label: "Мои серверы", icon: Server, accent: "#FF6A00" },
  { href: "/dashboard/shop", label: "Автодонат / бустеры", icon: Zap, accent: "#FF6A00" },
  { href: "/dashboard/billing", label: "История платежей", icon: Wallet, accent: "#9AA3AF" },
  { href: "/dashboard/tickets", label: "Поддержка", icon: LifeBuoy, accent: "#FF6A00" },
];
export default async function DashboardHome() {
  const user = await getSessionUser();
  if (!user) redirect("/login?next=/dashboard");
  let row: any = null;
  try {
    const [r] = await db.select().from(users).where(eq(users.id, user.id)).limit(1);
    row = r ?? null;
  } catch {}
  const tier = row?.premiumTier ?? "free";
  const expiresAt = row?.premiumExpiresAt ?? null;
  const bonusVotes = row?.bonusVotes ?? 0;
  const boosters = row?.boosters ?? 0;
  const autoVote = row?.autoVote ?? false;
  const role = row?.role ?? "user";
  const active = tier !== "free" && (expiresAt == null || new Date(expiresAt) > new Date());
  const perDay = 1 + (active ? bonusVotes : 0);
  const expLabel = expiresAt ? new Date(expiresAt).toLocaleDateString("ru-RU", { day: "numeric", month: "long", year: "numeric" }) : "бессрочно";
  const ring: "none" | "pro" | "vip" | "admin" =
    role === "admin" || role === "owner" ? "admin" : (tier !== "free" ? "pro" : "none");
  return (
    <div className="space-y-8">
      <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-gradient-to-br from-[#0D1110] via-[#121214] to-[#17171A] p-6 md:p-8">
        <div className="pointer-events-none absolute -left-10 -top-10 h-40 w-40 rounded-full bg-[#FF6A00]/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-12 -right-8 h-44 w-44 rounded-full bg-[#FF6A00]/15 blur-3xl" />
        <div className="relative flex flex-wrap items-center gap-5">
          <Avatar src={user.avatar} name={user.name} size={72} ring={ring} />
          <div className="min-w-0">
            <p className="label mb-1 text-[#F59E0B]">С возвращением</p>
            <h2 className="font-display text-3xl font-black text-white md:text-4xl">{user.name}</h2>
            <p className="mt-1 text-sm text-[#9AA3AF]">
              {active ? <>Тариф <span className="font-bold text-[#F59E0B]">{tier.toUpperCase()}</span> · до {expLabel}</> : "Базовый аккаунт · оформи Premium для бонусов"}
            </p>
          </div>
          <div className="ml-auto flex flex-wrap gap-2">
            <Link href="/dashboard/premium" className="rounded-md bg-[#FF6A00] px-4 py-2 text-sm font-bold text-black transition-transform hover:scale-[1.03]">Прокачать аккаунт</Link>
            <Link href="/servers" className="rounded-md border border-white/15 bg-white/5 px-4 py-2 text-sm font-bold text-white transition-colors hover:border-[#FF6A00]/50">К мониторингу</Link>
          </div>
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard iconName="trophy" label="Голосов в сутки" value={perDay} hint={autoVote ? "автоголос включён" : "вручную"} accent="#F59E0B" />
        <StatCard iconName="rocket" label="Бустеры" value={boosters} hint="для продвижения серверов" accent="#FF6A00" />
        <StatCard iconName="crown" label="Тариф" value={tier === "free" ? "FREE" : tier.toUpperCase()} hint={active ? "активен" : "не активен"} accent="#FF6A00" />
        <StatCard iconName="shield-check" label="Роль" value={role.toUpperCase()} hint={role === "admin" || role === "owner" ? "доступ к админке" : "игрок портала"} accent={role === "admin" || role === "owner" ? "#FF6A00" : "#9AA3AF"} />
      </div>
      <div>
        <p className="label mb-3 text-[#9AA3AF]">Быстрые действия</p>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {QUICK.map((q) => {
            const Icon = q.icon;
            return (
              <Link key={q.href} href={q.href} className="group flex items-center gap-3 rounded-xl border border-white/10 bg-[#121214] p-4 transition-colors hover:border-white/25">
                <span className="inline-grid h-10 w-10 place-items-center rounded-lg transition-transform group-hover:scale-110" style={{ background: q.accent + "22", color: q.accent }}>
                  <Icon className="h-5 w-5" />
                </span>
                <span className="text-sm font-bold text-white">{q.label}</span>
              </Link>
            );
          })}
        </div>
      </div>
    </div>
  );
}