"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ImagePlus, Layers, Loader2, X } from "lucide-react";

const TRANSLIT: Record<string, string> = {
  "\u0430": "a", "\u0431": "b", "\u0432": "v", "\u0433": "g", "\u0434": "d",
  "\u0435": "e", "\u0451": "e", "\u0436": "zh", "\u0437": "z", "\u0438": "i",
  "\u0439": "y", "\u043A": "k", "\u043B": "l", "\u043C": "m", "\u043D": "n",
  "\u043E": "o", "\u043F": "p", "\u0440": "r", "\u0441": "s", "\u0442": "t",
  "\u0443": "u", "\u0444": "f", "\u0445": "h", "\u0446": "c", "\u0447": "ch",
  "\u0448": "sh", "\u0449": "sch", "\u044A": "", "\u044B": "y", "\u044C": "",
  "\u044D": "e", "\u044E": "yu", "\u044F": "ya",
};

function slugify(input: string): string {
  const lower = input.toLowerCase().trim();
  let out = "";
  for (const ch of lower) {
    if (TRANSLIT[ch] !== undefined) out += TRANSLIT[ch];
    else out += ch;
  }
  return out
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 80);
}

export default function AddProjectForm() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const [description, setDescription] = useState("");
  const [website, setWebsite] = useState("");
  const [discord, setDiscord] = useState("");
  const [vk, setVk] = useState("");
  const [logo, setLogo] = useState<string | null>(null);
  const [banner, setBanner] = useState<string | null>(null);
  const [logoUrl, setLogoUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const logoRef = useRef<HTMLInputElement | null>(null);

  function onName(v: string) {
    setName(v);
    if (!slugTouched) setSlug(slugify(v));
  }

  function pickLogo(file: File) {
    setError(null);
    if (file.size > 2_500_000) {
      setError("\u0424\u0430\u0439\u043B \u0441\u043B\u0438\u0448\u043A\u043E\u043C \u0431\u043E\u043B\u044C\u0448\u043E\u0439");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const data = String(reader.result ?? "");
      if (data.length > 480_000) {
        setError("\u041A\u0430\u0440\u0442\u0438\u043D\u043A\u0430 \u0441\u043B\u0438\u0448\u043A\u043E\u043C \u0431\u043E\u043B\u044C\u0448\u0430\u044F");
        return;
      }
      setLogo(data);
    };
    reader.onerror = () => setError("\u041D\u0435 \u0443\u0434\u0430\u043B\u043E\u0441\u044C \u043F\u0440\u043E\u0447\u0438\u0442\u0430\u0442\u044C \u0444\u0430\u0439\u043B");
    reader.readAsDataURL(file);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const finalSlug = slug || slugify(name);
      const res = await fetch("/api/v1.1/projects/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          slug: finalSlug,
          description: description || undefined,
          logo: logoUrl.trim() || logo || undefined,
          website: website.trim(),
          discord: discord.trim(),
          vk: vk.trim(),
        }),
      });
      if (res.status === 401) {
        router.push("/login?next=/dashboard/add-project");
        return;
      }
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        projectId?: string;
      };
      if (!res.ok) {
        if (data.error === "SLUG_TAKEN") {
          setError("\u0422\u0430\u043A\u043E\u0439 slug \u0443\u0436\u0435 \u0437\u0430\u043D\u044F\u0442");
          return;
        }
        setError(data.error ?? "\u041D\u0435 \u0443\u0434\u0430\u043B\u043E\u0441\u044C \u0441\u043E\u0437\u0434\u0430\u0442\u044C \u043F\u0440\u043E\u0435\u043A\u0442");
        return;
      }
      if (data.projectId) {
        router.push("/dashboard/projects/" + data.projectId);
        router.refresh();
        return;
      }
      router.push("/dashboard/projects");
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
        <Layers className="h-5 w-5 text-[#FF6A00]" />
        <h2 className="font-display text-xl font-black text-white">
          {"\u041D\u043E\u0432\u044B\u0439 \u043F\u0440\u043E\u0435\u043A\u0442"}
        </h2>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <label className="grid gap-1.5">
          <span className="label text-[#9AA3AF]">{"\u041D\u0430\u0437\u0432\u0430\u043D\u0438\u0435"}</span>
          <input
            value={name}
            onChange={(e) => onName(e.target.value)}
            required
            minLength={2}
            maxLength={120}
            className={inputCls}
          />
        </label>

        <label className="grid gap-1.5">
          <span className="label text-[#9AA3AF]">Slug</span>
          <input
            value={slug}
            onChange={(e) => { setSlugTouched(true); setSlug(slugify(e.target.value)); }}
            required
            minLength={2}
            maxLength={80}
            className={inputCls + " font-mono"}
          />
        </label>
      </div>

      <label className="grid gap-1.5">
        <span className="label text-[#9AA3AF]">{"\u041E\u043F\u0438\u0441\u0430\u043D\u0438\u0435"}</span>
        <textarea
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          maxLength={2000}
          rows={4}
          className={inputCls + " resize-y"}
        />
      </label>

      <div className="rounded-lg border border-white/10 bg-[#17171A] p-4">
        <p className="label mb-2 text-[#9AA3AF]">{"\u041B\u043E\u0433\u043E\u0442\u0438\u043F"}</p>
        <div className="flex items-center gap-3">
          {logo || logoUrl.trim() ? (
            <img
              src={logoUrl.trim() || logo || ""}
              alt="logo"
              className="h-16 w-16 rounded-lg object-cover ring-1 ring-white/10"
            />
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
              onChange={(e) => { const f = e.target.files?.[0]; if (f) pickLogo(f); }}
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
          placeholder={"https://..."}
          className={inputCls + " mt-3"}
        />
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <label className="grid gap-1.5">
          <span className="label text-[#9AA3AF]">{"\u0421\u0430\u0439\u0442"}</span>
          <input value={website} onChange={(e) => setWebsite(e.target.value)} placeholder="https://" className={inputCls} />
        </label>
        <label className="grid gap-1.5">
          <span className="label text-[#9AA3AF]">Discord</span>
          <input value={discord} onChange={(e) => setDiscord(e.target.value)} placeholder="https://discord.gg/..." className={inputCls} />
        </label>
        <label className="grid gap-1.5">
          <span className="label text-[#9AA3AF]">VK</span>
          <input value={vk} onChange={(e) => setVk(e.target.value)} placeholder="https://vk.com/..." className={inputCls} />
        </label>
      </div>

      {error && (
        <p className="text-sm font-bold text-[#FFB3B3]" role="alert">{error}</p>
      )}

      <button
        type="submit"
        disabled={busy || name.trim().length < 2}
        className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-md bg-[#FF6A00] px-5 py-3 text-base font-black text-black transition hover:bg-[#FF8A3D] disabled:opacity-50"
      >
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Layers className="h-4 w-4" />}
        {"\u0421\u043E\u0437\u0434\u0430\u0442\u044C \u043F\u0440\u043E\u0435\u043A\u0442"}
      </button>
    </form>
  );
}