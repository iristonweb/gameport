export const dynamic = "force-dynamic";

import Link from "next/link";
import { redirect } from "next/navigation";
import { eq, inArray } from "drizzle-orm";
import { Plus, Server, Shield } from "lucide-react";
import { getCheckedSessionUser } from "@/lib/auth/session-server";
import { db } from "../../../packages/db/src/client";
import {
  games,
  projects,
  serverClaims,
  servers,
} from "../../../packages/db/src/schema";

export const metadata = {
  title: "\u041C\u043E\u0438 \u0441\u0435\u0440\u0432\u0435\u0440\u044B - GAMEPORT",
};

type Row = {
  id: string;
  name: string;
  address: string;
  port: number;
  status: string;
  currentPlayers: number;
  maxPlayers: number;
  votes: number;
  isVip: boolean;
  gameName: string | null;
  projectName: string | null;
};

function statusText(status: string): string {
  if (status === "online") return "\u041E\u043D\u043B\u0430\u0439\u043D";
  if (status === "offline") return "\u041E\u0444\u0444\u043B\u0430\u0439\u043D";
  return "\u041E\u0431\u0441\u043B\u0443\u0436\u0438\u0432\u0430\u043D\u0438\u0435";
}

function statusClass(status: string): string {
  if (status === "online") return "bg-[#10B981]/20 text-[#10B981]";
  if (status === "offline") return "bg-[#FF4D4D]/20 text-[#FF4D4D]";
  return "bg-[#FFB020]/20 text-[#FFB020]";
}

export default async function ServersPage() {
  const user = await getCheckedSessionUser();
  if (!user) redirect("/login?next=/dashboard/servers");

  let rows: Row[] = [];

  try {
    const claims = await db
      .select({ serverId: serverClaims.serverId })
      .from(serverClaims)
      .where(eq(serverClaims.userId, user.id));

    const ids = claims.map((c) => c.serverId).filter(Boolean);

    if (ids.length > 0) {
      const srvs = await db
        .select()
        .from(servers)
        .where(inArray(servers.id, ids));

      const gameIds = Array.from(
        new Set(
          srvs
            .map((s) => s.gameId)
            .filter((x): x is string => Boolean(x))
        )
      );

      const gamesMap = new Map<string, string>();
      if (gameIds.length > 0) {
        const gs = await db
          .select({ id: games.id, name: games.name })
          .from(games)
          .where(inArray(games.id, gameIds));

        for (const g of gs) gamesMap.set(g.id, g.name);
      }

      const projectIds = Array.from(
        new Set(
          srvs
            .map((s) => s.projectId)
            .filter((x): x is string => Boolean(x))
        )
      );

      const projectsMap = new Map<string, string>();
      if (projectIds.length > 0) {
        const ps = await db
          .select({ id: projects.id, name: projects.name })
          .from(projects)
          .where(inArray(projects.id, projectIds));

        for (const p of ps) projectsMap.set(p.id, p.name);
      }

      rows = srvs.map((s) => ({
        id: String(s.id),
        name: String(s.name ?? ""),
        address: String(s.address ?? ""),
        port: Number(s.port ?? 0),
        status: String(s.status ?? "offline"),
        currentPlayers: Number(s.currentPlayers ?? 0),
        maxPlayers: Number(s.maxPlayers ?? 0),
        votes: Number(s.votes ?? 0),
        isVip: Boolean(s.isVip),
        gameName: s.gameId ? gamesMap.get(String(s.gameId)) ?? null : null,
        projectName: s.projectId ? projectsMap.get(String(s.projectId)) ?? null : null,
      }));
    }
  } catch {
    rows = [];
  }

  return (
    <div className="space-y-6">
      <section className="rounded-xl border border-white/10 bg-[#121214] p-5 md:p-6">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="label mb-1 text-[#9AA3AF]">
              {"\u0412\u043B\u0430\u0434\u0435\u043B\u044C\u0446\u0443"}
            </p>
            <h2 className="font-display text-2xl font-black text-white">
              {"\u041C\u043E\u0438 \u0441\u0435\u0440\u0432\u0435\u0440\u044B"}
            </h2>
            <p className="mt-1 text-sm text-[#9AA3AF]">
              {"\u0421\u0435\u0440\u0432\u0435\u0440\u044B, \u043F\u0440\u0438\u0432\u044F\u0437\u0430\u043D\u043D\u044B\u0435 \u043A \u0442\u0432\u043E\u0435\u043C\u0443 \u0430\u043A\u043A\u0430\u0443\u043D\u0442\u0443"}
            </p>
          </div>

          <Link
            href="/dashboard/add-server"
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md bg-[#FF6A00] px-4 py-2 text-sm font-bold text-black transition hover:bg-[#FF8A3D]"
          >
            <Plus className="h-4 w-4" />
            {"\u0414\u043E\u0431\u0430\u0432\u0438\u0442\u044C \u0441\u0435\u0440\u0432\u0435\u0440"}
          </Link>
        </div>

        {rows.length === 0 ? (
          <div className="rounded-lg border border-dashed border-white/15 p-10 text-center">
            <Server className="mx-auto h-8 w-8 text-[#9A9186]" />
            <p className="font-display mt-3 text-xl font-black text-white">
              {"\u0421\u0435\u0440\u0432\u0435\u0440\u043E\u0432 \u043D\u0435\u0442"}
            </p>
            <p className="mt-2 text-sm text-[#9AA3AF]">
              {"\u0414\u043E\u0431\u0430\u0432\u044C \u043F\u0435\u0440\u0432\u044B\u0439 \u0441\u0435\u0440\u0432\u0435\u0440"}
            </p>
            <Link
              href="/dashboard/add-server"
              className="mt-5 inline-flex min-h-[44px] items-center gap-2 rounded-md border border-[#FF6A00]/40 bg-[#FF6A00]/10 px-5 text-sm font-bold text-[#FF8A3D] transition hover:bg-[#FF6A00]/20"
            >
              <Plus className="h-4 w-4" />
              {"\u0414\u043E\u0431\u0430\u0432\u0438\u0442\u044C \u0441\u0435\u0440\u0432\u0435\u0440"}
            </Link>
          </div>
        ) : (
          <div className="space-y-3">
            {rows.map((row) => (
              <Link
                key={row.id}
                href={`/servers/${row.id}`}
                className="flex items-center gap-4 rounded-lg border border-white/10 bg-[#17171A] p-4 transition hover:border-[#FF6A00]/40 hover:bg-white/[0.04]"
              >
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-lg bg-[#1A1208] ring-1 ring-white/10">
                  <Server className="h-5 w-5 text-[#FFB020]" />
                </span>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <h3 className="font-display truncate text-lg font-bold text-white">
                      {row.name}
                    </h3>
                    {row.isVip && (
                      <span className="inline-flex items-center gap-1 rounded bg-[#FF6A00]/20 px-1.5 py-0.5 text-xs font-black text-[#FF6A00]">
                        <Shield className="h-3 w-3" />
                        VIP
                      </span>
                    )}
                  </div>

                  <p className="label mt-0.5 font-mono text-[#9A9186]">
                    {row.address}:{row.port}
                  </p>

                  <div className="mt-1 flex flex-wrap gap-2 text-xs text-[#9A9186]">
                    {row.gameName && (
                      <span>
                        {"\u0418\u0433\u0440\u0430"}: {row.gameName}
                      </span>
                    )}
                    {row.projectName && (
                      <span>
                        {"\u041F\u0440\u043E\u0435\u043A\u0442"}: {row.projectName}
                      </span>
                    )}
                  </div>
                </div>

                <div className="hidden items-center gap-5 sm:flex">
                  <div className="text-right">
                    <p className="font-mono text-sm font-bold text-white">
                      {row.currentPlayers}/{row.maxPlayers}
                    </p>
                    <p className="label text-[#9A9186]">
                      {"\u0418\u0433\u0440\u043E\u043A\u043E\u0432"}
                    </p>
                  </div>

                  <div className="text-right">
                    <p className="font-mono text-sm font-bold text-white">
                      {row.votes}
                    </p>
                    <p className="label text-[#9A9186]">
                      {"\u0413\u043E\u043B\u043E\u0441\u043E\u0432"}
                    </p>
                  </div>

                  <span
                    className={`rounded-full px-2.5 py-1 text-xs font-black ${statusClass(
                      row.status
                    )}`}
                  >
                    {statusText(row.status)}
                  </span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>

      <section className="rounded-xl border border-white/10 bg-[#121214] p-5 md:p-6">
        <p className="label mb-1 text-[#9AA3AF]">
          {"\u041A\u0430\u043A \u044D\u0442\u043E \u0440\u0430\u0431\u043E\u0442\u0430\u0435\u0442"}
        </p>
        <h2 className="font-display mb-4 text-2xl font-black text-white">
          {"\u0421\u0435\u0440\u0432\u0435\u0440\u044B \u0438 \u043F\u0440\u043E\u0435\u043A\u0442\u044B"}
        </h2>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="rounded-lg border border-white/10 bg-[#17171A] p-4">
            <p className="font-display text-lg font-bold text-[#FFB020]">
              {"\u0421\u0435\u0440\u0432\u0435\u0440\u044B"}
            </p>
            <p className="mt-2 text-sm text-[#9AA3AF]">
              {"\u0421\u0435\u0440\u0432\u0435\u0440\u044B: \u043E\u0442\u0434\u0435\u043B\u044C\u043D\u044B\u0435 \u043C\u0430\u0448\u0438\u043D\u044B"}
            </p>
          </div>

          <div className="rounded-lg border border-white/10 bg-[#17171A] p-4">
            <p className="font-display text-lg font-bold text-[#FFB020]">
              {"\u041F\u0440\u043E\u0435\u043A\u0442\u044B"}
            </p>
            <p className="mt-2 text-sm text-[#9AA3AF]">
              {"\u041F\u0440\u043E\u0435\u043A\u0442\u044B: \u0441\u0435\u0442\u0438 \u0438 \u0431\u0440\u0435\u043D\u0434\u044B"}
            </p>
          </div>
        </div>

        <p className="mt-4 text-sm text-[#9AA3AF]">
          <Link
            href="/dashboard/projects"
            className="font-bold text-[#FF6A00] transition hover:text-[#FF8A3D]"
          >
            {"\u041F\u0440\u043E\u0435\u043A\u0442\u044B"}
          </Link>
          {" \u043F\u043E\u043A\u0430\u0437\u044B\u0432\u0430\u044E\u0442 \u043E\u0431\u044A\u0435\u0434\u0438\u043D\u0451\u043D\u043D\u044B\u0435 \u0441\u0435\u0440\u0432\u0435\u0440\u044B, \u0430 \u0443\u043F\u0440\u0430\u0432\u043B\u044F\u0442\u044C \u043A\u0430\u0436\u0434\u044B\u043C \u0441\u0435\u0440\u0432\u0435\u0440\u043E\u043C \u043B\u0443\u0447\u0448\u0435 \u0437\u0434\u0435\u0441\u044C."}
        </p>
      </section>
    </div>
  );
}