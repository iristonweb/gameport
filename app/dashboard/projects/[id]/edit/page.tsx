export const dynamic = "force-dynamic";

import { notFound, redirect } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { getCheckedSessionUser } from "@/lib/auth/session-server";
import { db } from "../../../../../packages/db/src/client";
import { projects } from "../../../../../packages/db/src/schema";
import EditProjectForm from "@/components/projects/EditProjectForm";

export const metadata = {
  title: "\u0420\u0435\u0434\u0430\u043a\u0442\u0438\u0440\u043e\u0432\u0430\u0442\u044c \u043F\u0440\u043E\u0435\u043A\u0442 - GAMEPORT",
};

export default async function EditProjectPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await getCheckedSessionUser();
  if (!user) redirect("/login?next=/dashboard/projects");

  const { id } = await params;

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
      })
      .from(projects)
      .where(and(eq(projects.id, id), eq(projects.ownerId, user.id)))
      .limit(1);

    const row = rows[0];
    if (!row) return notFound();

    const project = {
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

    return (
      <div className="mx-auto max-w-[1000px] px-6 py-12">
        <p className="label mb-2">
          {"\u0412\u043B\u0430\u0434\u0435\u043B\u044C\u0446\u0443"}
        </p>
        <h1 className="font-display text-4xl font-black text-white md:text-5xl">
          {"\u0420\u0435\u0434\u0430\u043a\u0442\u0438\u0440\u043e\u0432\u0430\u0442\u044c \u043F\u0440\u043E\u0435\u043A\u0442"}
        </h1>
        <p className="mt-3 max-w-2xl text-sm text-[#9AA3AF]">
          {"\u0418\u0437\u043C\u0435\u043D\u0438 \u043D\u0430\u0437\u0432\u0430\u043D\u0438\u0435, slug, \u043E\u043F\u0438\u0441\u0430\u043D\u0438\u0435, \u043B\u043E\u0433\u043E\u0442\u0438\u043F \u0438 \u043A\u043E\u043D\u0442\u0430\u043A\u0442\u044B \u043F\u0440\u043E\u0435\u043A\u0442\u0430."}
        </p>

        <div className="mt-8">
          <EditProjectForm project={project} />
        </div>
      </div>
    );
  } catch {
    return notFound();
  }
}