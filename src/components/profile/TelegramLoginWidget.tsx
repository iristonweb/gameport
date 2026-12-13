"use client";
import { useEffect, useRef } from "react";
type Props = {
  botUsername: string | null;
  siteUrl: string;
};
export default function TelegramLoginWidget({ botUsername, siteUrl }: Props) {
  const ref = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    if (!botUsername || !ref.current) return;
    const el = ref.current;
    el.innerHTML = "";
    const script = document.createElement("script");
    script.async = true;
    script.src = "https://telegram.org/js/telegram-widget.js?22";
    script.setAttribute("data-telegram-login", botUsername.replace(/^@/, ""));
    script.setAttribute("data-size", "large");
    script.setAttribute("data-radius", "0");
    script.setAttribute("data-userpic", "false");
    script.setAttribute("data-request-access", "write");
    script.setAttribute(
      "data-auth-url",
      `${siteUrl}/api/auth/telegram/callback?next=${encodeURIComponent("/dashboard/profile")}`
    );
    el.appendChild(script);
    return () => {
      el.innerHTML = "";
    };
  }, [botUsername, siteUrl]);
  if (!botUsername) {
    return (
      <p className="text-sm text-[#9AA3AF]">
        Telegram-бот не настроен. Нужны TELEGRAM_BOT_USERNAME и TELEGRAM_BOT_TOKEN.
      </p>
    );
  }
  return <div ref={ref} className="min-h-[44px]" />;
}