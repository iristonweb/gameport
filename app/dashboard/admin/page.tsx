import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth/session";
import { resolveAdmin } from "@/lib/admin";
import AdminClient from "@/components/admin/AdminClient";
export const metadata = { title: "Админка - ЛК - GAMEPORT", robots: { index: false } };
export default async function DashboardAdminPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login?next=/dashboard/admin");
  if (!(await resolveAdmin(user))) redirect("/dashboard");
  return <AdminClient />;
}