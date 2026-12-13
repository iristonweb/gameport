"use client";
import { useState, type FormEvent } from "react";
import { KeyRound, LogIn, UserPlus } from "lucide-react";
type Mode = "login" | "register";
const ERR: Record<string, string> = {
  INVALID: "Проверь заполненные поля.",
  INVALID_EMAIL: "Некорректный email.",
  INVALID_USERNAME: "Логин: 3-24 символа, только буквы, цифры и _ .",
  SHORT_NAME: "Имя слишком короткое.",
  LONG_NAME: "Имя слишком длинное.",
  SHORT_PASSWORD: "Пароль минимум 8 символов.",
  LONG_PASSWORD: "Пароль максимум 72 символа.",
  EMAIL_EXISTS: "Этот email уже зарегистрирован.",
  USERNAME_EXISTS: "Этот логин уже занят.",
  ACCOUNT_EXISTS: "Такой email или логин уже существует.",
  CONFLICT: "Такой email или логин уже занят.",
  INVALID_CREDENTIALS: "Неверный email/логин или пароль.",
  RATE_LIMITED: "Слишком много попыток. Подожди минуту.",
  REGISTER_FAILED: "Не удалось создать аккаунт. Попробуй ещё раз.",
  LOGIN_FAILED: "Не удалось войти. Попробуй ещё раз.",
};
export default function LocalAuthForm({ next = "/dashboard" }: { next?: string }) {
  const [mode, setMode] = useState<Mode>("login");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const safeNext = next.startsWith("/") && !next.startsWith("//") ? next : "/dashboard";
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    setDone(false);
    const fd = new FormData(e.currentTarget);
    const endpoint = mode === "login" ? "/api/v1.1/auth/login" : "/api/v1.1/auth/register";
    const payload =
      mode === "login"
        ? {
            identity: String(fd.get("identity") ?? "").trim(),
            password: String(fd.get("password") ?? ""),
          }
        : {
            email: String(fd.get("email") ?? "").trim(),
            username: String(fd.get("username") ?? "").trim(),
            displayName: String(fd.get("displayName") ?? "").trim(),
            password: String(fd.get("password") ?? ""),
          };
    try {
      const r = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const d = await r.json().catch(() => ({}));
      if (r.ok) {
        setDone(true);
        setMsg(mode === "login" ? "Вход выполнен. Переходим в кабинет..." : "Аккаунт создан. Переходим в кабинет...");
        window.setTimeout(() => {
          window.location.assign(safeNext);
        }, 700);
      } else {
        const key = String(d.error ?? "INVALID");
        const detail = d.details?.fieldErrors
          ? Object.values(d.details.fieldErrors)
              .flat()
              .map(String)
              .join(", ")
          : "";
        setMsg((ERR[key] ?? "Ошибка: " + key) + (detail ? " " + detail : ""));
      }
    } catch {
      setMsg("Сеть недоступна. Попробуй ещё раз.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div data-gp-local-auth="1" className="rounded-xl border border-white/10 bg-[#121214] p-4 sm:p-5 md:p-6">
      <div className="mb-5 grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => {
            setMode("login");
            setMsg(null);
            setDone(false);
          }}
          aria-pressed={mode === "login"}
          className={
            "inline-flex min-h-[44px] items-center justify-center gap-2 rounded-md px-3 text-sm font-bold transition " +
            (mode === "login" ? "bg-[#FF6A00] text-black" : "bg-white/5 text-[#9AA3AF] hover:text-white")
          }
        >
          <LogIn className="h-4 w-4" />
          Вход
        </button>
        <button
          type="button"
          onClick={() => {
            setMode("register");
            setMsg(null);
            setDone(false);
          }}
          aria-pressed={mode === "register"}
          className={
            "inline-flex min-h-[44px] items-center justify-center gap-2 rounded-md px-3 text-sm font-bold transition " +
            (mode === "register" ? "bg-[#10B981] text-black" : "bg-white/5 text-[#9AA3AF] hover:text-white")
          }
        >
          <UserPlus className="h-4 w-4" />
          Регистрация
        </button>
      </div>
      <form onSubmit={submit} className="grid gap-3">
        {mode === "login" ? (
          <label className="grid gap-1.5">
            <span className="label text-[#9AA3AF]">Email или логин</span>
            <input
              name="identity"
              autoComplete="username"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              required
              minLength={3}
              maxLength={254}
              placeholder="player или mail@example.com"
              className="min-h-[44px] w-full rounded-md border border-white/10 bg-[#17171A] px-3 py-2.5 text-base text-white outline-none transition focus:border-[#FF6A00]"
            />
          </label>
        ) : (
          <>
            <label className="grid gap-1.5">
              <span className="label text-[#9AA3AF]">Email</span>
              <input
                name="email"
                type="email"
                inputMode="email"
                autoComplete="email"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                required
                placeholder="mail@example.com"
                className="min-h-[44px] w-full rounded-md border border-white/10 bg-[#17171A] px-3 py-2.5 text-base text-white outline-none transition focus:border-[#10B981]"
              />
            </label>
            <label className="grid gap-1.5">
              <span className="label text-[#9AA3AF]">Логин</span>
              <input
                name="username"
                autoComplete="username"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                required
                minLength={3}
                maxLength={24}
                pattern="[A-Za-z0-9_]{3,24}"
                placeholder="player_2026"
                className="min-h-[44px] w-full rounded-md border border-white/10 bg-[#17171A] px-3 py-2.5 text-base text-white outline-none transition focus:border-[#10B981]"
              />
            </label>
            <label className="grid gap-1.5">
              <span className="label text-[#9AA3AF]">Отображаемое имя</span>
              <input
                name="displayName"
                required
                minLength={2}
                maxLength={32}
                placeholder="Ирок"
                className="min-h-[44px] w-full rounded-md border border-white/10 bg-[#17171A] px-3 py-2.5 text-base text-white outline-none transition focus:border-[#10B981]"
              />
            </label>
          </>
        )}
        <label className="grid gap-1.5">
          <span className="label text-[#9AA3AF]">Пароль</span>
          <input
            name="password"
            type="password"
            autoComplete={mode === "login" ? "current-password" : "new-password"}
            required
            minLength={mode === "register" ? 8 : 1}
            maxLength={72}
            placeholder="••••••••"
            className="min-h-[44px] w-full rounded-md border border-white/10 bg-[#17171A] px-3 py-2.5 text-base text-white outline-none transition focus:border-[#FF6A00]"
          />
        </label>
        <button
          type="submit"
          disabled={busy}
          className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-md bg-[#FF6A00] px-4 py-3 text-base font-black text-black transition hover:bg-[#FF8A3D] disabled:opacity-50"
        >
          <KeyRound className="h-4 w-4" />
          {busy ? "Проверка..." : mode === "login" ? "Войти по email/логину" : "Создать аккаунт"}
        </button>
        {msg ? (
          <p
            role="alert"
            className={
              "rounded-md border p-3 text-sm font-bold " +
              (done
                ? "border-[#10B981]/30 bg-[#10B981]/10 text-[#34D399]"
                : "border-[#F59E0B]/30 bg-[#F59E0B]/10 text-[#FFB020]")
            }
          >
            {msg}
          </p>
        ) : null}
        <p className="text-xs text-[#6B7268]">
          Подтверждение email пока не обязательно. Пароль хранится в виде salt + scrypt-хеша, не в открытом виде.
        </p>
      </form>
    </div>
  );
}