"use client";

import { useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ImagePlus, Loader2, Pencil, Save, X } from "lucide-react";

type Project = {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  logo: string | null;
  banner: string | null;
  website: string | null;
  discord: string | null;
  vk: string | null;
  isVerified: boolean;
};

type Props = {
  project: Project;
};

type PatchResponse = {
  ok?: boolean;
  error?: string;
  message?: string;
  slug?: string;
  issues?: Array<{
    path?: Array<string | number>;
    message?: string;
  }>;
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

export default function EditProjectForm({ project }: Props) {
  const router = useRouter();
  const logoRef = useRef<HTMLInputElement | null>(null);

  const [name, setName] = useState(project.name);
  const [slug, setSlug] = useState(project.slug);
  const [description, setDescription] = useState(project.description ?? "");
  const [logo, setLogo] = useState(project.logo ?? "");
  const [banner, setBanner] = useState(project.banner ?? "");
  const [logoUrl, setLogoUrl] = useState(
    project.logo && !project.logo.startsWith("data:") ? project.logo : ""
  );
  const [website, setWebsite] = useState(project.website ?? "");
  const [discord, setDiscord] = useState(project.discord ?? "");
  const [vk, setVk] = useState(project.vk ?? "");

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const inputCls =
    "min-h-[44px] w-full rounded-md border border-white/10 bg-[#17171A] px-3 py-2.5 text-base text-white outline-none transition focus:border-[#FF6A00]";
  const textareaCls =
    "min-h-[140px] w-full resize-y rounded-md border border-white/10 bg-[#17171A] px-3 py-2.5 text-base text-white outline-none transition focus:border-[#FF6A00]";

  async function pickLogo(file: File) {
    setError(null);
    try {
      const data = await fileToDataUrl(file, 512, 512);
      if (data.length > 450000) {
        setError(
          "\u041A\u0430\u0440\u0442\u0438\u043D\u043A\u0430 \u0441\u043B\u0438\u0448\u043A\u043E\u043C \u0431\u043E\u043B\u044C\u0448\u0430\u044F \u0434\u0430\u0436\u0435 \u043F\u043E\u0441\u043B\u0435 \u0441\u0436\u0430\u0442\u0438\u044F."
        );
        return;
      }
      setLogo(data);
      setLogoUrl("");
    } catch {
      setError(
        "\u041D\u0435 \u0443\u0434\u0430\u043B\u043E\u0441\u044C \u043F\u0440\u043E\u0447\u0438\u0442\u0430\u0442\u044C \u0438\u0437\u043E\u0431\u0440\u0430\u0436\u0435\u043D\u0438\u0435."
      );
    }
  }

  function onLogoUrlChange(value: string) {
    setLogoUrl(value);
    setLogo(value);
  }

  function clearLogo() {
    setLogo("");
    setLogoUrl("");
  }

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

    setError(null);

    const cleanName = name.trim();
    const cleanSlug = slug.trim();

    if (cleanName.length < 2) {
      setError("\u041D\u0430\u0437\u0432\u0430\u043D\u0438\u0435 \u0434\u043E\u043B\u0436\u043D\u043E \u0431\u044B\u0442\u044C \u043C\u0438\u043D\u0438\u043C\u0443\u043C 2 \u0441\u0438\u043C\u0432\u043E\u043B\u0430.");
      return;
    }

    if (cleanSlug.length < 2) {
      setError("slug \u0434\u043E\u043B\u0436\u0435\u043D \u0431\u044B\u0442\u044C \u043C\u0438\u043D\u0438\u043C\u0443\u043C 2 \u0441\u0438\u043C\u0432\u043E\u043B\u0430.");
      return;
    }

    setBusy(true);

    try {
      const res = await fetch("/api/v1.1/projects/" + project.id, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: cleanName,
          slug: cleanSlug,
          description: description.trim(),
          logo: logo.trim(),
          banner: banner.trim(),
          website: website.trim(),
          discord: discord.trim(),
          vk: vk.trim(),
        }),
      });

      if (res.status === 401) {
        router.push("/login?next=" + encodeURIComponent("/dashboard/projects/" + project.id + "/edit"));
        return;
      }

      const data = (await res.json().catch(() => ({}))) as PatchResponse;

      if (!res.ok) {
        if (res.status === 409) {
          setError("\u0421\u043B\u0430\u0433 \u0443\u0436\u0435 \u0437\u0430\u043D\u044F\u0442.");
          return;
        }

        if (res.status === 404) {
          setError(
            "\u041F\u0440\u043E\u0435\u043A\u0442 \u043D\u0435 \u043D\u0430\u0439\u0434\u0435\u043D \u0438\u043B\u0438 \u0443 \u0442\u0435\u0431\u044F \u043D\u0435\u0442 \u0434\u043E\u0441\u0442\u0443\u043F\u0430."
          );
          return;
        }

        const firstIssue = data.issues && data.issues.length ? data.issues[0].message : null;
        setError(
          data.message ??
            data.error ??
            firstIssue ??
            "\u041D\u0435 \u0443\u0434\u0430\u043B\u043E\u0441\u044C \u0441\u043E\u0445\u0440\u0430\u043D\u0438\u0442\u044C."
        );
        return;
      }

      router.push("/dashboard/projects/" + project.id);
      router.refresh();
    } catch {
      setError("\u0421\u0435\u0442\u0435\u0432\u0430\u044F \u043E\u0448\u0438\u0431\u043A\u0430.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      onSubmit={submit}
      className="grid gap-5 rounded-xl border border-white/10 bg-[#121214] p-5 md:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Pencil className="h-5 w-5 text-[#FF6A00]" />
          <h2 className="font-display text-xl font-black text-white">
            {"\u0414\u0430\u043D\u043D\u044B\u0435 \u043F\u0440\u043E\u0435\u043A\u0442\u0430"}
          </h2>
        </div>

        {project.isVerified ? (
          <span className="rounded-full bg-[#10B981]/15 px-2.5 py-1 text-xs font-black text-[#10B981]">
            {"\u041F\u0440\u043E\u0432\u0435\u0440\u0435\u043D\u043D\u044B\u0439"}
          </span>
        ) : (
          <span className="rounded-full bg-white/5 px-2.5 py-1 text-xs font-black text-[#9A9186]">
            {"\u041D\u0430 \u043C\u043E\u0434\u0435\u0440\u0430\u0446\u0438\u0438"}
          </span>
        )}
      </div>

      {error && (
        <p className="text-sm font-bold text-[#FFB3B3]" role="alert">
          {error}
        </p>
      )}

      <div className="grid gap-3 sm:grid-cols-2">
        <label className="grid gap-1.5">
          <span className="label text-[#9AA3AF]">
            {"\u041D\u0430\u0437\u0432\u0430\u043D\u0438\u0435"}
          </span>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            minLength={2}
            maxLength={120}
            className={inputCls}
          />
        </label>

        <label className="grid gap-1.5">
          <span className="label text-[#9AA3AF]">
            {"\u0410\u0434\u0440\u0435\u0441 \u043F\u0440\u043E\u0435\u043A\u0442\u0430 (slug)"}
          </span>
          <input
            value={slug}
            onChange={(e) => setSlug(e.target.value)}
            required
            minLength={2}
            maxLength={80}
            className={inputCls + " font-mono"}
          />
        </label>
      </div>

      <p className="-mt-2 text-xs text-[#9A9186]">
        {"\u041E\u0441\u0442\u043E\u0440\u043E\u0436\u043D\u043E: \u0441\u043C\u0435\u043D\u0430 slug \u043C\u0435\u043D\u044F\u0435\u0442 \u043F\u0443\u0431\u043B\u0438\u0447\u043D\u044B\u0439 \u0430\u0434\u0440\u0435\u0441 \u043F\u0440\u043E\u0435\u043A\u0442\u0430."}
      </p>

      <label className="grid gap-1.5">
        <span className="label text-[#9AA3AF]">
          {"\u041E\u043F\u0438\u0441\u0430\u043D\u0438\u0435"}
        </span>
        <textarea
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          maxLength={2000}
          className={textareaCls}
          placeholder={"\u041A\u0440\u0430\u0442\u043A\u043E\u0435 \u043E\u043F\u0438\u0441\u0430\u043D\u0438\u0435 \u043F\u0440\u043E\u0435\u043A\u0442\u0430"}
        />
      </label>

      <div className="rounded-lg border border-white/10 bg-[#17171A] p-4">
        <p className="label mb-3 text-[#9AA3AF]">
          {"\u041B\u043E\u0433\u043E\u0442\u0438\u043F"}
        </p>

        <div className="flex flex-wrap items-center gap-4">
          {logo ? (
            <img
              src={logo}
              alt="project logo"
              className="h-20 w-20 rounded-xl object-cover ring-1 ring-white/10"
            />
          ) : (
            <div className="grid h-20 w-20 place-items-center rounded-xl bg-white/5 text-[#9A9186]">
              <ImagePlus className="h-7 w-7" />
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
                if (f) void pickLogo(f);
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
                onClick={clearLogo}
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
          onChange={(e) => onLogoUrlChange(e.target.value)}
          placeholder={"\u0438\u043B\u0438 https-\u0441\u0441\u044B\u043B\u043A\u0430"}
          className={inputCls + " mt-3"}
        />
      </div>

      
      <div className="rounded-lg border border-white/10 bg-[#17171A] p-4">
        <p className="label mb-3 text-[#9AA3AF]">аннер</p>
        <div className="flex flex-wrap items-center gap-4">
          {banner ? (
            <img src={banner} alt="project banner" className="h-20 w-40 rounded-xl object-cover ring-1 ring-white/10" />
          ) : (
            <div className="grid h-20 w-40 place-items-center rounded-xl bg-white/5 text-[#9A9186] text-xs">
              1200x400
            </div>
          )}
        </div>
        <input
          value={banner}
          onChange={(e) => setBanner(e.target.value)}
          placeholder="https://... или data:image/..."
          className={inputCls + " mt-3"}
        />
        <p className="text-xs text-[#9A9186] mt-1">тобразится над описанием проекта</p>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <label className="grid gap-1.5">
          <span className="label text-[#9AA3AF]">
            {"\u0421\u0430\u0439\u0442"}
          </span>
          <input
            value={website}
            onChange={(e) => setWebsite(e.target.value)}
            maxLength={300}
            placeholder="https://..."
            className={inputCls}
          />
        </label>

        <label className="grid gap-1.5">
          <span className="label text-[#9AA3AF]">
            {"\u0421\u0441\u044B\u043B\u043A\u0430 Discord"}
          </span>
          <input
            value={discord}
            onChange={(e) => setDiscord(e.target.value)}
            maxLength={200}
            placeholder="https://discord.gg/..."
            className={inputCls}
          />
        </label>

        <label className="grid gap-1.5">
          <span className="label text-[#9AA3AF]">
            {"\u0421\u0441\u044B\u043B\u043A\u0430 VK"}
          </span>
          <input
            value={vk}
            onChange={(e) => setVk(e.target.value)}
            maxLength={200}
            placeholder="https://vk.com/..."
            className={inputCls}
          />
        </label>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="submit"
          disabled={busy || name.trim().length < 2 || slug.trim().length < 2}
          className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-md bg-[#FF6A00] px-5 py-3 text-base font-black text-black transition hover:bg-[#FF8A3D] disabled:opacity-50"
        >
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          {"\u0421\u043E\u0445\u0440\u0430\u043D\u0438\u0442\u044C"}
        </button>

        <Link
          href={"/dashboard/projects/" + project.id}
          className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-md border border-white/15 bg-white/5 px-5 py-3 text-base font-bold text-white transition hover:border-[#FF6A00]/50"
        >
          <ArrowLeft className="h-4 w-4" />
          {"\u041E\u0442\u043C\u0435\u043D\u0430"}
        </Link>
      </div>
    </form>
  );
}