import Link from "next/link";
import { ArrowLeft, ShieldCheck, Zap, Crown, Network, LifeBuoy } from "lucide-react";
import LoginButton from "@/components/auth/LoginButton";
import LocalAuthForm from "@/components/auth/LocalAuthForm";
export const metadata = { title: "Вход - GAMEPORT" };
const ERRORS: Record<string, string> = {
  assertion_invalid: "Steam не подтвердил подпись входа. Обычно это временный сбой проверки - попробуй ещё раз.",
  state_mismatch: "Сессия входа устарела. Начни вход заново.",
  steam_unreachable: "Steam временно недоступен. Повтори через минуту или войди по email справа.",
  db_unavailable: "База данных недоступна. Повтори через минуту.",
  cancelled: "Вход отменён в Steam.",
  steam_already_bound: "Этот Steam уже привязан к другому профилю. Напиши в поддержку, чтобы объединить аккаунты.",
};
export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; next?: string }>;
}) {
  const sp = await searchParams;
  const error = sp.error ? ERRORS[sp.error] || "Неизвестная ошибка входа." : null;
  const next = sp.next && sp.next.startsWith("/") && !sp.next.startsWith("//") ? sp.next : "/dashboard";
  return (
    <div className="mx-auto min-h-[calc(100dvh-8rem)] max-w-[1400px] px-4 py-10 sm:px-6 lg:py-14">
      <Link
        href="/"
        className="label mb-6 inline-flex min-h-[44px] items-center gap-2 text-[#9AA3AF] transition hover:text-[#FF6A00] sm:mb-8"
      >
        <ArrowLeft className="h-4 w-4" />
        На главную
      </Link>
      <div className="grid gap-6 lg:grid-cols-[1.05fr_.95fr] lg:gap-8">
        <div className="order-2 lg:order-1">
          <p className="label mb-3 text-[#FFB020]">Идентификация</p>
          <h1 className="font-display text-5xl font-black leading-[0.95] text-white sm:text-6xl lg:text-7xl">
            Вход
            <br />
            <span className="text-[#FF6A00]">в убежище</span>
          </h1>
          <p className="mt-5 max-w-xl text-base text-[#9AA3AF] sm:mt-6 sm:text-lg">
            Основной вход - через Steam. Если OpenID не загружается (белая страница steamcommunity),
            используй локальный вход по email/логину и паролю - аккаунт тот же, Steam привяжешь позже.
          </p>
          {error ? (
            <div className="mt-6 rounded-xl border border-[#FF4D4D]/30 bg-[#FF4D4D]/10 p-4 text-sm text-[#FFB3B3]">
              {error}
            </div>
          ) : null}
          <div className="mt-6 rounded-xl border border-[#FFB020]/30 bg-[#FFB020]/10 p-4">
            <div className="mb-2 inline-flex items-center gap-2 text-sm font-black text-[#FFB020]">
              <Network className="h-4 w-4" />
              Steam не открывается?
            </div>
            <p className="text-sm text-[#FCE7B0]">
              Если после кнопки «Войти через Steam» появилась белая страница steamcommunity - твой сетевой профиль
              (обход/запрет для Discord/YouTube) режет Valve. Это не поломка портала. Войди по email/паролю,
              а Steam привяжи в кабинете: <span className="font-mono text-white">/dashboard/profile</span>.
            </p>
          </div>
          <div className="mt-6 sm:mt-8">
            <LoginButton next={next} label="Войти через Steam" className="w-full sm:w-auto" />
          </div>
          <p className="label mt-6 text-[#9A9186] sm:mt-8">
            Продолжая, ты принимаешь{" "}
            <Link href="/terms" className="text-[#9AA3AF] transition hover:text-[#FF6A00]">
              правила
            </Link>{" "}
            и{" "}
            <Link href="/privacy" className="text-[#9AA3AF] transition hover:text-[#FF6A00]">
              политику конфиденциальности
            </Link>
            .
          </p>
        </div>
        <div className="order-1 space-y-4 lg:order-2">
          <div className="rounded-xl border border-[#FF6A00]/30 bg-[#FF6A00]/5 p-3 text-sm font-bold text-[#FF8A3D]">
            <LifeBuoy className="mr-2 inline h-4 w-4" />
            Локальный вход - работает без Steam
          </div>
          <LocalAuthForm next={next} />
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-white/10 bg-[#121214] p-4">
              <div className="mb-2 inline-grid h-9 w-9 place-items-center rounded-lg bg-[#FF6A00]/15 text-[#FF6A00]">
                <ShieldCheck className="h-4 w-4" />
              </div>
              <p className="font-display text-base font-black text-white">Steam primary</p>
              <p className="mt-1 text-xs text-[#9AA3AF]">OpenID остаётся основным способом входа.</p>
            </div>
            <div className="rounded-xl border border-white/10 bg-[#121214] p-4">
              <div className="mb-2 inline-grid h-9 w-9 place-items-center rounded-lg bg-[#FF6A00]/15 text-[#FF6A00]">
                <Zap className="h-4 w-4" />
              </div>
              <p className="font-display text-base font-black text-white">Fallback</p>
              <p className="mt-1 text-xs text-[#9AA3AF]">Email/логин + пароль без подтверждения почты.</p>
            </div>
            <div className="rounded-xl border border-white/10 bg-[#121214] p-4">
              <div className="mb-2 inline-grid h-9 w-9 place-items-center rounded-lg bg-[#FFB020]/15 text-[#FFB020]">
                <Crown className="h-4 w-4" />
              </div>
              <p className="font-display text-base font-black text-white">PRO ready</p>
              <p className="mt-1 text-xs text-[#9AA3AF]">Подписка и донат привязываются к аккаунту.</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}