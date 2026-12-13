"use client";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Trash2, Upload } from "lucide-react";
type Props = {
  initialUrl: string | null;
  name: string;
  ring: "none" | "pro" | "vip" | "admin";
  storageConfigured: boolean;
};
const RING: Record<Props["ring"], string> = {
  none: "ring-1 ring-white/10",
  pro: "ring-2 ring-[#10B981]/60",
  vip: "ring-2 ring-[#F59E0B]/70",
  admin: "ring-2 ring-[#FF6A00]/80",
};
function initials(name: string) {
  const t = (name || "?").trim();
  const parts = t.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}
export default function ProfileAvatarUploader({
  initialUrl,
  name,
  ring,
  storageConfigured,
}: Props) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [url, setUrl] = useState<string | null>(initialUrl);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function upload(file: File) {
    setBusy(true);
    setError(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/v1.1/me/avatar", {
        method: "POST",
        body: fd,
      });
      if (res.status === 401) {
        router.push("/login?next=/dashboard/profile");
        return;
      }
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        message?: string;
        url?: string;
      };
      if (!res.ok || !data.url) {
        setError(data.message ?? data.error ?? "Не удалось загрузить аватар");
        return;
      }
      setUrl(data.url);
      router.refresh();
    } catch {
      setError("Сетевая ошибка при загрузке");
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }
  async function remove() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/v1.1/me/avatar", {
        method: "DELETE",
      });
      if (res.status === 401) {
        router.push("/login?next=/dashboard/profile");
        return;
      }
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        message?: string;
      };
      if (!res.ok) {
        setError(data.message ?? data.error ?? "Не удалось удалить аватар");
        return;
      }
      setUrl(null);
      router.refresh();
    } catch {
      setError("Сетевая ошибка при удалении");
    } finally {
      setBusy(false);
    }
  }
  return (
    <section
      className="rounded-xl border border-white/10 bg-[#121214] p-5 md:p-6"
      aria-label="Загрузка аватара"
    >
      <div className="mb-4 flex items-center gap-2">
        <div className="h-5 w-5 rounded bg-[#FF6A00]/20" />
        <h2 className="font-display text-xl font-black text-white">Аватар</h2>
      </div>
      <div className="flex flex-wrap items-center gap-4">
        {url ? (
          <img
            src={url}
            alt={name}
            className={"h-20 w-20 shrink-0 rounded-full object-cover " + (RING[ring] || RING.none)}
          />
        ) : (
          <div
            className={
              "grid h-20 w-20 shrink-0 place-items-center rounded-full bg-[#16241C] font-display text-2xl font-black text-[#C9F24D] " +
              (RING[ring] || RING.none)
            }
          >
            {initials(name)}
          </div>
        )}
        <div className="min-w-0 flex-1">
          <p className="text-sm text-[#9AA3AF]">
            Поддерживаются JPG, PNG, WEBP. Максимум 2 MB. Загруженный аватар имеет приоритет над Steam-аватаром.
          </p>
          {!storageConfigured && (
            <p className="mt-2 text-sm font-bold text-[#F59E0B]">
              Хранилище аватаров не настроено. Добавь переменную окружения BLOB_READ_WRITE_TOKEN в Vercel.
            </p>
          )}
          {error && (
            <p className="mt-2 text-sm font-bold text-[#FFB3B3]" role="alert">
              {error}
            </p>
          )}
        </div>
      </div>
      <div className="mt-5 flex flex-wrap gap-3">
        <input
          ref={inputRef}
          id="avatar-file-input"
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void upload(f);
          }}
        />
        <label
          htmlFor="avatar-file-input"
          className={
            "inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-md px-4 py-3 text-base font-black transition " +
            (storageConfigured && !busy
              ? "bg-[#FF6A00] text-black hover:bg-[#FF8A3D]"
              : "pointer-events-none bg-white/5 text-[#6B7280]")
          }
        >
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
          Загрузить аватар
        </label>
        <button
          type="button"
          disabled={!storageConfigured || busy || !url}
          onClick={() => void remove()}
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-md border border-white/15 bg-white/5 px-4 py-3 text-base font-bold text-white transition hover:border-[#FF6A00]/50 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Trash2 className="h-4 w-4" />
          Удалить загруженный
        </button>
      </div>
    </section>
  );
}