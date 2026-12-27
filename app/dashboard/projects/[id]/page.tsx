export const dynamic = "force-dynamic";

import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { desc, eq, inArray } from "drizzle-orm";
import {
  ArrowLeft,
  ExternalLink,
  Globe,
  Layers,
  Pencil,
  Plus,
  Server as ServerIcon,
  Shield,
  Trophy,
} from "lucide-react";
import { getCheckedSessionUser } from "@/lib/auth/session-server";
import { db } from "../../../../packages/db/src/client";
import { games, projects, servers } from "../../../../packages/db/src/schema";

export const metadata = {
  title: "\u041F\u0440\u043E\u0435\u043A\u0442 - GAMEPORT",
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

export default async function ProjectDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await getCheckedSessionUser();
  if (!user) redirect("/login?next=/dashboard/projects");

  const { id } = await params;

  let project: {
    id: string;
    slug: string;
    name: string;
    description: string | null;
    logo: string | null;
    banner: string | null;
    website: string | null;
    discord: string | null;
    vk: string | null;
    isVerified: boolean | null;
  } | null = null;

  try {
    const rows = await db
      .select({
        id: projects.id,
        slug: projects.slug,
        name: projects.name,
        description: projects.description,
        logo: projects.logo,
        banner: projects.banner,
        website: projects.website,
        discord: projects.discord,
        vk: projects.vk,
        isVerified: projects.isVerified,
        ownerId: projects.ownerId,
      })
      .from(projects)
      .where(eq(projects.id, id))
      .limit(1);

    const row = rows[0];
    if (!row) return notFound();
    if (row.ownerId !== user.id) return notFound();

    project = {
      id: String(row.id),
      slug: String(row.slug),
      name: String(row.name),
      description: row.description ?? null,
      logo: row.logo ?? null,
      banner: row.banner ?? null,
      website: row.website ?? null,
      discord: row.discord ?? null,
      vk: row.vk ?? null,
      isVerified: Boolean(row.isVerified),
    };
  } catch {
    return notFound();
  }

  type SrvRow = {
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
  };

  let srvRows: SrvRow[] = [];

  try {
    const list = await db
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
      })
      .from(servers)
      .where(eq(servers.projectId, project.id))
      .orderBy(desc(servers.votes));

    const gameIds = Array.from(
      new Set(list.map((s) => s.gameId).filter((x): x is string => Boolean(x)))
    );

    const gameMap = new Map<string, string>();
    if (gameIds.length > 0) {
      const gs = await db
        .select({ id: games.id, name: games.name })
        .from(games)
        .where(inArray(games.id, gameIds));
      for (const g of gs) gameMap.set(g.id, g.name);
    }

    srvRows = list.map((s) => ({
      id: String(s.id),
      name: String(s.name ?? ""),
      address: String(s.address ?? ""),
      port: Number(s.port ?? 0),
      status: String(s.status ?? "offline"),
      currentPlayers: Number(s.currentPlayers ?? 0),
      maxPlayers: Number(s.maxPlayers ?? 0),
      votes: Number(s.votes ?? 0),
      isVip: Boolean(s.isVip),
      gameName: s.gameId ? gameMap.get(String(s.gameId)) ?? null : null,
    }));
  } catch {
    srvRows = [];
  }

  const totalPlayers = srvRows.reduce((a, s) => a + s.currentPlayers, 0);
  const totalVotes = srvRows.reduce((a, s) => a + s.votes, 0);
  const onlineCount = srvRows.filter((s) => s.status === "online").length;
  const addServerHref = "/dashboard/add-server?projectId=" + project.id;

  return (
    <div className="space-y-6">
      <Link
        href="/dashboard/projects"
        className="inline-flex items-center gap-1.5 text-sm font-bold text-[#9AA3AF] transition hover:text-white"
      >
        <ArrowLeft className="h-4 w-4" />
        {"\u041F\u0440\u043E\u0435\u043A\u0442\u044B"}
      </Link>

      <section className="rounded-xl border border-white/10 bg-[#121214] p-5 md:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex min-w-0 items-start gap-4">
            {project.logo ? (
              <img
                src={project.logo}
                alt={project.name}
                className="h-16 w-16 shrink-0 rounded-xl object-cover ring-1 ring-white/10"
              />
            ) : (
              <span className="grid h-16 w-16 shrink-0 place-items-center rounded-xl bg-[#1A1208] font-display text-2xl font-black text-[#FFB020] ring-1 ring-white/10">
                {project.name.slice(0, 1).toUpperCase()}
              </span>
            )}

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-display truncate text-2xl font-black text-white sm:text-3xl">
                  {project.name}
                </h1>
                {project.isVerified && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#FF6A00]/15 px-2.5 py-1 text-xs font-black text-[#FF6A00]">
                    <Shield className="h-3 w-3" />
                    {"\u041F\u0440\u043E\u0432\u0435\u0440\u0435\u043D\u043D\u044B\u0439"}
                  </span>
                )}
                {!project.isVerified && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-white/5 px-2.5 py-1 text-xs font-black text-[#9A9186]">
                    {"\u041D\u0430 \u043C\u043E\u0434\u0435\u0440\u0430\u0446\u0438\u0438"}
                  </span>
                )}
              </div>

              <p className="label mt-1 font-mono text-[#9A9186]">/{project.slug}</p>

              {project.banner && (
          <div className="mb-6 overflow-hidden rounded-xl border border-white/10 bg-black/20">
            <img src={project.banner} alt="" className="h-48 w-full object-cover md:h-72" />
          </div>
        )}
        {project.description && (
                <p className="mt-3 max-w-2xl whitespace-pre-line text-sm text-[#9AA3AF]">
                  {project.banner && (
          <div className="mb-6 overflow-hidden rounded-xl border border-white/10 bg-black/20">
            <img src={project.banner} alt="" className="h-48 w-full object-cover md:h-72" />
          </div>
        )}
        {project.description}
                </p>
              )}

              <div className="mt-3 flex flex-wrap gap-3">
                {project.website && (
                  <a
                    href={project.website}
                    target="_blank"
                    rel="noopener noreferrer nofollow"
                    className="inline-flex items-center gap-1.5 text-sm font-bold text-[#FF6A00] transition hover:text-[#FF8A3D]"
                  >
                    <Globe className="h-3.5 w-3.5" />
                    {"\u0421\u0430\u0439\u0442"}
                    <ExternalLink className="h-3 w-3" />
                  </a>
                )}
                {project.discord && (
                  <a
                    href={project.discord}
                    target="_blank"
                    rel="noopener noreferrer nofollow"
                    className="inline-flex items-center gap-1.5 text-sm font-bold text-[#FF6A00] transition hover:text-[#FF8A3D]"
                  >
                    Discord
                    <ExternalLink className="h-3 w-3" />
                  </a>
                )}
                {project.vk && (
                  <a
                    href={project.vk}
                    target="_blank"
                    rel="noopener noreferrer nofollow"
                    className="inline-flex items-center gap-1.5 text-sm font-bold text-[#FF6A00] transition hover:text-[#FF8A3D]"
                  >
                    VK
                    <ExternalLink className="h-3 w-3" />
                  </a>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Link
              href={"/dashboard/projects/" + project.id + "/edit"}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md border border-white/15 bg-white/5 px-4 py-2 text-sm font-bold text-white transition hover:border-[#FF6A00]/50"
            >
              <Pencil className="h-4 w-4" />
              {"\u0420\u0435\u0434\u0430\u043a\u0442\u0438\u0440\u043e\u0432\u0430\u0442\u044c"}
            </Link>
            <Link
              href={addServerHref}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md bg-[#FF6A00] px-4 py-2 text-sm font-bold text-black transition hover:bg-[#FF8A3D]"
            >
              <Plus className="h-4 w-4" />
              {"\u0414\u043E\u0431\u0430\u0432\u0438\u0442\u044C \u0441\u0435\u0440\u0432\u0435\u0440"}
            </Link>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-lg border border-white/10 bg-[#17171A] p-4">
            <p className="font-mono text-xl font-black text-white">{srvRows.length}</p>
            <p className="label mt-0.5 text-[#9A9186]">{"\u0441\u0435\u0440\u0432\u0435\u0440\u043E\u0432"}</p>
          </div>
          <div className="rounded-lg border border-white/10 bg-[#17171A] p-4">
            <p className="font-mono text-xl font-black text-[#10B981]">{onlineCount}</p>
            <p className="label mt-0.5 text-[#9A9186]">{"\u043E\u043D\u043B\u0430\u0439\u043D"}</p>
          </div>
          <div className="rounded-lg border border-white/10 bg-[#17171A] p-4">
            <p className="font-mono text-xl font-black text-white">{totalPlayers}</p>
            <p className="label mt-0.5 text-[#9A9186]">{"\u0438\u0433\u0440\u043E\u043A\u043E\u0432"}</p>
          </div>
          <div className="rounded-lg border border-white/10 bg-[#17171A] p-4">
            <p className="font-mono text-xl font-black text-[#FFB020]">{totalVotes}</p>
            <p className="label mt-0.5 text-[#9A9186]">{"\u0433\u043E\u043B\u043E\u0441\u043E\u0432"}</p>
          </div>
        </div>
      </section>

      <section className="rounded-xl border border-white/10 bg-[#121214] p-5 md:p-6">
        <div className="mb-5 flex items-center gap-2">
          <ServerIcon className="h-5 w-5 text-[#FF6A00]" />
          <h2 className="font-display text-xl font-black text-white">
            {"\u0421\u0435\u0440\u0432\u0435\u0440\u044B \u043F\u0440\u043E\u0435\u043A\u0442\u0430"}
          </h2>
        </div>

        {srvRows.length === 0 ? (
          <div className="rounded-lg border border-dashed border-white/15 p-10 text-center">
            <Layers className="mx-auto h-8 w-8 text-[#9A9186]" />
            <p className="font-display mt-3 text-lg font-black text-white">
              {"\u0412 \u044D\u0442\u043E\u043C \u043F\u0440\u043E\u0435\u043A\u0442\u0435 \u043F\u043E\u043A\u0430 \u043D\u0435\u0442 \u0441\u0435\u0440\u0432\u0435\u0440\u043E\u0432"}
            </p>
            <Link
              href={addServerHref}
              className="mt-5 inline-flex min-h-[44px] items-center gap-2 rounded-md border border-[#FF6A00]/40 bg-[#FF6A00]/10 px-5 text-sm font-bold text-[#FF8A3D] transition hover:bg-[#FF6A00]/20"
            >
              <Plus className="h-4 w-4" />
              {"\u0414\u043E\u0431\u0430\u0432\u0438\u0442\u044C \u0441\u0435\u0440\u0432\u0435\u0440"}
            </Link>
          </div>
        ) : (
          <div className="space-y-3">
            {srvRows.map((s) => (
              <Link
                key={s.id}
                href={"/servers/" + s.id}
                className="flex items-center gap-4 rounded-lg border border-white/10 bg-[#17171A] p-4 transition hover:border-[#FF6A00]/40 hover:bg-white/[0.04]"
              >
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-lg bg-[#1A1208] ring-1 ring-white/10">
                  <ServerIcon className="h-5 w-5 text-[#FFB020]" />
                </span>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <h3 className="font-display truncate text-base font-bold text-white">
                      {s.name}
                    </h3>
                    {s.isVip && (
                      <span className="rounded bg-[#FF6A00]/20 px-1.5 py-0.5 text-xs font-black text-[#FF6A00]">
                        VIP
                      </span>
                    )}
                  </div>
                  <p className="label mt-0.5 font-mono text-[#9A9186]">
                    {s.address}:{s.port}
                  </p>
                  {s.gameName && (
                    <p className="label mt-0.5 text-[#9A9186]">{s.gameName}</p>
                  )}
                </div>

                <div className="hidden items-center gap-5 sm:flex">
                  <div className="text-right">
                    <p className="font-mono text-sm font-bold text-white">
                      {s.currentPlayers}/{s.maxPlayers}
                    </p>
                    <p className="label text-[#9A9186]">{"\u0438\u0433\u0440\u043E\u043A\u043E\u0432"}</p>
                  </div>
                  <div className="text-right">
                    <p className="flex items-center justify-end gap-1 font-mono text-sm font-bold text-white">
                      <Trophy className="h-3 w-3 text-[#FFB020]" />
                      {s.votes}
                    </p>
                    <p className="label text-[#9A9186]">{"\u0433\u043E\u043B\u043E\u0441\u043E\u0432"}</p>
                  </div>
                  <span className={"rounded-full px-2.5 py-1 text-xs font-black " + statusClass(s.status)}>
                    {statusText(s.status)}
                  </span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}