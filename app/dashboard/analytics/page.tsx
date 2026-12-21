export const dynamic = "force-dynamic";
import { redirect } from "next/navigation";
import { desc, eq, gte, and } from "drizzle-orm";
import { getSessionUser } from "@/lib/auth/session";
import { db } from "../../../packages/db/src/client";
import { serverClaims, servers, serverStatusSnapshots, serverVotes } from "../../../packages/db/src/schema";
import AnalyticsCharts from "@/components/analytics/AnalyticsCharts";
export default async function AnalyticsPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login?next=/dashboard/analytics");
  const claims = await db.select({ serverId: serverClaims.serverId }).from(serverClaims).where(and(eq(serverClaims.userId, user.id), eq(serverClaims.status, "verified")));
  const ids = claims.map((c) => c.serverId);
  if (ids.length === 0) return <div className="mx-auto max-w-[900px] px-6 py-12"><h1 className="font-display text-4xl font-black text-white">Аналитика</h1><p className="mt-3 text-[#9AA3AF]">Подтверди владение сервером, чтобы видеть графики.</p></div>;
  const since = new Date(Date.now() - 7 * 86400000);
  const snaps = await db.select().from(serverStatusSnapshots).where(gte(serverStatusSnapshots.timestamp, since)).orderBy(desc(serverStatusSnapshots.timestamp)).limit(2000);
  const mine = snaps.filter((s) => ids.includes(s.serverId));
  const votes = await db.select().from(serverVotes).where(gte(serverVotes.votedAt, since)).limit(2000);
  const myVotes = votes.filter((v) => ids.includes(v.serverId));
  const srvs = await db.select({ id: servers.id, name: servers.name }).from(servers);
  return (
    <div className="mx-auto max-w-[1100px] px-6 py-12">
      <p className="label mb-2">Кабинет владельца</p>
      <h1 className="font-display text-4xl font-black text-white">Аналитика серверов</h1>
      <AnalyticsCharts snapshots={mine.map((s) => ({ serverId: s.serverId, t: s.timestamp.toISOString(), players: s.players }))} votes={myVotes.map((v) => ({ serverId: v.serverId, day: v.votedDay }))} servers={srvs.filter((s) => ids.includes(s.id))} />
    </div>
  );
}