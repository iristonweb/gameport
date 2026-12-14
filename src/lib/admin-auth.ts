import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
const ADMIN_EMAILS = (process.env.ADMIN_EMAILS ?? "").split(",").map(e => e.trim().toLowerCase()).filter(Boolean);
export async function requireAdmin() {
  const session = await getServerSession(authOptions);
  const email = (session?.user?.email ?? "").toLowerCase();
  if (!email) return { ok: false, status: 401, error: "Не авторизован" };
  if (ADMIN_EMAILS.length > 0 && !ADMIN_EMAILS.includes(email)) {
    return { ok: false, status: 403, error: "Нет прав" };
  }
  return { ok: true, email };
}