import Link from "next/link";
import { ArrowLeft, ShieldCheck, Zap, Crown } from "lucide-react";
import LoginButton from "@/components/auth/LoginButton";
import Reveal from "@/components/motion/Reveal";

const ERRORS: Record<string, string> = {
  assertion_invalid: "Steam не подтвердил подпись входа. Обычно это временный сбой проверки — попробуй ещё раз. Если повторяется, причина уже видна в логах.",
  state_mismatch: "Сессия входа устарела. Начни вход заново.",
  steam_unreachable: "Steam временно недоступен. Повтори через минуту.",
  db_unavailable: "База данных недоступна. Повтори через минуту.",
  cancelled: "Вход отменён в Steam.",
};

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string; next?: string }> }) {
  const { error, next } = await searchParams;
  return (
    <div className="mx-auto max-w-[1200px] px-6 pb-24 pt-28">
      <Link href="/" className="label mb-10 inline-flex items-center gap-2 hover:text-[#FF6A00]"><ArrowLeft className="h-4 w-4" />На главную</Link>
      <div className="grid gap-12 lg:grid-cols-2">
        <Reveal>
          <p className="label mb-4 flex items-center gap-3 text-[#FF6A00]"><span className="h-px w-10 bg-[#FF6A00]" />Идентификация</p>
          <h1 className="font-display text-6xl font-black leading-[0.95] text-white md:text-7xl">Вход<br />в <span className="text-[#FF6A00]">убежище</span></h1>
          <p className="mt-6 max-w-md text-base text-[#9AA3AF]">Один аккаунт для розыгрышей, автодоната, кабинета владельца и истории покупок на всех серверах портала.</p>
          {error && <div className="mt-6 rounded-md border border-[#FFB020]/40 bg-[#FFB020]/10 px-4 py-3 text-sm text-[#FFB020]">{ERRORS[error] ?? "Не удалось войти. Попробуй ещё раз."}</div>}
          <div className="mt-8"><LoginButton next={next} /></div>
          <p className="label mt-4">Вход через VK и Discord — в ближайшем обновлении</p>
        </Reveal>
        <div className="space-y-4">
          <Reveal delay={80}><Feature icon={<ShieldCheck className="h-5 w-5" />} title="Без паролей" text="Мы не храним и не видим твой пароль Steam. OpenID подтверждает личность, ничего больше." /></Reveal>
          <Reveal delay={160}><Feature icon={<Zap className="h-5 w-5" />} title="Мгновенно" text="Два клика — и ты внутри. Сессия действует 7 дней и продлевается автоматически." /></Reveal>
          <Reveal delay={240}><Feature icon={<Crown className="h-5 w-5" />} title="PRO и донат" text="Покупки и VIP привязываются к SteamID: работают на любом устройстве без повторного входа." /></Reveal>
          <p className="label pt-2">Продолжая, ты принимаешь <Link href="/terms" className="underline hover:text-[#FF6A00]">правила</Link> и <Link href="/privacy" className="underline hover:text-[#FF6A00]">политику конфиденциальности</Link></p>
        </div>
      </div>
    </div>
  );
}
function Feature({ icon, title, text }: { icon: React.ReactNode; title: string; text: string }) {
  return (
    <div className="lift rounded-lg border border-white/10 bg-[#121214] p-6">
      <div className="flex items-center gap-3 text-[#FF6A00]">{icon}<p className="font-display text-lg font-bold text-white">{title}</p></div>
      <p className="mt-2 text-sm text-[#9AA3AF]">{text}</p>
    </div>
  );
}