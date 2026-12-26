export const dynamic = "force-dynamic";

import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { getCheckedSessionUser } from "@/lib/auth/session-server";
import AddProjectForm from "@/components/projects/AddProjectForm";

export const metadata = {
  title: "\u0421\u043E\u0437\u0434\u0430\u0442\u044C \u043F\u0440\u043E\u0435\u043A\u0442 - GAMEPORT",
};

export default async function AddProjectPage() {
  const user = await getCheckedSessionUser();
  if (!user) redirect("/login?next=/dashboard/add-project");

  return (
    <div className="space-y-6">
      <Link
        href="/dashboard/projects"
        className="inline-flex items-center gap-1.5 text-sm font-bold text-[#9AA3AF] transition hover:text-white"
      >
        <ArrowLeft className="h-4 w-4" />
        {"\u041F\u0440\u043E\u0435\u043A\u0442\u044B"}
      </Link>

      <div>
        <p className="label mb-1 text-[#9AA3AF]">{"\u0412\u043B\u0430\u0434\u0435\u043B\u044C\u0446\u0443"}</p>
        <h1 className="font-display text-3xl font-black text-white sm:text-4xl">
          {"\u0421\u043E\u0437\u0434\u0430\u0442\u044C \u043F\u0440\u043E\u0435\u043A\u0442"}
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-[#9AA3AF]">
          {"\u041F\u0440\u043E\u0435\u043A\u0442 \u043E\u0431\u044A\u0435\u0434\u0438\u043D\u044F\u0435\u0442 \u043D\u0435\u0441\u043A\u043E\u043B\u044C\u043A\u043E \u0441\u0435\u0440\u0432\u0435\u0440\u043E\u0432 \u043E\u0434\u043D\u043E\u0433\u043E \u0431\u0440\u0435\u043D\u0434\u0430. \u041F\u043E\u0441\u043B\u0435 \u0441\u043E\u0437\u0434\u0430\u043D\u0438\u044F \u0434\u043E\u0431\u0430\u0432\u044C \u0432 \u043D\u0435\u0433\u043E \u0441\u0435\u0440\u0432\u0435\u0440\u044B."}
        </p>
      </div>

      <AddProjectForm />
    </div>
  );
}