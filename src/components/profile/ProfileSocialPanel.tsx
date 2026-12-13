"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2, MessageCircle, Send } from "lucide-react";
import TelegramLoginWidget from "@/components/profile/TelegramLoginWidget";
type Props = {
  steamBound: boolean;
  discordBound: boolean;
  discordId: string | null;
  discordUsername: string | null;
  discordConfigured: boolean;
  discordInviteUrl: string | null;
  telegramBound: boolean;
  telegramUsername: string | null;
  telegramConfigured: boolean;
  telegramBotUsername: string | null;
  siteUrl: string;
  socialBonusVotes: number;
  socialBonusCap: number;
};
export default function ProfileSocialPanel(props: Props) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  async function check(provider: "discord" | "telegram") {
    setBusy(provider);
    setMsg(null);
    setErr(null);
    try {
      const res = await fetch("/api/v1.1/me/social/bonus/check", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ provider }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        message?: string;
        member?: boolean;
        bonusVotesToday?: number;
        cap?: number;
      };
      if (res.status === 401) {
        router.push("/login?next=/dashboard/profile");
        return;
      }
      if (res.status === 403 && data.error === "STEAM_BINDING_REQUIRED") {
        setErr("Для бонуса нужен привязанный Steam.");
        return;
      }
      if (!res.ok) {
        if (data.error === "NOT_MEMBER") {
          setErr(
            provider === "discord"
              ? "Ты не состоишь в нужных Discord-серверах."
              : "Ты не подписан на нужные Telegram-каналы."
          );
          return;
        }
        setErr(data.message ?? data.error ?? "Не удалось проверить бонус");
        return;
      }
      setMsg(
        `Бонус активен: ${data.bonusVotesToday ?? 0} из ${data.cap ?? props.socialBonusCap} дополнительных голосов сегодня.`
      );
      router.refresh();
    } catch {
      setErr("Сетевая ошибка проверки");
    } finally {
      setBusy(null);
    }
  }
  return (
    <div className="rounded-xl border border-white/10 bg-[#121214] p-5 md:p-6">
      <div className="mb-4 flex items-center gap-2">
        <MessageCircle className="h-5 w-5 text-[#10B981]" />
        <h2 className="font-display text-xl font-black text-white">Сообщество и бонусы</h2>
      </div>
      <p className="mb-5 text-sm text-[#9AA3AF]">
        Привяжи Discord и Telegram, проверяй подписку/участие и получай дополнительные голоса.
        Бонус влияет только на игровые действия при привязанном Steam.
      </p>
      {!props.steamBound && (
        <div className="mb-5 rounded-lg border border-[#F59E0B]/30 bg-[#F59E0B]/10 p-3 text-sm font-bold text-[#F59E0B]">
          Steam не привязан. Привязку можно пройти выше, бонусы будут начисляться после привязки.
        </div>
      )}
      <div className="grid gap-5 lg:grid-cols-2">
        <div className="rounded-lg border border-white/10 bg-[#17171A] p-4">
          <div className="mb-3 flex items-center gap-2">
            <MessageCircle className="h-4 w-4 text-[#FF6A00]" />
            <h3 className="font-display text-lg font-black text-white">Discord</h3>
          </div>
          {props.discordBound ? (
            <p className="text-sm text-[#34D399]">
              Привязан: {props.discordUsername ?? props.discordId}
            </p>
          ) : (
            <p className="text-sm text-[#9AA3AF]">Не привязан.</p>
          )}
          <div className="mt-4 flex flex-wrap gap-2">
            {props.discordConfigured ? (
              <a
                href="/api/v1.1/me/social/discord/start"
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-md bg-[#FF6A00] px-4 py-2.5 text-base font-black text-black transition hover:bg-[#FF8A3D]"
              >
                {props.discordBound ? "Обновить Discord" : "Привязать Discord"}
              </a>
            ) : (
              <span className="inline-flex min-h-[44px] items-center rounded-md border border-white/10 bg-white/5 px-4 py-2.5 text-base font-bold text-[#9AA3AF]">
                Discord не настроен
              </span>
            )}
            <button
              type="button"
              disabled={!props.discordConfigured || !props.discordBound || busy !== null}
              onClick={() => void check("discord")}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-md border border-white/15 bg-white/5 px-4 py-2.5 text-base font-bold text-white transition hover:border-[#10B981]/50 disabled:opacity-50"
            >
              {busy === "discord" ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              Проверить бонус
            </button>
            {props.discordInviteUrl && (
              <a
                href={props.discordInviteUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-md border border-white/15 bg-white/5 px-4 py-2.5 text-base font-bold text-white transition hover:border-[#FF6A00]/50"
              >
                Вступить в сервер
              </a>
            )}
          </div>
          {!props.discordConfigured && (
            <p className="mt-3 text-xs text-[#6B7268]">
              Нужны DISCORD_CLIENT_ID, DISCORD_CLIENT_SECRET, DISCORD_REDIRECT_URI, DISCORD_BOT_TOKEN, DISCORD_GUILD_IDS.
            </p>
          )}
        </div>
        <div className="rounded-lg border border-white/10 bg-[#17171A] p-4">
          <div className="mb-3 flex items-center gap-2">
            <Send className="h-4 w-4 text-[#10B981]" />
            <h3 className="font-display text-lg font-black text-white">Telegram</h3>
          </div>
          {props.telegramBound ? (
            <p className="text-sm text-[#34D399]">
              Привязан: @{props.telegramUsername ?? "unknown"}
            </p>
          ) : (
            <p className="text-sm text-[#9AA3AF]">Не привязан.</p>
          )}
          <div className="mt-4">
            {props.telegramConfigured ? (
              <TelegramLoginWidget botUsername={props.telegramBotUsername} siteUrl={props.siteUrl} />
            ) : (
              <span className="inline-flex min-h-[44px] items-center rounded-md border border-white/10 bg-white/5 px-4 py-2.5 text-base font-bold text-[#9AA3AF]">
                Telegram не настроен
              </span>
            )}
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              disabled={!props.telegramConfigured || !props.telegramBound || busy !== null}
              onClick={() => void check("telegram")}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-md border border-white/15 bg-white/5 px-4 py-2.5 text-base font-bold text-white transition hover:border-[#10B981]/50 disabled:opacity-50"
            >
              {busy === "telegram" ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              Проверить бонус
            </button>
          </div>
          {!props.telegramConfigured && (
            <p className="mt-3 text-xs text-[#6B7268]">
              Нужны TELEGRAM_BOT_TOKEN, TELEGRAM_BOT_USERNAME, TELEGRAM_CHANNEL_IDS. Бот должен быть админом в каналах.
            </p>
          )}
        </div>
      </div>
      <div className="mt-5 rounded-lg border border-white/10 bg-[#121214] p-4">
        <p className="label mb-1 text-[#9AA3AF]">Социальные бонусы сегодня</p>
        <p className="font-display text-2xl font-black text-white">
          {props.socialBonusVotes} <span className="text-base text-[#9AA3AF]">/ {props.socialBonusCap}</span>
        </p>
        {msg && <p className="mt-2 text-sm font-bold text-[#34D399]">{msg}</p>}
        {err && (
          <p className="mt-2 text-sm font-bold text-[#FFB3B3]" role="alert">
            {err}
          </p>
        )}
        {!props.steamBound && (
          <p className="mt-2 text-sm text-[#9AA3AF]">
            <Link href="/dashboard/profile" className="font-bold text-[#FF6A00] hover:underline">
              Привязать Steam
            </Link>
          </p>
        )}
      </div>
    </div>
  );
}