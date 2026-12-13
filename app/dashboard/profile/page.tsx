import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { AlertTriangle, CheckCircle2, Gamepad2, ShieldCheck, WifiOff } from "lucide-react";
import { getCheckedSessionUser } from "@/lib/auth/session-server";
import ProfileAvatarUploader from "@/components/profile/ProfileAvatarUploader";
import ProfileEmailForm from "@/components/profile/ProfileEmailForm";
import ProfileNameForm from "@/components/profile/ProfileNameForm";
import ProfilePasswordForm from "@/components/profile/ProfilePasswordForm";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const metadata = { title: "Профиль - GAMEPORT" };
const ERRORS: Record<string, string> = {
  steam_already_bound: "Этот Steam-аккаунт уже привязан к другому профилю GAMEPORT.",
  assertion_invalid: "Steam не подтвердил подпись входа. Попробуй ещё раз.",
  state_mismatch: "Сессия привязки устарела. Начни привязку заново.",
  steam_unreachable: "Steam временно недоступен. Повтори через минуту.",
  db_unavailable: "База данных недоступна. Повтори через минуту.",
};
type ProfileData = {
  steamId: string | null;
  name: string;
  avatar: string | null;
  role: string;
  email: string | null;
  hasLocalAccount: boolean;
  steamBound: boolean;
  discordLinked: boolean;
  telegramLinked: boolean;
};
async function loadProfileData(userId: string): Promise<ProfileData | null> {
  try {
    // Lazy import to avoid top-level module throw if DATABASE_URL missing
    const { db } = await import("../../../packages/db/src/client");
    const { users, localAccounts } = await import("../../../packages/db/src/schema");
    const [u] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
    if (!u) return null;
    let local: { email: string | null } | null = null;
    try {
      const [l] = await db
        .select({ email: localAccounts.email })
        .from(localAccounts)
        .where(eq(localAccounts.userId, userId))
        .limit(1);
      local = l ?? null;
    } catch {
      // localAccounts table might not exist yet
    }
    const steamId = u.steamId ? String(u.steamId) : null;
    const steamBound = !!steamId && !steamId.startsWith("local:") && /^7656119\d{10}$/.test(steamId);
    return {
      steamId,
      name: String(u.name ?? "Игрок"),
      avatar: String(u.customImage ?? u.image ?? "") || null,
      role: String(u.role ?? "user"),
      email: local?.email ?? u.email ?? null,
      hasLocalAccount: !!local,
      steamBound,
      discordLinked: false,
      telegramLinked: false,
    };
  } catch (error) {
    console.error("[profile] DB load failed:", error instanceof Error ? error.message : "unknown");
    return null;
  }
}
export default async function ProfilePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  // 1. Session check (already validated by proxy + layout)
  const session = await getCheckedSessionUser();
  if (!session) redirect("/login?next=/dashboard/profile");
  // 2. Parse search params safely
  let sp: Record<string, string | string[] | undefined> = {};
  try {
    sp = await searchParams;
  } catch {}
  const error = sp.error ? ERRORS[String(sp.error)] ?? "Неизвестная ошибка." : null;
  const boundOk = sp.bound === "1";
  // 3. Load profile data with full resilience
  const data = await loadProfileData(session.id);
  // 4. If DB completely unavailable, show degraded view
  if (!data) {
    return (
      <div className="space-y-6">
        <div className="rounded-xl border border-[#F59E0B]/30 bg-[#F59E0B]/10 p-5 md:p-6">
          <div className="mb-3 inline-flex items-center gap-2 text-sm font-black text-[#F59E0B]">
            <WifiOff className="h-4 w-4" />
            Данные профиля временно недоступны
          </div>
          <p className="text-sm text-[#FCE7B0]">
            Не удалось загрузить профиль из базы данных. Это может быть временный сбой.
            Попробуй обновить страницу через минуту.
          </p>
          <p className="mt-2 text-xs text-[#9AA3AF]">
            Session: {session.name} ({session.id.slice(0, 8)}...)
          </p>
        </div>
        {/* Still render name form using session data as fallback */}
        <ProfileNameForm initialName={session.name} />
      </div>
    );
  }
  const ring: "none" | "pro" | "vip" | "admin" =
    data.role === "admin" || data.role === "owner"
      ? "admin"
      : data.steamBound
        ? "pro"
        : "none";
  const storageConfigured = !!process.env.BLOB_READ_WRITE_TOKEN;
  const bindHref = "/api/auth/steam/login?next=" + encodeURIComponent("/dashboard/profile");
  return (
    <div className="space-y-6">
      {boundOk && (
        <div className="rounded-xl border border-[#10B981]/30 bg-[#10B981]/10 p-4 text-sm font-bold text-[#34D399]">
          <CheckCircle2 className="mr-2 inline h-4 w-4" />
          Steam успешно привязан к аккаунту.
        </div>
      )}
      {error && (
        <div className="rounded-xl border border-[#FF4D4D]/30 bg-[#FF4D4D]/10 p-4 text-sm font-bold text-[#FFB3B3]">
          <AlertTriangle className="mr-2 inline h-4 w-4" />
          {error}
        </div>
      )}
      {/* Profile header */}
      <div className="rounded-xl border border-white/10 bg-[#121214] p-5 md:p-6">
        <div className="flex flex-wrap items-center gap-4">
          <div className="min-w-0">
            <p className="label mb-1 text-[#9AA3AF]">Профиль аккаунта</p>
            <h1 className="font-display text-3xl font-black text-white">{data.name}</h1>
            <p className="mt-1 text-sm text-[#9AA3AF]">
              {data.steamBound ? "Steam привязан" : "Steam не привязан - часть функций недоступна"}
            </p>
          </div>
          <div className="ml-auto">
            {data.steamBound ? (
              <span className="inline-flex items-center gap-2 rounded-full bg-[#10B981]/15 px-3 py-1.5 text-xs font-black text-[#34D399]">
                <CheckCircle2 className="h-3.5 w-3.5" />
                STEAM BOUND
              </span>
            ) : (
              <span className="inline-flex items-center gap-2 rounded-full bg-[#F59E0B]/15 px-3 py-1.5 text-xs font-black text-[#F59E0B]">
                <AlertTriangle className="h-3.5 w-3.5" />
                NEEDS STEAM
              </span>
            )}
          </div>
        </div>
      </div>
      {/* Steam binding CTA */}
      {!data.steamBound && (
        <div className="rounded-xl border border-[#FF6A00]/30 bg-[#FF6A00]/10 p-5 md:p-6">
          <div className="mb-3 inline-flex items-center gap-2 text-sm font-black text-[#FF6A00]">
            <ShieldCheck className="h-4 w-4" />
            Обязательная привязка Steam
          </div>
          <p className="max-w-2xl text-sm text-[#E7C7A8]">
            GAMEPORT взаимодействует с игровыми серверами через SteamID: голос, автодонат, VIP,
            владельческие панели, статистика и привязка проектов требуют подтверждённого Steam-аккаунта.
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            <a
              href={bindHref}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-md bg-[#10B981] px-5 py-3 text-base font-black text-black transition hover:bg-[#34D399]"
            >
              <Gamepad2 className="h-4 w-4" />
              Привязать Steam
            </a>
            <a
              href="/dashboard/tickets"
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-md border border-white/15 bg-white/5 px-5 py-3 text-base font-bold text-white transition hover:border-[#FF6A00]/50"
            >
              Если Steam не привязывается
            </a>
          </div>
        </div>
      )}
      {/* Forms */}
      <ProfileAvatarUploader
        initialUrl={data.avatar}
        name={data.name}
        ring={ring}
        storageConfigured={storageConfigured}
      />
      <ProfileNameForm initialName={data.name} />
      <ProfileEmailForm initialEmail={data.email} hasLocalAccount={data.hasLocalAccount} />
      <ProfilePasswordForm hasLocalAccount={data.hasLocalAccount} />
    </div>
  );
}