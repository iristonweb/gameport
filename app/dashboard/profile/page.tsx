import Link from "next/link";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import {
  AlertTriangle,
  CheckCircle2,
  Gamepad2,
  Mail,
  RefreshCw,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import { getSessionUser } from "@/lib/auth/session";
import Avatar from "@/components/dashboard/Avatar";
import { db } from "../../../packages/db/src/client";
import { users, localAccounts } from "../../../packages/db/src/schema";
export const metadata = { title: "Профиль - GAMEPORT" };
const ERRORS: Record<string, string> = {
  steam_already_bound: "Этот Steam-аккаунт уже привязан к другому профилю GAMEPORT. Обратись в поддержку, если нужно объединить аккаунты.",
  assertion_invalid: "Steam не подтвердил подпись входа. Попробуй ещё раз.",
  state_mismatch: "Сессия привязки устарела. Начни привязку заново.",
  steam_unreachable: "Steam временно недоступен. Повтори через минуту.",
  db_unavailable: "База данных недоступна. Повтори через минуту.",
};
export default async function ProfilePage({
  searchParams,
}: {
  searchParams: Promise<{ bound?: string; error?: string }>;
}) {
  const session = await getSessionUser();
  if (!session) redirect("/login?next=/dashboard/profile");
  const sp = await searchParams;
  let row: any = null;
  let local: any = null;
  try {
    const [u] = await db.select().from(users).where(eq(users.id, session.id)).limit(1);
    row = u ?? null;
    const [l] = await db
      .select()
      .from(localAccounts)
      .where(eq(localAccounts.userId, session.id))
      .limit(1);
    local = l ?? null;
  } catch {}
  const steamId = row?.steamId ? String(row.steamId) : null;
  const steamBound = !!steamId && !steamId.startsWith("local:");
  const displayName = row?.name ?? session.name ?? "Игрок";
  const avatar = row?.image ?? session.avatar ?? null;
  const role = row?.role ?? "user";
  const ring: "none" | "pro" | "vip" | "admin" =
    role === "admin" || role === "owner"
      ? "admin"
      : steamBound
        ? "pro"
        : "none";
  const error = sp.error ? ERRORS[sp.error] ?? "Неизвестная ошибка привязки Steam." : null;
  const boundOk = sp.bound === "1";
  const bindHref = "/api/auth/steam/login?next=" + encodeURIComponent("/dashboard/profile");
  return (
    <div className="space-y-6">
      {boundOk && (
        <div className="rounded-xl border border-[#10B981]/30 bg-[#10B981]/10 p-4 text-sm font-bold text-[#34D399]">
          <CheckCircle2 className="mr-2 inline h-4 w-4" />
          Steam успешно привязан к аккаунту. Теперь доступны серверы, голоса, автодонат и владельческие функции.
        </div>
      )}
      {error && (
        <div className="rounded-xl border border-[#FF4D4D]/30 bg-[#FF4D4D]/10 p-4 text-sm font-bold text-[#FFB3B3]">
          <AlertTriangle className="mr-2 inline h-4 w-4" />
          {error}
        </div>
      )}
      <div className="rounded-xl border border-white/10 bg-[#121214] p-5 md:p-6">
        <div className="flex flex-wrap items-center gap-4">
          <Avatar src={avatar} name={displayName} size={64} ring={ring} />
          <div className="min-w-0">
            <p className="label mb-1 text-[#9AA3AF]">Профиль аккаунта</p>
            <h1 className="font-display text-3xl font-black text-white">{displayName}</h1>
            <p className="mt-1 text-sm text-[#9AA3AF]">
              {steamBound ? "Steam привязан" : "Steam не привязан - часть функций портала недоступна"}
            </p>
          </div>
          <div className="ml-auto">
            {steamBound ? (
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
      {!steamBound && (
        <div className="rounded-xl border border-[#FF6A00]/30 bg-[#FF6A00]/10 p-5 md:p-6">
          <div className="mb-3 inline-flex items-center gap-2 text-sm font-black text-[#FF6A00]">
            <ShieldCheck className="h-4 w-4" />
            Обязательная привязка Steam
          </div>
          <p className="max-w-2xl text-sm text-[#E7C7A8]">
            GAMEPORT взаимодействует с игровыми серверами через SteamID: голоса, автодонат, VIP, владельческие панели,
            статистика и привязка проектов требуют подтверждённого Steam-аккаунта. Локальный вход даёт доступ к порталу,
            но для полной работы нужно привязать Steam.
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            <Link
              href={bindHref}
              className="inline-flex items-center gap-2 rounded-md bg-[#10B981] px-5 py-3 text-sm font-black text-black transition hover:bg-[#34D399]"
            >
              <Gamepad2 className="h-4 w-4" />
              Привязать Steam
            </Link>
            <Link
              href="/dashboard/tickets"
              className="inline-flex items-center gap-2 rounded-md border border-white/15 bg-white/5 px-5 py-3 text-sm font-bold text-white transition hover:border-[#FF6A00]/50"
            >
              Если Steam не привязывается
            </Link>
          </div>
        </div>
      )}
      {steamBound && (
        <div className="rounded-xl border border-white/10 bg-[#121214] p-5 md:p-6">
          <div className="mb-4 flex items-center gap-2">
            <Gamepad2 className="h-5 w-5 text-[#10B981]" />
            <h2 className="font-display text-xl font-black text-white">Steam-идентификация</h2>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-lg border border-white/10 bg-[#17171A] p-4">
              <p className="label mb-1 text-[#9AA3AF]">SteamID</p>
              <p className="font-mono text-sm font-bold text-white">{steamId}</p>
            </div>
            <div className="rounded-lg border border-white/10 bg-[#17171A] p-4">
              <p className="label mb-1 text-[#9AA3AF]">Статус</p>
              <p className="text-sm font-bold text-[#34D399]">Привязан и активен</p>
            </div>
          </div>
          <div className="mt-5">
            <Link
              href={bindHref}
              className="inline-flex items-center gap-2 rounded-md border border-white/15 bg-white/5 px-4 py-2.5 text-sm font-bold text-white transition hover:border-[#10B981]/50"
            >
              <RefreshCw className="h-4 w-4" />
              Обновить данные Steam
            </Link>
          </div>
        </div>
      )}
      <div className="rounded-xl border border-white/10 bg-[#121214] p-5 md:p-6">
        <div className="mb-4 flex items-center gap-2">
          <UserRound className="h-5 w-5 text-[#FF6A00]" />
          <h2 className="font-display text-xl font-black text-white">Локальный аккаунт</h2>
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="rounded-lg border border-white/10 bg-[#17171A] p-4">
            <p className="label mb-1 text-[#9AA3AF]">Отображаемое имя</p>
            <p className="truncate text-sm font-bold text-white">{displayName}</p>
          </div>
          <div className="rounded-lg border border-white/10 bg-[#17171A] p-4">
            <p className="label mb-1 text-[#9AA3AF]">Логин</p>
            <p className="truncate font-mono text-sm font-bold text-white">{local?.username ?? "-"}</p>
          </div>
          <div className="rounded-lg border border-white/10 bg-[#17171A] p-4">
            <p className="label mb-1 text-[#9AA3AF]">Email</p>
            <p className="flex items-center gap-2 truncate text-sm font-bold text-white">
              <Mail className="h-3.5 w-3.5 shrink-0 text-[#9AA3AF]" />
              {local?.email ?? row?.email ?? "-"}
            </p>
          </div>
        </div>
        <p className="mt-4 text-xs text-[#6B7268]">
          Подтверждение email пока не обязательно. Для игровых функций портала обязательна привязка Steam.
        </p>
      </div>
    </div>
  );
}