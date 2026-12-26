"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ImagePlus, Loader2, Server, X } from "lucide-react";
type Props = { [key: string]: unknown };
type Game = { id: string; slug: string; name: string };
async function fileToDataUrl(file: File, maxW: number, maxH: number): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = () => reject(new Error("BAD_IMAGE"));
      i.src = url;
    });
    const scale = Math.min(1, maxW / img.width, maxH / img.height);
    const w = Math.max(1, Math.round(img.width * scale));
    const h = Math.max(1, Math.round(img.height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("NO_CANVAS");
    ctx.drawImage(img, 0, 0, w, h);
    return canvas.toDataURL("image/jpeg", 0.82);
  } finally {
    URL.revokeObjectURL(url);
  }
}
export default function AddServerForm(_props: Props) {
  const router = useRouter();
  const sp = useSearchParams();
  const projectId = sp.get("projectId") ?? undefined;
  const [games, setGames] = useState<Game[]>([]);
  const [gameId, setGameId] = useState("");
  const [name, setName] = useState("");
  const [address, setAddress] = useState("");
  const [port, setPort] = useState("2302");
  const [logo, setLogo] = useState<string | null>(null);
  const [banner, setBanner] = useState<string | null>(null);
  const [logoUrl, setLogoUrl] = useState("");
  const [bannerUrl, setBannerUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const logoRef = useRef<HTMLInputElement | null>(null);
  const bannerRef = useRef<HTMLInputElement | null>(null);
  useEffect(() => {
    (async () => {
      const res = await fetch("/api/v1.1/games");
      const data = (await res.json().catch(() => ({}))) as { games?: Game[] };
      const list = data.games ?? [];
      setGames(list);
      if (list.length > 0) setGameId(list[0].id);
    })();
  }, []);
  async function pick(file: File, kind: "logo" | "banner") {
    setError(null);
    try {
      const data = await fileToDataUrl(file, kind === "logo" ? 256 : 1200, kind === "logo" ? 256 : 400);
      if (data.length > 350000) {
        setError("Картинка слишком большая даже после сжатия. Выбери другое изображение.");
        return;
      }
      if (kind === "logo") setLogo(data);
      else setBanner(data);
    } catch {
      setError("Не удалось прочитать изображение.");
    }
  }
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/v1.1/server/add", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, address, port: Number(port), gameId, projectId }),
      });
      if (res.status === 401) { router.push("/login?next=/dashboard/add-server"); return; }
      const data = (await res.json().catch(() => ({}))) as { error?: string; message?: string; server?: { id?: string }; id?: string; serverId?: string };
      if (!res.ok) {
        setError(data.message ?? data.error ?? "Не удалось добавить сервер");
        return;
      }
      const serverId = data.server?.id ?? data.id ?? data.serverId;
      const finalLogo = logoUrl.trim() || logo;
      const finalBanner = bannerUrl.trim() || banner;
      if (serverId && (finalLogo || finalBanner)) {
        const mr = await fetch("/api/v1.1/server/media", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ serverId, logo: finalLogo ?? undefined, banner: finalBanner ?? undefined }),
        });
        if (!mr.ok) {
          const md = (await mr.json().catch(() => ({}))) as { error?: string };
          setError("Сервер добавлен, но картинка не сохранена: " + (md.error ?? "ошибка"));
          return;
        }
      }
      router.push(projectId ? "/dashboard/projects/" + projectId : "/dashboard/servers");
      router.refresh();
    } catch {
      setError("Сетевая ошибка");
    } finally {
      setBusy(false);
    }
  }
  const inputCls = "min-h-[44px] w-full rounded-md border border-white/10 bg-[#17171A] px-3 py-2.5 text-base text-white outline-none transition focus:border-[#FF6A00]";
  return (
    <form onSubmit={submit} className="grid gap-5 rounded-xl border border-white/10 bg-[#121214] p-5 md:p-6">
      <div className="flex items-center gap-2">
        <Server className="h-5 w-5 text-[#FF6A00]" />
        <h2 className="font-display text-xl font-black text-white">Новый сервер</h2>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="grid gap-1.5">
          <span className="label text-[#9AA3AF]">Название</span>
          <input value={name} onChange={(e) => setName(e.target.value)} required minLength={3} maxLength={100} className={inputCls} />
        </label>
        <label className="grid gap-1.5">
          <span className="label text-[#9AA3AF]">Игра</span>
          <select value={gameId} onChange={(e) => setGameId(e.target.value)} required className={inputCls}>
            {games.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
          </select>
        </label>
      </div>
      <div className="grid gap-3 sm:grid-cols-[1fr_140px]">
        <label className="grid gap-1.5">
          <span className="label text-[#9AA3AF]">IP / адрес</span>
          <input value={address} onChange={(e) => setAddress(e.target.value)} required className={inputCls} />
        </label>
        <label className="grid gap-1.5">
          <span className="label text-[#9AA3AF]">Порт</span>
          <input type="number" min={1} max={65535} value={port} onChange={(e) => setPort(e.target.value)} required className={inputCls} />
        </label>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-lg border border-white/10 bg-[#17171A] p-4">
          <p className="label mb-2 text-[#9AA3AF]">Логотип</p>
          <div className="flex items-center gap-3">
            {logo ? (
              <img src={logo} alt="logo" className="h-16 w-16 rounded-lg object-cover ring-1 ring-white/10" />
            ) : (
              <div className="grid h-16 w-16 place-items-center rounded-lg bg-white/5 text-[#9A9186]"><ImagePlus className="h-6 w-6" /></div>
            )}
            <div className="flex flex-col gap-2">
              <input ref={logoRef} type="file" accept="image/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) void pick(f, "logo"); }} />
              <button type="button" onClick={() => logoRef.current?.click()} className="inline-flex min-h-[40px] items-center gap-2 rounded-md border border-white/15 bg-white/5 px-3 py-2 text-sm font-bold text-white hover:border-[#FF6A00]/50">
                <ImagePlus className="h-4 w-4" /> Загрузить
              </button>
              {logo && <button type="button" onClick={() => setLogo(null)} className="inline-flex items-center gap-1 text-xs text-[#9AA3AF] hover:text-white"><X className="h-3 w-3" /> убрать</button>}
            </div>
          </div>
          <input value={logoUrl} onChange={(e) => setLogoUrl(e.target.value)} placeholder="или https-ссылка" className={inputCls + " mt-3"} />
        </div>
        <div className="rounded-lg border border-white/10 bg-[#17171A] p-4">
          <p className="label mb-2 text-[#9AA3AF]">Баннер</p>
          <div className="flex items-center gap-3">
            {banner ? (
              <img src={banner} alt="banner" className="h-16 w-28 rounded-lg object-cover ring-1 ring-white/10" />
            ) : (
              <div className="grid h-16 w-28 place-items-center rounded-lg bg-white/5 text-[#9A9186]"><ImagePlus className="h-6 w-6" /></div>
            )}
            <div className="flex flex-col gap-2">
              <input ref={bannerRef} type="file" accept="image/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) void pick(f, "banner"); }} />
              <button type="button" onClick={() => bannerRef.current?.click()} className="inline-flex min-h-[40px] items-center gap-2 rounded-md border border-white/15 bg-white/5 px-3 py-2 text-sm font-bold text-white hover:border-[#FF6A00]/50">
                <ImagePlus className="h-4 w-4" /> Загрузить
              </button>
              {banner && <button type="button" onClick={() => setBanner(null)} className="inline-flex items-center gap-1 text-xs text-[#9AA3AF] hover:text-white"><X className="h-3 w-3" /> убрать</button>}
            </div>
          </div>
          <input value={bannerUrl} onChange={(e) => setBannerUrl(e.target.value)} placeholder="или https-ссылка" className={inputCls + " mt-3"} />
        </div>
      </div>
      {error && <p className="text-sm font-bold text-[#FFB3B3]" role="alert">{error}</p>}
      <button type="submit" disabled={busy || !gameId} className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-md bg-[#FF6A00] px-5 py-3 text-base font-black text-black transition hover:bg-[#FF8A3D] disabled:opacity-50">
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Server className="h-4 w-4" />}
        Добавить сервер
      </button>
    </form>
  );
}