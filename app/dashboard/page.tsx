import Link from "next/link";
import { Wallet, Crown, Server, ShoppingBag, ArrowUpRight } from "lucide-react";
import StatCard, { SectionCard } from "@/components/dashboard/StatCard";
import { getSessionUser } from "@/lib/auth/session";
import { getProfile, getProjects, getOrders } from "@/lib/dashboard/data";
export default async function DashboardPage() {
  const user = (await getSessionUser())!;
  const [profile, projects, orders] = await Promise.all([
    getProfile(user.id), getProjects(user.id), getOrders(user.id),
  ]);
  const balance = profile ? (profile.balance / 100).toLocaleString("ru-RU") : "0";
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard icon={Wallet} label="Баланс" value={`${balance} ₽`} hint="пополнение в биллинге" />
        <StatCard icon={Crown} label="PRO" value={profile?.isPro ? "Активен" : "Нет"} hint={profile?.proExpiresAt ? `до ${new Date(profile.proExpiresAt).toLocaleDateString("ru-RU")}` : "оформить от 299 ₽/мес"} />
        <StatCard icon={Server} label="Проекты" value={String(projects?.length ?? 0)} hint={`${projects?.reduce((a, p) => a + p.servers, 0) ?? 0} серверов`} />
        <StatCard icon={ShoppingBag} label="Покупок" value={String(orders?.length ?? 0)} hint="за всё время" />
      </div>
      <SectionCard title="Быстрые действия" sub="Частые сценарии владельца">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {[
            { title: "Добавить сервер", text: "Новый сервер в мониторинг", href: "/dashboard/projects" },
            { title: "Создать тикет", text: "Вопрос к команде GAMEPORT", href: "/dashboard/tickets" },
            { title: "API-ключи", text: "Интеграции и виджеты", href: "/docs/api" },
          ].map((a) => (
            <Link key={a.title} href={a.href} className="group rounded-lg border border-[#161A17]/10 p-4 transition-colors hover:border-[#0E2A1F] hover:bg-[#F2F1EA]/60">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-lg font-bold">{a.title}</h3>
                <ArrowUpRight className="h-4 w-4 text-[#6B7268] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
              </div>
              <p className="label mt-1">{a.text}</p>
            </Link>
          ))}
        </div>
      </SectionCard>
      <SectionCard title="Аккаунт" sub="Идентификация и статус">
        <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {[
            ["Ник", user.name],
            ["SteamID", user.steamId],
            ["Аккаунт создан", profile?.createdAt ? new Date(profile.createdAt).toLocaleDateString("ru-RU") : "—"],
            ["Вход", "Steam OpenID · сессия 7 дней"],
          ].map(([k, v]) => (
            <div key={k} className="flex items-center justify-between border-b border-[#161A17]/8 pb-2">
              <dt className="label">{k}</dt>
              <dd className="font-mono text-sm font-semibold">{v}</dd>
            </div>
          ))}
        </dl>
      </SectionCard>
    </div>
  );
}
