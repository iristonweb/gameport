"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { KeyRound, Loader2 } from "lucide-react";
type Props = { hasLocalAccount: boolean };
export default function ProfilePasswordForm({ hasLocalAccount }: Props) {
  const router = useRouter();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (!hasLocalAccount) {
    return (
      <div className="rounded-xl border border-white/10 bg-[#121214] p-5 md:p-6">
        <div className="mb-4 flex items-center gap-2">
          <KeyRound className="h-5 w-5 text-[#9AA3AF]" />
          <h2 className="font-display text-xl font-black text-white">Пароль</h2>
        </div>
        <p className="text-sm text-[#9AA3AF]">
          Локальный аккаунт не привязан. Смена пароля доступна только для входа по email/логину.
        </p>
      </div>
    );
  }
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/v1.1/me/password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword: current, newPassword: next, confirmPassword: confirm }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string; message?: string; reloginRequired?: boolean };
      if (res.status === 401) {
        router.push("/login?next=/dashboard/profile");
        return;
      }
      if (!res.ok) {
        setError(data.message ?? data.error ?? "Не удалось сменить пароль");
        return;
      }
      setCurrent("");
      setNext("");
      setConfirm("");
      if (data.reloginRequired) {
        router.push("/login?next=/dashboard/profile&password_changed=1");
        return;
      }
      router.refresh();
    } catch {
      setError("Сетевая ошибка");
    } finally {
      setBusy(false);
    }
  }
  return (
    <form onSubmit={submit} className="rounded-xl border border-white/10 bg-[#121214] p-5 md:p-6">
      <div className="mb-4 flex items-center gap-2">
        <KeyRound className="h-5 w-5 text-[#FFB020]" />
        <h2 className="font-display text-xl font-black text-white">Сменить пароль</h2>
      </div>
      <div className="grid gap-3">
        <label className="grid gap-1.5">
          <span className="label text-[#9AA3AF]">Текущий пароль</span>
          <input
            type="password"
            value={current}
            onChange={(e) => setCurrent(e.target.value)}
            required
            maxLength={72}
            autoComplete="current-password"
            className="min-h-[44px] w-full rounded-md border border-white/10 bg-[#17171A] px-3 py-2.5 text-base text-white outline-none transition focus:border-[#FF6A00]"
          />
        </label>
        <label className="grid gap-1.5">
          <span className="label text-[#9AA3AF]">Новый пароль</span>
          <input
            type="password"
            value={next}
            onChange={(e) => setNext(e.target.value)}
            required
            minLength={8}
            maxLength={72}
            autoComplete="new-password"
            className="min-h-[44px] w-full rounded-md border border-white/10 bg-[#17171A] px-3 py-2.5 text-base text-white outline-none transition focus:border-[#FF6A00]"
          />
        </label>
        <label className="grid gap-1.5">
          <span className="label text-[#9AA3AF]">Повтори новый пароль</span>
          <input
            type="password"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            required
            minLength={8}
            maxLength={72}
            autoComplete="new-password"
            className="min-h-[44px] w-full rounded-md border border-white/10 bg-[#17171A] px-3 py-2.5 text-base text-white outline-none transition focus:border-[#FF6A00]"
          />
        </label>
      </div>
      {error && (
        <p className="mt-3 text-sm font-bold text-[#FFB3B3]" role="alert">
          {error}
        </p>
      )}
      <p className="mt-3 text-xs text-[#6B7268]">
        После смены пароля все старые сессии будут завершены. Нужен повторный вход.
      </p>
      <button
        type="submit"
        disabled={busy || !current || next.length < 8 || next !== confirm}
        className="mt-5 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-md bg-[#FFB020] px-4 py-3 text-base font-black text-black transition hover:bg-[#FBBF24] disabled:opacity-50 sm:w-auto"
      >
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <KeyRound className="h-4 w-4" />}
        Сменить пароль
      </button>
    </form>
  );
}