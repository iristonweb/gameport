"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Save } from "lucide-react";
type Props = { initialName: string };
export default function ProfileNameForm({ initialName }: Props) {
  const router = useRouter();
  const [name, setName] = useState(initialName);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setSaved(false);
    try {
      const res = await fetch("/api/v1.1/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name }),
      });
      if (res.status === 401) {
        router.push("/login?next=/dashboard/profile");
        return;
      }
      const data = (await res.json().catch(() => ({}))) as { error?: string; message?: string };
      if (!res.ok) {
        setError(data.message ?? data.error ?? "Не удалось сохранить имя");
        return;
      }
      setSaved(true);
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
        <div className="h-5 w-5 rounded bg-[#FF6A00]/20" />
        <h2 className="font-display text-xl font-black text-white">Отображаемое имя</h2>
      </div>
      <label className="grid gap-1.5">
        <span className="label text-[#9AA3AF]">Имя в профиле</span>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          minLength={2}
          maxLength={32}
          required
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          className="min-h-[44px] w-full rounded-md border border-white/10 bg-[#17171A] px-3 py-2.5 text-base text-white outline-none transition focus:border-[#FF6A00]"
        />
      </label>
      {error && (
        <p className="mt-3 text-sm font-bold text-[#FFB3B3]" role="alert">
          {error}
        </p>
      )}
      {saved && !error && (
        <p className="mt-3 text-sm font-bold text-[#FF8A3D]">Имя сохранено и обновлено в сессии.</p>
      )}
      <button
        type="submit"
        disabled={busy || name.trim().length < 2}
        className="mt-5 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-md bg-[#FF6A00] px-4 py-3 text-base font-black text-black transition hover:bg-[#FF8A3D] disabled:opacity-50 sm:w-auto"
      >
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
        Сохранить имя
      </button>
    </form>
  );
}