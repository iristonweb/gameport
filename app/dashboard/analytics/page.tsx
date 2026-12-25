import Link from "next/link";
import { and, eq, inArray, sql } from "drizzle-orm";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth/session";
import { db } from "../../../packages/db/src/client";
import { serverClaims, servers } from "../../../packages/db/src/schema";
import AnalyticsCharts, { type SnapPoint, type VotePoint } from "@/components/analytics/AnalyticsCharts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const metadata = {
  title: "Аналитика серверов - GAMEPORT",
  description: "Честные графики онлайна, аптайма и голосов по подтверждённым серверам на основе A2S-снапшотов.",
};

function uuidList(ids: string[]) {
  return sql.join(ids.map((id) => sql`${id}::uuid`), sql`, `);
}

function rowsOf(result: unknown): Array<Record<string, unknown>> {
  const wrapped = result as { rows?: unknown[] };
  const rows = wrapped?.rows ?? (result as unknown[]);
  return Array.isArray(rows) ? (rows as Array<Record<string, unknown>>) : [];
}

export default async function AnalyticsPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login?next=/dashboard/analytics");

  const claims = await db
    .select({ serverId: serverClaims.serverId })
    .from(serverClaims)
    .where(and(eq(serverClaims.userId, user.id), eq(serverClaims.status, "verified")));

  const ids = Array.from(new Set(claims.map((c) => c.serverId)));

  if (ids.length === 0) {
    return (
      <div className="mx-auto max-w-[900px] px-6 py-12">
        <p className="label mb-2">Кабинет владельца</p>
        <h1 className="font-display text-4xl font-black text-white">Аналитика серверов</h1>
        <p className="mt-3 text-[#9AA3AF]">
          Подтверди владение сервером, чтобы видеть честную статистику: онлайн, аптайм и голоса.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link
            href="/dashboard/claim"
            className="inline-flex min-h-[44px] items-center rounded-md bg-[#FF6A00] px-5 py-2.5 text-base font-black text-black transition hover:bg-[#FF8A3D]"
          >
            Подтвердить сервер
          </Link>
          <Link
            href="/dashboard/add-server"
            className="inline-flex min-h-[44px] items-center rounded-md border border-white/15 bg-white/5 px-5 py-2.5 text-base font-bold text-white transition hover:border-[#FF6A00]/50"
          >
            Добавить сервер
          </Link>
        </div>
      </div>
    );
  }

  const owned = await db
    .select({ id: servers.id, name: servers.name })
    .from(servers)
    .where(inArray(servers.id, ids));

  if (owned.length === 0) {
    return (
      <div className="mx-auto max-w-[900px] px-6 py-12">
        <h1 className="font-display text-4xl font-black text-white">Аналитика серверов</h1>
        <p className="mt-3 text-[#9AA3AF]">
          Подтверждённые заявки есть, но серверы уже не найдены в каталоге. Возможно, они были сняты с модерации.
        </p>
        <Link
          href="/dashboard/claim"
          className="mt-8 inline-flex min-h-[44px] items-center rounded-md border border-white/15 bg-white/5 px-5 py-2.5 text-base font-bold text-white transition hover:border-[#FF6A00]/50"
        >
          Перейти к подтверждениям
        </Link>
      </div>
    );
  }

  const since = new Date(Date.now() - 7 * 86400000);
  const inClause = uuidList(ids);

  const snapResult = await db.execute(sql`
    SELECT
      server_id,
      date_trunc('hour', timestamp) AS bucket,
      AVG(players)::int AS players,
      COUNT(*) FILTER (WHERE status = 'online')::int AS online_checks,
      COUNT(*)::int AS total_checks,
      AVG(ping_ms)::int AS ping_ms
    FROM server_status_snapshots
    WHERE server_id IN (${inClause})
      AND timestamp >= ${since}
    GROUP BY server_id, bucket
    ORDER BY bucket ASC, server_id ASC
  `);

  const snapshots: SnapPoint[] = rowsOf(snapResult).map((r) => ({
    serverId: String(r.server_id),
    bucket: new Date(String(r.bucket)).toISOString(),
    players: Number(r.players ?? 0),
    onlineChecks: Number(r.online_checks ?? 0),
    totalChecks: Number(r.total_checks ?? 0),
    pingMs: r.ping_ms == null ? null : Number(r.ping_ms),
  }));

  const voteResult = await db.execute(sql`
    SELECT
      voted_day AS day,
      COUNT(*)::int AS votes
    FROM server_votes
    WHERE server_id IN (${inClause})
      AND voted_at >= ${since}
    GROUP BY voted_day
    ORDER BY voted_day ASC
  `);

  const votes: VotePoint[] = rowsOf(voteResult).map((r) => ({
    day: String(r.day),
    votes: Number(r.votes ?? 0),
  }));

  return (
    <div className="mx-auto max-w-[1100px] px-6 py-12">
      <p className="label mb-2">Кабинет владельца</p>
      <h1 className="font-display text-4xl font-black text-white">Аналитика серверов</h1>
      <p className="mt-3 max-w-2xl text-sm text-[#9AA3AF]">
        Графики строятся только по A2S-снапшотам и реальным голосам за 7 дней.
        Пропуски опроса не подменяются нулями без причины.
      </p>

      <AnalyticsCharts servers={owned} snapshots={snapshots} votes={votes} />
    </div>
  );
}