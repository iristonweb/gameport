import { redirect } from "next/navigation";
import { desc, sql } from "drizzle-orm";
import AdminServersClient from "@/components/admin/AdminServersClient";
import { getCheckedSessionUser } from "@/lib/auth/session-server";
import { resolveAdmin } from "@/lib/admin";
import { db } from "../../../packages/db/src/client";
import { servers, games } from "../../../packages/db/src/schema";
export const dynamic = "force-dynamic";
export const metadata = { title: "Admin / Servers - GAMEPORT", robots: { index: false } };
export default async function Page() {
  const user = await getCheckedSessionUser();
  if (!user) redirect("/login?next=/admin/servers");
  if (!(await resolveAdmin(user))) redirect("/dashboard");
  const [serverRows, gameRows] = await Promise.all([
    db.select().from(servers).orderBy(desc(servers.createdAt)).limit(50),
    db.select({ id: games.id, name: games.name }).from(games).orderBy(games.name),
  ]);
  const [cnt] = await db.select({ c: sql<number>`count(*)::int` }).from(servers);
  return (
    <AdminServersClient
      initialServers={serverRows as never}
      games={gameRows}
      initialTotal={Number(cnt?.c ?? 0)}
    />
  );
}
