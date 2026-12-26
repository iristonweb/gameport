"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ImagePlus, Layers, Loader2, Server, X } from "lucide-react";

type ProjectOption = { id: string; name: string };
type Game = { id: string; slug: string; name: string };
type Props = {
  projects: ProjectOption[];
  defaultProjectId?: string;
  projectNotFound?: boolean;
};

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

export default function AddServerForm({ projects, defaultProjectId, projectNotFound }: Props) {
  const router = useRouter();
  const [games, setGames] = useState<Game[]>([]);
  const [gameId, setGameId] = useState("");
  const [projectId, setProjectId] = useState(defaultProjectId ?? projects[0]?.id ?? "");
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
        setError("\u041A\u0430\u0440\u0442\u0438\u043D\u043A\u0430 \u0441\u043B\u0438\u0448\u043A\u043E\u043C \u0431\u043E\u043B\u044C\u0448\u0430\u044F \u0434\u0430\u0436\u0435 \u043F\u043E\u0441\u043B\u0435 \u0441\u0436\u0430\u0442\u0438\u044F.");
        return;
      }
      if (kind === "logo") setLogo(data);
      else setBanner(data);
    } catch {
      setError("\u041D\u0435 \u0443\u0434\u0430\u043B\u043E\u0441\u044C \u043F\u0440\u043E\u0447\u0438\u0442\u0430\u0442\u044C \u0438\u0437\u043E\u0431\u0440\u0430\u0436\u0435\u043D\u0438\u0435.");
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!projectId) {
      setError("\u0412\u044B\u0431\u0435\u0440\u0438\u0442\u0435 \u043F\u0440\u043E\u0435\u043A\u0442");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/v1.1/server/add", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, address, port: Number(port), gameId, projectId }),
      });
      if (res.status === 401) {
        router.push("/login?next=/dashboard/add-server");
        return;
      }
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        message?: string;
        server?: { id?: string };
        id?: string;
        serverId?: string;
      };
      if (!res.ok) {
        setError(data.message ?? data.error ?? "\u041D\u0435 \u0443\u0434\u0430\u043B\u043E\u0441\u044C \u0434\u043E\u0431\u0430\u0432\u0438\u0442\u044C \u0441\u0435\u0440\u0432\u0435\u0440");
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
          setError("\u0421\u0435\u0440\u0432\u0435\u0440 \u0434\u043E\u0431\u0430\u0432\u043B\u0435\u043D, \u043D\u043E \u043A\u0430\u0440\u0442\u0438\u043D\u043A\u0430 \u043D\u0435 \u0441\u043E\u0445\u0440\u0430\u043D\u0435\u043D\u0430: " + (md.error ?? "\u043E\u0448\u0438\u0431\u043A\u0430"));
          return;
        }
      }
      router.push("/dashboard/projects/" + projectId);
      router.refresh();
    } catch {
      setError("\u0421\u0435\u0442\u0435\u0432\u0430\u044F \u043E\u0448\u0438\u0431\u043A\u0430");
    } finally {
      setBusy(false);
    }
  }

  const inputCls =
    "min-h-[44px] w-full rounded-md border border-white/10 bg-[#17171A] px-3 py-2.5 text-base text-white outline-none transition focus:border-[#FF6A00]";

  return (
    <form onSubmit={submit} className="grid gap-5 rounded-xl border border-white/10 bg-[#121214] p-5 md:p-6">
      <div className="flex items-center gap-2">
        <Server className="h-5 w-5 text-[#FF6A00]" />
        <h2 className="font-display text-xl font-black text-white">
          {"\u041D\u043E\u0432\u044B\u0439 \u0441\u0435\u0440\u0432\u0435\u0440"}
        </h2>
      </div>

      {projectNotFound && (
        <div className="rounded-lg border border-[#FFB020]/30 bg-[#FFB020]/10 p-3 text-sm font-bold text-[#FFB020]">
          {"\u041F\u0440\u043E\u0435\u043A\u0442 \u043D\u0435 \u043D\u0430\u0439\u0434\u0435\u043D \u0441\u0440\u0435\u0434\u0438 \u0432\u0430\u0448\u0438\u0445. \u0412\u044B\u0431\u0435\u0440\u0438\u0442\u0435 \u0441\u0432\u043E\u0439 \u043F\u0440\u043E\u0435\u043A\u0442 \u0438\u0437 \u0441\u043F\u0438\u0441\u043A\u0430."}
        </div>
      )}

      <label className="grid gap-1.5">
        <span className="label text-[#9AA3AF]">
          {"\u0412\u044B\u0431\u0435\u0440\u0438\u0442\u0435 \u043F\u0440\u043E\u0435\u043A\u0442"}
        </span>
        <div className="relative">
          <select
            value={projectId}
            onChange={(e) => setProjectId(e.target.value)}
            required
            className={inputCls + " appearance-none pr-10"}
          >
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
          <Layers className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9A9186]" />
        </div>
      </label>

      <div className="grid gap-3 sm:grid-cols-2">
        <label className="grid gap-1.5">
          <span className="label text-[#9AA3AF]">
            {"\u041D\u0430\u0437\u0432\u0430\u043D\u0438\u0435"}
          </span>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            minLength={3}
            maxLength={100}
            className={inputCls}
          />
        </label>
        <label className="grid gap-1.5">
          <span className="label text-[#9AA3AF]">
            {"\u0418\u0433\u0440\u0430"}
          </span>
          <select
            value={gameId}
            onChange={(e) => setGameId(e.target.value)}
            required
            className={inputCls}
          >
            {games.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="grid gap-3 sm:grid-cols-[1fr_140px]">
        <label className="grid gap-1.5">
          <span className="label text-[#9AA3AF]">
            {"IP / \u0430\u0434\u0440\u0435\u0441"}
          </span>
          <input
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            required
            className={inputCls}
          />
        </label>
        <label className="grid gap-1.5">
          <span className="label text-[#9AA3AF]">
            {"\u041F\u043E\u0440\u0442"}
          </span>
          <input
            type="number"
            min={1}
            max={65535}
            value={port}
            onChange={(e) => setPort(e.target.value)}
            required
            className={inputCls}
          />
        </label>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-lg border border-white/10 bg-[#17171A] p-4">
          <p className="label mb-2 text-[#9AA3AF]">
            {"\u041B\u043E\u0433\u043E\u0442\u0438\u043F"}
          </p>
          <div className="flex items-center gap-3">
            {logo ? (
              <img src={logo} alt="logo" className="h-16 w-16 rounded-lg object-cover ring-1 ring-white/10" />
            ) : (
              <div className="grid h-16 w-16 place-items-center rounded-lg bg-white/5 text-[#9A9186]">
                <ImagePlus className="h-6 w-6" />
              </div>
            )}
            <div className="flex flex-col gap-2">
              <input
                ref={logoRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void pick(f, "logo");
                }}
              />
              <button
                type="button"
                onClick={() => logoRef.current?.click()}
                className="inline-flex min-h-[40px] items-center gap-2 rounded-md border border-white/15 bg-white/5 px-3 py-2 text-sm font-bold text-white hover:border-[#FF6A00]/50"
              >
                <ImagePlus className="h-4 w-4" />
                {"\u0417\u0430\u0433\u0440\u0443\u0437\u0438\u0442\u044C"}
              </button>
              {logo && (
                <button
                  type="button"
                  onClick={() => setLogo(null)}
                  className="inline-flex items-center gap-1 text-xs text-[#9AA3AF] hover:text-white"
                >
                  <X className="h-3 w-3" />
                  {"\u0443\u0431\u0440\u0430\u0442\u044C"}
                </button>
              )}
            </div>
          </div>
          <input
            value={logoUrl}
            onChange={(e) => setLogoUrl(e.target.value)}
            placeholder={"\u0438\u043B\u0438 https-\u0441\u0441\u044B\u043B\u043A\u0430"}
            className={inputCls + " mt-3"}
          />
        </div>

        <div className="rounded-lg border border-white/10 bg-[#17171A] p-4">
          <p className="label mb-2 text-[#9AA3AF]">
            {"\u0411\u0430\u043D\u043D\u0435\u0440"}
          </p>
          <div className="flex items-center gap-3">
            {banner ? (
              <img src={banner} alt="banner" className="h-16 w-28 rounded-lg object-cover ring-1 ring-white/10" />
            ) : (
              <div className="grid h-16 w-28 place-items-center rounded-lg bg-white/5 text-[#9A9186]">
                <ImagePlus className="h-6 w-6" />
              </div>
            )}
            <div className="flex flex-col gap-2">
              <input
                ref={bannerRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void pick(f, "banner");
                }}
              />
              <button
                type="button"
                onClick={() => bannerRef.current?.click()}
                className="inline-flex min-h-[40px] items-center gap-2 rounded-md border border-white/15 bg-white/5 px-3 py-2 text-sm font-bold text-white hover:border-[#FF6A00]/50"
              >
                <ImagePlus className="h-4 w-4" />
                {"\u0417\u0430\u0433\u0440\u0443\u0437\u0438\u0442\u044C"}
              </button>
              {banner && (
                <button
                  type="button"
                  onClick={() => setBanner(null)}
                  className="inline-flex items-center gap-1 text-xs text-[#9AA3AF] hover:text-white"
                >
                  <X className="h-3 w-3" />
                  {"\u0443\u0431\u0440\u0430\u0442\u044C"}
                </button>
              )}
            </div>
          </div>
          <input
            value={bannerUrl}
            onChange={(e) => setBannerUrl(e.target.value)}
            placeholder={"\u0438\u043B\u0438 https-\u0441\u0441\u044B\u043B\u043A\u0430"}
            className={inputCls + " mt-3"}
          />
        </div>
      </div>

      {error && (
        <p className="text-sm font-bold text-[#FFB3B3]" role="alert">
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={busy || !gameId || !projectId}
        className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-md bg-[#FF6A00] px-5 py-3 text-base font-black text-black transition hover:bg-[#FF8A3D] disabled:opacity-50"
      >
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Server className="h-4 w-4" />}
        {"\u0414\u043E\u0431\u0430\u0432\u0438\u0442\u044C \u0441\u0435\u0440\u0432\u0435\u0440"}
      </button>
    </form>
  );
}