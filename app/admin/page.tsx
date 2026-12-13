import { redirect } from "next/navigation";
import { count, desc, eq, gte, sql } from "drizzle-orm";
import { getSessionUser } from "@/lib/auth/session";
import { db } from "../../packages/db/src/client";
import { servers, users, payments, serverVotes } from "../../packages/db/src/schema";
export const metadata = { title: "Админ - GAMEPORT", robots: { index: false } };
export default async function AdminPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login?next=/admin");
  const [dbUser] = await db
    .select({ role: users.role, steamId: users.steamId })
    .from(users)
    .where(eq(users.id, user.id))
    .limit(1);
  const role = dbUser?.role ?? "user";
  const steamId = dbUser?.steamId ?? "";
  const adminSteam = process.env.ADMIN_STEAM_ID ?? "";
  const isAdmin = role === "admin" || (!!adminSteam && steamId === adminSteam);
  if (!isAdmin) redirect("/dashboard");
  const today = new Date().toISOString().slice(0, 10);
  const [srvTotal, srvOnline, usrTotal, premActive, payTotal, payRevenue, votesToday, recentServers, recentPayments, recentUsers] = await Promise.all([
    db.select({ c: count() }).from(servers),
    db.select({ c: count() }).from(servers).where(eq(servers.status, "online")),
    db.select({ c: count() }).from(users),
    db.select({ c: count() }).from(users).where(gte(users.premiumExpiresAt, new Date())),
    db.select({ c: count() }).from(payments).where(eq(payments.status, "fulfilled")),
    db.select({ s: sql<number>`COALESCE(SUM(${payments.amount}), 0)::int` }).from(payments).where(eq(payments.status, "fulfilled")),
    db.select({ c: count() }).from(serverVotes).where(eq(serverVotes.votedDay, today)),
    db.select({ id: servers.id, name: servers.name, address: servers.address, port: servers.port, status: servers.status, votes: servers.votes, players: servers.currentPlayers, createdAt: servers.createdAt }).from(servers).orderBy(desc(servers.createdAt)).limit(20),
    db.select({ id: payments.id, userId: payments.userId, amount: payments.amount, status: payments.status, createdAt: payments.createdAt }).from(payments).orderBy(desc(payments.createdAt)).limit(20),
    db.select({ id: users.id, name: users.name, steamId: users.steamId, role: users.role, premiumTier: users.premiumTier, createdAt: users.createdAt }).from(users).orderBy(desc(users.createdAt)).limit(20),
  ]);
  const RUB = "\u20BD";
  const stat = (label: string, value: string | number, accent = false) => (
    <div className="lift rounded-lg border border-white/10 bg-[#121214] p-5">
      <p className="label mb-1">{label}</p>
      <p className={"font-display text-3xl font-black " + (accent ? "text-[#FF6A00]" : "text-white")}>{value}</p>
    </div>
  );
  return (
    <div className="mx-auto max-w-[1400px] px-6 py-12">
      <p className="label mb-2 text-[#FF6A00]">Только для администраторов</p>
      <h1 className="font-display text-5xl font-black text-white">Админ-панель</h1>
      <p className="mt-2 text-sm text-[#9AA3AF]">SteamID: {steamId || "-"} | Роль: {role}</p>
      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stat("Серверов всего", srvTotal[0].c)}
        {stat("Онлайн сейчас", srvOnline[0].c, true)}
        {stat("Пользователей", usrTotal[0].c)}
        {stat("Premium активных", premActive[0].c, true)}
        {stat("Платежей выполнено", payTotal[0].c)}
        {stat("Выручка", (payRevenue[0].s / 100).toFixed(0) + " " + RUB, true)}
        {stat("Голосов сегодня", votesToday[0].c)}
        {stat("Серверов/игрок", srvOnline[0].c > 0 ? (usrTotal[0].c / srvOnline[0].c).toFixed(1) : "-")}
      </div>
      <div className="mt-10 grid gap-8 lg:grid-cols-2">
        <div>
          <p className="label mb-3">Последние серверы</p>
          <div className="space-y-2">
            {recentServers.map((s) => (
              <div key={s.id} className="flex items-center justify-between rounded-md border border-white/10 bg-[#121214] p-3">
                <div className="min-w-0"><p className="truncate text-sm font-semibold text-white">{s.name}</p><p className="label mt-0.5">{s.address}:{s.port}</p></div>
                <div className="text-right"><p className={"text-xs font-bold " + (s.status === "online" ? "text-[#34D399]" : "text-[#9AA3AF]")}>{s.status}</p><p className="label">{s.votes ?? 0} голосов</p></div>
              </div>
            ))}
          </div>
        </div>
        <div>
          <p className="label mb-3">Последние платежи</p>
          <div className="space-y-2">
            {recentPayments.map((p) => (
              <div key={p.id} className="flex items-center justify-between rounded-md border border-white/10 bg-[#121214] p-3">
                <div><p className="text-sm font-semibold text-white">{(p.amount / 100).toFixed(0)} {RUB}</p><p className="label mt-0.5">{new Date(p.createdAt).toLocaleString("ru-RU")}</p></div>
                <p className={"text-xs font-bold " + (p.status === "fulfilled" ? "text-[#34D399]" : p.status === "paid" ? "text-[#FFB020]" : "text-[#9AA3AF]")}>{p.status}</p>
              </div>
            ))}
            {recentPayments.length === 0 && <p className="text-sm text-[#9AA3AF]">Пока нет платежей</p>}
          </div>
        </div>
      </div>
      <div className="mt-10">
        <p className="label mb-3">Последние пользователи</p>
        <div className="overflow-x-auto rounded-lg border border-white/10 bg-[#121214]">
          <table className="w-full text-sm">
            <thead><tr className="border-b border-white/10"><th className="px-4 py-3 text-left label">Имя</th><th className="px-4 py-3 text-left label">SteamID</th><th className="px-4 py-3 text-left label">Роль</th><th className="px-4 py-3 text-left label">Тариф</th><th className="px-4 py-3 text-left label">Регистрация</th></tr></thead>
            <tbody>
              {recentUsers.map((u) => (
                <tr key={u.id} className="border-b border-white/5">
                  <td className="px-4 py-2 text-white">{u.name ?? "-"}</td>
                  <td className="px-4 py-2 font-mono text-[#9AA3AF]">{u.steamId ?? "-"}</td>
                  <td className="px-4 py-2"><span className={"rounded px-2 py-0.5 text-xs font-bold " + (u.role === "admin" ? "bg-[#FF6A00]/20 text-[#FF6A00]" : u.role === "owner" ? "bg-[#34D399]/20 text-[#34D399]" : "bg-white/10 text-[#9AA3AF]")}>{u.role}</span></td>
                  <td className="px-4 py-2 text-[#9AA3AF]">{u.premiumTier}</td>
                  <td className="px-4 py-2 text-[#9AA3AF]">{new Date(u.createdAt).toLocaleDateString("ru-RU")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}