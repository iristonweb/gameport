"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Mail } from "lucide-react";
type Props = { initialEmail: string | null; hasLocalAccount: boolean };
export default function ProfileEmailForm({ initialEmail, hasLocalAccount }: Props) {
  const router = useRouter();
  const [email, setEmail] = useState(initialEmail ?? "");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  if (!hasLocalAccount) {
    return (
      <div className="rounded-xl border border-white/10 bg-[#121214] p-5 md:p-6">
        <div className="mb-4 flex items-center gap-2">
          <Mail className="h-5 w-5 text-[#9AA3AF]" />
          <h2 className="font-display text-xl font-black text-white">Email</h2>
        </div>
        <p className="text-sm text-[#9AA3AF]">
          Локальный аккаунт не привязан. Email можно изменить только для аккаунта с локальным входом.
        </p>
      </div>
    );
  }
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setSaved(false);
    try {
      const res = await fetch("/api/v1.1/me/email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword: password, newEmail: email }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        message?: string;
        reloginRequired?: boolean;
      };
      if (res.status === 401) {
        router.push("/login?next=/dashboard/profile");
        return;
      }
      if (!res.ok) {
        setError(data.message ?? data.error ?? "Не удалось изменить email");
        return;
      }
      setSaved(true);
      setPassword("");
      if (data.reloginRequired) {
        router.push("/login?next=/dashboard/profile&email_changed=1");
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
        <Mail className="h-5 w-5 text-[#FF6A00]" />
        <h2 className="font-display text-xl font-black text-white">Изменить email</h2>
      </div>
      <div className="grid gap-3">
        <label className="grid gap-1.5">
          <span className="label text-[#9AA3AF]">Новый email</span>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            maxLength={254}
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            autoComplete="email"
            className="min-h-[44px] w-full rounded-md border border-white/10 bg-[#17171A] px-3 py-2.5 text-base text-white outline-none transition focus:border-[#FF6A00]"
          />
        </label>
        <label className="grid gap-1.5">
          <span className="label text-[#9AA3AF]">Текущий пароль</span>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            maxLength={72}
            autoComplete="current-password"
            className="min-h-[44px] w-full rounded-md border border-white/10 bg-[#17171A] px-3 py-2.5 text-base text-white outline-none transition focus:border-[#FF6A00]"
          />
        </label>
      </div>
      {error && (
        <p className="mt-3 text-sm font-bold text-[#FFB3B3]" role="alert">
          {error}
        </p>
      )}
      {saved && !error && (
        <p className="mt-3 text-sm font-bold text-[#34D399]">Email изменён. Требуется повторный вход.</p>
      )}
      <p className="mt-3 text-xs text-[#6B7268]">
        Подтверждение email пока не настроено. После смены email статус подтверждения сбрасывается.
      </p>
      <button
        type="submit"
        disabled={busy || !email.trim() || !password}
        className="mt-5 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-md bg-[#FF6A00] px-4 py-3 text-base font-black text-black transition hover:bg-[#FF8A3D] disabled:opacity-50 sm:w-auto"
      >
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Mail className="h-4 w-4" />}
        Изменить email
      </button>
    </form>
  );
}