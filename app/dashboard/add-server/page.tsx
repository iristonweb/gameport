export const dynamic = "force-dynamic";

import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { getCheckedSessionUser } from "@/lib/auth/session-server";
import { db } from "../../../packages/db/src/client";
import { projects } from "../../../packages/db/src/schema";
import AddServerForm from "@/components/servers/AddServerForm";

export const metadata = {
  title: "\u0414\u043E\u0431\u0430\u0432\u0438\u0442\u044C \u0441\u0435\u0440\u0432\u0435\u0440 - GAMEPORT",
};

export default async function AddServerPage({
  searchParams,
}: {
  searchParams: Promise<{ projectId?: string }>;
}) {
  const user = await getCheckedSessionUser();
  if (!user) redirect("/login?next=/dashboard/add-server");

  const sp = await searchParams;

  const myProjects = await db
    .select({ id: projects.id, name: projects.name })
    .from(projects)
    .where(eq(projects.ownerId, user.id));

  if (myProjects.length === 0) {
    redirect("/dashboard/add-project");
  }

  let defaultProjectId: string | undefined;
  let projectNotFound = false;

  if (sp.projectId) {
    const owned = myProjects.find((p) => String(p.id) === String(sp.projectId));
    if (owned) defaultProjectId = String(owned.id);
    else projectNotFound = true;
  }

  return (
    <div className="mx-auto max-w-[1000px] px-6 py-12">
      <p className="label mb-2">
        {"\u0412\u043B\u0430\u0434\u0435\u043B\u044C\u0446\u0430\u043C \u0441\u0435\u0440\u0432\u0435\u0440\u043E\u0432"}
      </p>
      <h1 className="font-display text-5xl font-black text-white">
        {"\u0414\u043E\u0431\u0430\u0432\u0438\u0442\u044C \u0441\u0435\u0440\u0432\u0435\u0440"}
      </h1>
      <p className="mt-3 max-w-2xl text-sm text-[#9AA3AF]">
        {"\u0421\u0435\u0440\u0432\u0435\u0440 \u0434\u043E\u0431\u0430\u0432\u043B\u044F\u0435\u0442\u0441\u044F \u0432 \u0432\u044B\u0431\u0440\u0430\u043D\u043D\u044B\u0439 \u043F\u0440\u043E\u0435\u043A\u0442. \u0412\u043B\u0430\u0434\u0435\u043B\u0435\u0446 \u043F\u0440\u043E\u0435\u043A\u0442\u0430 \u0430\u0432\u0442\u043E\u043C\u0430\u0442\u0438\u0447\u0435\u0441\u043A\u0438 \u0443\u043F\u0440\u0430\u0432\u043B\u044F\u0435\u0442 \u0432\u0441\u0435\u043C\u0438 \u0441\u0435\u0440\u0432\u0435\u0440\u0430\u043C\u0438 \u0432 \u043D\u0451\u043C."}
      </p>
      <div className="mt-8">
        <AddServerForm
          projects={myProjects}
          defaultProjectId={defaultProjectId}
          projectNotFound={projectNotFound}
        />
      </div>
    </div>
  );
}