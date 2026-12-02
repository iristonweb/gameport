import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, Shield, Clock, Zap } from "lucide-react";
import LoginButton from "@/components/auth/LoginButton";
import { getSessionUser } from "@/lib/auth/session";

export const metadata = { title: "Вход - GAMEPORT" };

const ERRORS: Record<string, string> = {
  auth_failed: "Авторизация не удалась. Попробуй ещё раз.",
  state_mismatch: "Просроченная сессия входа. Попробуй снова.",
  cancelled: "Вход отменён со стороны Steam.",
  invalid_claimed_id: "Steam вернул некорректный идентификатор.",
  assertion_invalid: "Подпись Steam не прошла проверку.",
  steam_unreachable: "Steam временно недоступен. Попробуй позже.",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; next?: string }>;
}) {
  const { error, next } = await searchParams;
  const user = await getSessionUser();
  if (user) redirect(next && next.startsWith("/") ? next : "/dashboard");
  return (
    <div className="relative min-h-[calc(100vh-4rem)] overflow-hidden bg-[#0E2A1F] text-[#F2F1EA]">
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.12]"
        style={{ backgroundImage: "url(/textures/grain.svg)" }}
      />
      <div className="relative mx-auto grid max-w-[1400px] gap-12 px-6 py-20 lg:grid-cols-2 lg:gap-20">
        <div>
          <Link href="/" className="label mb-10 inline-flex items-center gap-2 text-[#F2F1EA]/60 hover:text-[#F2F1EA]">
            <ArrowLeft className="h-4 w-4" /> На главную
          </Link>
          <p className="label mb-4 flex items-center gap-3 text-[#C9F24D]">
            <span className="h-px w-10 bg-[#C9F24D]" /> Идентификация
          </p>
          <h1 className="font-display text-6xl font-bold leading-[0.95] md:text-7xl">
            Вход<br />в убежище
          </h1>
          <p className="mt-6 max-w-md text-base leading-relaxed text-[#F2F1EA]/70">
            Один аккаунт для розыгрышей, автодоната, кабинета владельца
            и истории покупок на всех серверах портала.
          </p>
          {error && (
            <div className="mt-8 max-w-md rounded-lg border border-[#C9F24D]/30 bg-[#C9F24D]/10 px-4 py-3">
              <p className="text-sm text-[#C9F24D]">{ERRORS[error] ?? "Ошибка авторизации. Попробуй снова."}</p>
            </div>
          )}
          <div className="mt-10">
            <LoginButton next={next} />
            <p className="label mt-4 text-[#F2F1EA]/40">
              Вход через VK и Discord — в ближайшем обновлении
            </p>
          </div>
        </div>
        <div className="grid content-center gap-4">
          {[
            { icon: Shield, title: "Без паролей", text: "Мы не храним и не видим твой пароль Steam. OpenID подтверждает личность, ничего больше." },
            { icon: Clock, title: "Мгновенно", text: "Два клика — и ты внутри. Сессия действует 7 дней и продлевается автоматически." },
            { icon: Zap, title: "PRO и донат", text: "Покупки и VIP привязываются к SteamID: работают на любом устройстве без повторного входа." },
          ].map((f) => (
            <div key={f.title} className="rounded-lg border border-white/10 bg-white/[0.03] p-6">
              <div className="flex items-center gap-3">
                <f.icon className="h-5 w-5 text-[#C9F24D]" />
                <h2 className="font-display text-xl font-bold">{f.title}</h2>
              </div>
              <p className="mt-2 text-sm leading-relaxed text-[#F2F1EA]/60">{f.text}</p>
            </div>
          ))}
          <p className="label px-1 text-[#F2F1EA]/30">
            Продолжая, ты принимаешь <Link href="/rules" className="underline hover:text-[#F2F1EA]/60">правила</Link> и{" "}
            <Link href="/privacy" className="underline hover:text-[#F2F1EA]/60">политику конфиденциальности</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
