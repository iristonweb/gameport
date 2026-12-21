import { getCheckedSessionUser } from "@/lib/auth/session-server";
import { resolveAdmin } from "@/lib/admin";
export async function requireAdmin() {
  const user = await getCheckedSessionUser();
  if (!user) return { ok: false as const, status: 401, error: "UNAUTHORIZED" };
  if (!(await resolveAdmin(user))) return { ok: false as const, status: 403, error: "FORBIDDEN" };
  return { ok: true as const, status: 200, error: "", user };
}
