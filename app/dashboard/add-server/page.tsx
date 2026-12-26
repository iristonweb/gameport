export const dynamic = "force-dynamic";

import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth/session";
import { db } from "../../../packages/db/src/client";
import { games } from "../../../packages/db/src/schema";
import AddServerForm from "@/components/servers/AddServerForm";

export const metadata = {
  title: "\u0414\u043E\u0431\u0430\u0432\u0438\u0442\u044C \u0441\u0435\u0440\u0432\u0435\u0440 - GAMEPORT",
};

export default async function AddServerPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login?next=/dashboard/add-server");

  const gs = await db
    .select({
      id: games.id,
      name: games.name,
      slug: games.slug,
    })
    .from(games);

  return (
    <div className="mx-auto max-w-[1000px] px-6 py-12">
      <p className="label mb-2">
        {"\u0412\u043B\u0430\u0434\u0435\u043B\u044C\u0446\u0430\u043C \u0441\u0435\u0440\u0432\u0435\u0440\u043E\u0432"}
      </p>

      <h1 className="font-display text-5xl font-black text-white">
        {"\u0414\u043E\u0431\u0430\u0432\u0438\u0442\u044C \u0441\u0435\u0440\u0432\u0435\u0440"}
      </h1>

      <p className="mt-3 max-w-2xl text-sm text-[#9AA3AF]">
        {"\u0412\u043D\u0435\u0441\u0438 \u0441\u0435\u0440\u0432\u0435\u0440 \u0432 \u043A\u0430\u0442\u0430\u043B\u043E\u0433 GAMEPORT. \u041F\u043E\u0441\u043B\u0435 \u0434\u043E\u0431\u0430\u0432\u043B\u0435\u043D\u0438\u044F \u043F\u0440\u043E\u0439\u0434\u0438 \u043F\u043E\u0434\u0442\u0432\u0435\u0440\u0436\u0434\u0435\u043D\u0438\u0435 \u0432\u043B\u0430\u0434\u0435\u043D\u0438\u044F."}
      </p>

      <div className="mt-8">
        <AddServerForm games={gs} />
      </div>
    </div>
  );
}