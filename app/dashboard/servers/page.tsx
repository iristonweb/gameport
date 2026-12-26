export const dynamic = "force-dynamic";

import Link from "next/link";
import { redirect } from "next/navigation";
import { desc, eq, inArray } from "drizzle-orm";
import { ArrowRight, Layers, Plus, Server, Shield } from "lucide-react";
import { getCheckedSessionUser } from "@/lib/auth/session-server";
import { db } from "../../../packages/db/src/client";
import {
  games,
  projects,
  serverClaims,
  serverModeration,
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
  claimed: boolean;
  gameName: string | null;
  projectId: string | null;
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
    const idSet = new Set<string>();
    const claimedSet = new Set<string>();

    const claims = await db
      .select({ serverId: serverClaims.serverId })
      .from(serverClaims)
      .where(eq(serverClaims.userId, user.id));

    for (const c of claims) {
      const sid = String(c.serverId);
      idSet.add(sid);
      claimedSet.add(sid);
    }

    try {
      const mods = await db
        .select({ serverId: serverModeration.serverId })
        .from(serverModeration)
        .where(eq(serverModeration.submitterId, user.id));
      for (const m of mods) idSet.add(String(m.serverId));
    } catch {}

    const myProjects = await db
      .select({ id: projects.id, name: projects.name })
      .from(projects)
      .where(eq(projects.ownerId, user.id));

    const projectMap = new Map<string, string>();
    for (const p of myProjects) projectMap.set(String(p.id), String(p.name));

    const projectIds = myProjects.map((p) => p.id);
    if (projectIds.length > 0) {
      const ps = await db
        .select({ id: servers.id })
        .from(servers)
        .where(inArray(servers.projectId, projectIds));
      for (const s of ps) idSet.add(String(s.id));
    }

    const ids = Array.from(idSet);

    if (ids.length > 0) {
      const srvs = await db
        .select({
          id: servers.id,
          name: servers.name,
          address: servers.address,
          port: servers.port,
          status: servers.status,
          currentPlayers: servers.currentPlayers,
          maxPlayers: servers.maxPlayers,
          votes: servers.votes,
          isVip: servers.isVip,
          gameId: servers.gameId,
          projectId: servers.projectId,
        })
        .from(servers)
        .where(inArray(servers.id, ids))
        .orderBy(desc(servers.votes));

      const gameIds = Array.from(
        new Set(srvs.map((s) => s.gameId).filter((x): x is string => Boolean(x)))
      );

      const gameMap = new Map<string, string>();
      if (gameIds.length > 0) {
        const gs = await db
          .select({ id: games.id, name: games.name })
          .from(games)
          .where(inArray(games.id, gameIds));
        for (const g of gs) gameMap.set(g.id, g.name);
      }

      const extraProjectIds = Array.from(
        new Set(
          srvs
            .map((s) => s.projectId)
            .filter((x): x is string => Boolean(x))
            .filter((x) => !projectMap.has(String(x)))
        )
      );

      if (extraProjectIds.length > 0) {
        const ps2 = await db
          .select({ id: projects.id, name: projects.name })
          .from(projects)
          .where(inArray(projects.id, extraProjectIds));
        for (const p of ps2) projectMap.set(String(p.id), String(p.name));
      }

      rows = srvs.map((s) => {
        const sid = String(s.id);
        const pid = s.projectId ? String(s.projectId) : null;
        return {
          id: sid,
          name: String(s.name ?? ""),
          address: String(s.address ?? ""),
          port: Number(s.port ?? 0),
          status: String(s.status ?? "offline"),
          currentPlayers: Number(s.currentPlayers ?? 0),
          maxPlayers: Number(s.maxPlayers ?? 0),
          votes: Number(s.votes ?? 0),
          isVip: Boolean(s.isVip),
          claimed: claimedSet.has(sid),
          gameName: s.gameId ? gameMap.get(String(s.gameId)) ?? null : null,
          projectId: pid,
          projectName: pid ? projectMap.get(pid) ?? null : null,
        };
      });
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
              {"\u041F\u0440\u0438\u0432\u044F\u0437\u0430\u043D\u043D\u044B\u0435, \u043E\u0442\u043F\u0440\u0430\u0432\u043B\u0435\u043D\u043D\u044B\u0435 \u0438 \u0441\u0435\u0440\u0432\u0435\u0440\u044B \u0442\u0432\u043E\u0438\u0445 \u043F\u0440\u043E\u0435\u043A\u0442\u043E\u0432"}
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
                href={"/servers/" + row.id}
                className="flex items-center gap-4 rounded-lg border border-white/10 bg-[#17171A] p-4 transition hover:border-[#FF6A00]/40 hover:bg-white/[0.04]"
              >
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-lg bg-[#1A1208] ring-1 ring-white/10">
                  <Server className="h-5 w-5 text-[#FFB020]" />
                </span>

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-display truncate text-lg font-bold text-white">
                      {row.name}
                    </h3>
                    {row.isVip && (
                      <span className="rounded bg-[#FF6A00]/20 px-1.5 py-0.5 text-xs font-black text-[#FF6A00]">
                        VIP
                      </span>
                    )}
                    {row.claimed && (
                      <span className="inline-flex items-center gap-1 rounded bg-[#10B981]/15 px-1.5 py-0.5 text-xs font-black text-[#10B981]">
                        <Shield className="h-3 w-3" />
                        {"\u043F\u0440\u0438\u0432\u044F\u0437\u0430\u043D"}
                      </span>
                    )}
                    {!row.claimed && (
                      <span className="rounded bg-white/5 px-1.5 py-0.5 text-xs font-black text-[#9A9186]">
                        {"\u043D\u0430 \u043C\u043E\u0434\u0435\u0440\u0430\u0446\u0438\u0438"}
                      </span>
                    )}
                  </div>

                  <p className="label mt-0.5 font-mono text-[#9A9186]">
                    {row.address}:{row.port}
                  </p>

                  <div className="mt-1 flex flex-wrap gap-3 text-xs text-[#9A9186]">
                    {row.gameName && <span>{row.gameName}</span>}
                    {row.projectName && row.projectId && (
                      <span className="inline-flex items-center gap-1">
                        <Layers className="h-3 w-3" />
                        {row.projectName}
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
                      {"\u0438\u0433\u0440\u043E\u043A\u043E\u0432"}
                    </p>
                  </div>

                  <div className="text-right">
                    <p className="font-mono text-sm font-bold text-white">{row.votes}</p>
                    <p className="label text-[#9A9186]">
                      {"\u0433\u043E\u043B\u043E\u0441\u043E\u0432"}
                    </p>
                  </div>

                  <span
                    className={
                      "rounded-full px-2.5 py-1 text-xs font-black " + statusClass(row.status)
                    }
                  >
                    {statusText(row.status)}
                  </span>
                </div>

                <ArrowRight className="h-4 w-4 shrink-0 text-[#9A9186]" />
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
              {"\u041E\u0442\u0434\u0435\u043B\u044C\u043D\u044B\u0435 \u043C\u0430\u0448\u0438\u043D\u044B: IP, \u043F\u043E\u0440\u0442, \u043E\u043D\u043B\u0430\u0439\u043D, \u0433\u043E\u043B\u043E\u0441\u0430."}
            </p>
          </div>

          <div className="rounded-lg border border-white/10 bg-[#17171A] p-4">
            <p className="font-display text-lg font-bold text-[#FFB020]">
              {"\u041F\u0440\u043E\u0435\u043A\u0442\u044B"}
            </p>
            <p className="mt-2 text-sm text-[#9AA3AF]">
              {"\u0411\u0440\u0435\u043D\u0434 \u0438\u043B\u0438 \u0441\u0435\u0442\u044C, \u043E\u0431\u044A\u0435\u0434\u0438\u043D\u044F\u044E\u0449\u0430\u044F \u043D\u0435\u0441\u043A\u043E\u043B\u044C\u043A\u043E \u0441\u0435\u0440\u0432\u0435\u0440\u043E\u0432."}
            </p>
            <Link
              href="/dashboard/projects"
              className="mt-3 inline-flex items-center gap-1.5 text-sm font-bold text-[#FF6A00] transition hover:text-[#FF8A3D]"
            >
              {"\u041C\u043E\u0438 \u043F\u0440\u043E\u0435\u043A\u0442\u044B"}
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}