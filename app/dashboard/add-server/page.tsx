export const dynamic = "force-dynamic";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth/session";
import { db } from "../../../packages/db/src/client";
import { games } from "../../../packages/db/src/schema";
import AddServerForm from "@/components/servers/AddServerForm";
export default async function AddServerPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login?next=/dashboard/add-server");
  const gs = await db.select({ id: games.id, name: games.name, slug: games.slug }).from(games);
  return (
    <div className="mx-auto max-w-[1000px] px-6 py-12">
      <p className="label mb-2">Владельцам серверов</p>
      <h1 className="font-display text-5xl font-black text-white">Добавить сервер</h1>
      <p className="mt-3 max-w-2xl text-sm text-[#9AA3AF]">Внеси сервер в каталог GAMEPORT. После добавления подтверди владение через challenge-токен, чтобы открыть автодонат, API-ключи и управление.</p>
      <div className="mt-8"><AddServerForm games={gs} /></div>
    </div>
  );
}