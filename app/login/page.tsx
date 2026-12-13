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
    <div className="mx-auto min-h-[calc(100vh-8rem)] max-w-[1400px] px-6 py-14">
      <Link href="/" className="label mb-8 inline-flex items-center gap-2 text-[#9AA3AF] transition hover:text-[#FF6A00]">
        <ArrowLeft className="h-4 w-4" /> На главную
      </Link>
      <div className="grid gap-8 lg:grid-cols-[1.05fr_.95fr]">
        <div>
          <p className="label mb-3 text-[#C9F24D]">Идентификация</p>
          <h1 className="font-display text-6xl font-black leading-[0.95] text-white md:text-7xl">
            Вход
            <br />
            <span className="text-[#FF6A00]">в убежище</span>
          </h1>
          <p className="mt-6 max-w-xl text-lg text-[#9AA3AF]">
            Основной вход - через Steam. Если OpenID не загружается (белая страница steamcommunity),
            используй локальный вход по email/логину и паролю справа - аккаунт тот же, Steam привяжешь позже.
          </p>
          {error && (
            <div className="mt-6 rounded-xl border border-[#FF4D4D]/30 bg-[#FF4D4D]/10 p-4 text-sm text-[#FFB3B3]">
              {error}
            </div>
          )}
          <div className="mt-8 rounded-xl border border-[#F59E0B]/30 bg-[#F59E0B]/10 p-4">
            <div className="mb-2 inline-flex items-center gap-2 text-sm font-black text-[#F59E0B]">
              <Network className="h-4 w-4" />
              Steam не открывается?
            </div>
            <p className="text-sm text-[#FCE7B0]">
              Если после кнопки «Войти через Steam» появилась белая страница steamcommunity - твой сетевой профиль
              (обход/запрет для Discord/YouTube) режет Valve. Это не поломка портала. Войди по email/паролю справа,
              а Steam привяжи в кабинете: <span className="font-mono text-white">/dashboard/profile</span>.
            </p>
          </div>
          <div className="mt-8">
            <LoginButton next={next} label="Войти через Steam" />
          </div>
          <p className="label mt-8 text-[#6B7268]">
            Продолжая, ты принимаешь{" "}
            <Link href="/terms" className="text-[#9AA3AF] transition hover:text-[#FF6A00]">правила</Link>{" "}
            и{" "}
            <Link href="/privacy" className="text-[#9AA3AF] transition hover:text-[#FF6A00]">политику конфиденциальности</Link>.
          </p>
        </div>
        <div className="space-y-4">
          <div className="rounded-xl border border-[#10B981]/30 bg-[#10B981]/5 p-3 text-sm font-bold text-[#34D399]">
            <LifeBuoy className="mr-2 inline h-4 w-4" />
            Локальный вход - работает без Steam
          </div>
          <LocalAuthForm next={next} />
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-white/10 bg-[#121214] p-4">
              <div className="mb-2 inline-grid h-9 w-9 place-items-center rounded-lg bg-[#10B981]/15 text-[#10B981]">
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
              <div className="mb-2 inline-grid h-9 w-9 place-items-center rounded-lg bg-[#F59E0B]/15 text-[#F59E0B]">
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