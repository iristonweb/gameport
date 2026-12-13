"use client";
import { Suspense } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { AlertTriangle } from "lucide-react";
const MESSAGES: Record<string, string> = {
  discord_unavailable:
    "Discord-вход и интеграции временно недоступны. Основной вход - Steam, резервный - email/пароль.",
  telegram_unavailable:
    "Telegram-вход временно недоступен. Основной вход - Steam, резервный - email/пароль.",
  steam_unavailable:
    "Steam OpenID временно недоступен. Используй резервный вход по email/паролю.",
};
function Notice() {
  const pathname = usePathname();
  const params = useSearchParams();
  if (pathname !== "/login") return null;
  const key = params.get("error") ?? params.get("auth") ?? "";
  const message = MESSAGES[key];
  if (!message) return null;
  return (
    <div
      role="status"
      aria-live="polite"
      className="mx-auto mb-4 flex w-full max-w-[1400px] items-start gap-3 rounded-xl border border-[#F59E0B]/30 bg-[#F59E0B]/10 px-4 py-3 text-sm font-bold text-[#FCE7B0]"
    >
      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#F59E0B]" />
      <span>{message}</span>
    </div>
  );
}
export default function PublicAuthNotice() {
  return (
    <Suspense fallback={null}>
      <Notice />
    </Suspense>
  );
}