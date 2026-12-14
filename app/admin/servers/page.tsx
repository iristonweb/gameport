import AdminServersClient from "@/components/admin/AdminServersClient";
import { db } from "../../../packages/db/src/client";
import { servers, games } from "../../../packages/db/src/schema";
import { desc } from "drizzle-orm";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
export const dynamic = "force-dynamic";
export default async function Page() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.email) redirect("/api/auth/signin");
  const adminEmails = (process.env.ADMIN_EMAILS ?? "").split(",").map(e => e.trim().toLowerCase());
  if (adminEmails.length > 0 && !adminEmails.includes(session.user.email.toLowerCase())) redirect("/");
  const [serverRows, gameRows] = await Promise.all([
    db.select().from(servers).orderBy(desc(servers.createdAt)).limit(50),
    db.select({ id: games.id, name: games.name }).from(games).orderBy(games.name),
  ]);
  const totalResult = await db.select({ c: servers.id }).from(servers);
  return <AdminServersClient initialServers={serverRows as any} games={gameRows} initialTotal={totalResult.length} />;
}