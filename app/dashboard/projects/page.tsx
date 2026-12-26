export const dynamic = "force-dynamic";

import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, Layers, Plus, Server as ServerIcon, Shield, Trophy } from "lucide-react";
import { getCheckedSessionUser } from "@/lib/auth/session-server";
import { getProjects } from "@/lib/dashboard/data";

export const metadata = {
  title: "\u041F\u0440\u043E\u0435\u043A\u0442\u044B - GAMEPORT",
};

export default async function ProjectsPage() {
  const user = await getCheckedSessionUser();
  if (!user) redirect("/login?next=/dashboard/projects");

  let list: Awaited<ReturnType<typeof getProjects>> = [];

  try {
    list = (await getProjects(user.id)) ?? [];
  } catch {
    list = [];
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
              {"\u041F\u0440\u043E\u0435\u043A\u0442\u044B"}
            </h2>
            <p className="mt-1 text-sm text-[#9AA3AF]">
              {"\u0421\u0435\u0440\u0432\u0435\u0440\u043D\u044B\u0435 \u0441\u0435\u0442\u0438 \u0438 \u0431\u0440\u0435\u043D\u0434\u044B"}
            </p>
          </div>

          <Link
            href="/dashboard/add-project"
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md bg-[#FF6A00] px-4 py-2 text-sm font-bold text-black transition hover:bg-[#FF8A3D]"
          >
            <Plus className="h-4 w-4" />
            {"\u0421\u043E\u0437\u0434\u0430\u0442\u044C \u043F\u0440\u043E\u0435\u043A\u0442"}
          </Link>
        </div>

        {list.length === 0 ? (
          <div className="rounded-lg border border-dashed border-white/15 p-10 text-center">
            <Layers className="mx-auto h-8 w-8 text-[#9A9186]" />
            <p className="font-display mt-3 text-xl font-black text-white">
              {"\u041F\u0440\u043E\u0435\u043A\u0442\u043E\u0432 \u043D\u0435\u0442"}
            </p>
            <p className="mx-auto mt-2 max-w-md text-sm text-[#9AA3AF]">
              {"\u0421\u043E\u0437\u0434\u0430\u0439 \u043F\u0440\u043E\u0435\u043A\u0442, \u0447\u0442\u043E\u0431\u044B \u043E\u0431\u044A\u0435\u0434\u0438\u043D\u0438\u0442\u044C \u0441\u0435\u0440\u0432\u0435\u0440\u044B \u043E\u0434\u043D\u043E\u0433\u043E \u0431\u0440\u0435\u043D\u0434\u0430"}
            </p>
            <Link
              href="/dashboard/add-project"
              className="mt-5 inline-flex min-h-[44px] items-center gap-2 rounded-md border border-[#FF6A00]/40 bg-[#FF6A00]/10 px-5 text-sm font-bold text-[#FF8A3D] transition hover:bg-[#FF6A00]/20"
            >
              <Plus className="h-4 w-4" />
              {"\u0421\u043E\u0437\u0434\u0430\u0442\u044C \u043F\u0440\u043E\u0435\u043A\u0442"}
            </Link>
          </div>
        ) : (
          <div className="space-y-3">
            {list.map((p) => (
              <Link
                key={p.id}
                href={"/dashboard/projects/" + p.id}
                className="flex items-center gap-4 rounded-lg border border-white/10 bg-[#17171A] p-4 transition hover:border-[#FF6A00]/40 hover:bg-white/[0.04]"
              >
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-lg bg-[#1A1208] font-display text-lg font-black text-[#FFB020] ring-1 ring-white/10">
                  {String(p.name || "?").slice(0, 1).toUpperCase()}
                </span>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <h3 className="font-display truncate text-lg font-bold text-white">
                      {p.name}
                    </h3>
                    {p.verified && (
                      <Shield className="h-4 w-4 shrink-0 text-[#FF6A00]" />
                    )}
                  </div>

                  <p className="label mt-0.5 text-[#9A9186]">
                    {p.verified
                      ? "\u043F\u0440\u043E\u0432\u0435\u0440\u0435\u043D\u043D\u044B\u0439 \u043F\u0440\u043E\u0435\u043A\u0442"
                      : "\u043D\u0430 \u043C\u043E\u0434\u0435\u0440\u0430\u0446\u0438\u0438"}
                  </p>
                </div>

                <div className="hidden items-center gap-6 sm:flex">
                  <div className="text-right">
                    <p className="font-mono text-sm font-bold text-white">
                      {p.servers}
                    </p>
                    <p className="label text-[#9A9186]">
                      {"\u0441\u0435\u0440\u0432\u0435\u0440\u043E\u0432"}
                    </p>
                  </div>

                  <div className="text-right">
                    <p className="flex items-center justify-end gap-1 font-mono text-sm font-bold text-white">
                      <Trophy className="h-3 w-3 text-[#FFB020]" />
                      {p.votes}
                    </p>
                    <p className="label text-[#9A9186]">
                      {"\u0433\u043E\u043B\u043E\u0441\u043E\u0432"}
                    </p>
                  </div>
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
          {"\u041F\u0440\u043E\u0435\u043A\u0442\u044B \u0438 \u0441\u0435\u0440\u0432\u0435\u0440\u044B"}
        </h2>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="rounded-lg border border-white/10 bg-[#17171A] p-4">
            <div className="flex items-center gap-2">
              <Layers className="h-4 w-4 text-[#FFB020]" />
              <p className="font-display text-lg font-bold text-[#FFB020]">
                {"\u041F\u0440\u043E\u0435\u043A\u0442\u044B"}
              </p>
            </div>
            <p className="mt-2 text-sm text-[#9AA3AF]">
              {"\u041F\u0440\u043E\u0435\u043A\u0442 \u043E\u0431\u044A\u0435\u0434\u0438\u043D\u044F\u0435\u0442 \u043D\u0435\u0441\u043A\u043E\u043B\u044C\u043A\u043E \u0441\u0435\u0440\u0432\u0435\u0440\u043E\u0432 \u043E\u0434\u043D\u043E\u0433\u043E \u0431\u0440\u0435\u043D\u0434\u0430."}
            </p>
            <p className="mt-2 text-sm text-[#9AA3AF]">
              {"\u041E\u0442\u043A\u0440\u043E\u0439 \u043F\u0440\u043E\u0435\u043A\u0442, \u0447\u0442\u043E\u0431\u044B \u0434\u043E\u0431\u0430\u0432\u0438\u0442\u044C \u0432 \u043D\u0435\u0433\u043E \u0441\u0435\u0440\u0432\u0435\u0440\u044B."}
            </p>
          </div>

          <div className="rounded-lg border border-white/10 bg-[#17171A] p-4">
            <div className="flex items-center gap-2">
              <ServerIcon className="h-4 w-4 text-[#FFB020]" />
              <p className="font-display text-lg font-bold text-[#FFB020]">
                {"\u0421\u0435\u0440\u0432\u0435\u0440\u044B"}
              </p>
            </div>
            <p className="mt-2 text-sm text-[#9AA3AF]">
              {"\u041E\u0442\u0434\u0435\u043B\u044C\u043D\u044B\u0435 \u043C\u0430\u0448\u0438\u043D\u044B: IP, \u043F\u043E\u0440\u0442, \u043E\u043D\u043B\u0430\u0439\u043D, \u0433\u043E\u043B\u043E\u0441\u0430."}
            </p>
            <Link
              href="/dashboard/servers"
              className="mt-3 inline-flex items-center gap-1.5 text-sm font-bold text-[#FF6A00] transition hover:text-[#FF8A3D]"
            >
              {"\u041C\u043E\u0438 \u0441\u0435\u0440\u0432\u0435\u0440\u044B"}
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}