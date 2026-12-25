"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { motion, MotionConfig } from "framer-motion";
import { ArrowUpRight, CalendarDays, RotateCcw, Search, Tag, X } from "lucide-react";
export type BlogCard = {
  id: string;
  slug: string;
  title: string;
  excerpt: string | null;
  category: string | null;
  coverImage: string | null;
  publishedAt: string | null;
};
function normCat(value: string | null): string {
  const v = String(value ?? "").trim();
  return v.length > 0 ? v : "Общее";
}
function fmtDate(value: string | null): string {
  if (!value) return "дата уточняется";
  try {
    return new Date(value).toLocaleDateString("ru-RU", {
      day: "2-digit",
      month: "long",
      year: "numeric",
    });
  } catch {
    return value.slice(0, 10);
  }
}
export default function BlogClient({ rows }: { rows: BlogCard[] }) {
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("ALL");
  const categories = useMemo(
    () => ["ALL", ...Array.from(new Set(rows.map((r) => normCat(r.category))))],
    [rows]
  );
  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    return rows.filter((r) => {
      const rc = normCat(r.category);
      const okCat = cat === "ALL" || rc === cat;
      const okQ =
        !term ||
        r.title.toLowerCase().includes(term) ||
        String(r.excerpt ?? "").toLowerCase().includes(term) ||
        rc.toLowerCase().includes(term) ||
        r.slug.toLowerCase().includes(term);
      return okCat && okQ;
    });
  }, [rows, q, cat]);
  const isPlainView = q.trim().length === 0 && cat === "ALL";
  const featured = isPlainView && filtered.length > 0 ? filtered[0] : null;
  const rest = featured ? filtered.slice(1) : filtered;
  const state = rows.length === 0 ? "empty" : filtered.length === 0 ? "no-results" : "ok";
  return (
    <MotionConfig reducedMotion="user">
      <div data-blog-state={state} className="mx-auto max-w-[1200px] px-4 py-12 sm:px-6">
        <div className="mb-10 border-b border-white/10 pb-8">
          <p className="label mb-2 text-[#9AA3AF]">Сообщество / гайды</p>
          <h1 className="font-display text-4xl font-black text-white sm:text-5xl md:text-6xl">
            Блог <span className="text-[#FF6A00]">GAMEPORT</span>
          </h1>
          <p className="mt-4 max-w-2xl text-sm leading-relaxed text-[#9AA3AF] sm:text-base">
            Гайды по выживанию, разборы серверов, новости мониторинга и истории проектов. Без воды: только то, что помогает найти свой мир или вырастить сервер.
          </p>
        </div>
        <div className="mb-8 rounded-xl border border-white/10 bg-[#121214] p-3">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex min-w-[240px] flex-1 items-center gap-2 rounded-md bg-[#17171A] px-3 py-2 ring-1 ring-white/10 focus-within:ring-[#FF6A00]/60">
              <Search className="h-4 w-4 text-[#9A9186]" />
              <input
                type="search"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Поиск по статьям: тема, категория, ключ…"
                className="w-full bg-transparent text-base text-white outline-none placeholder:text-[#9A9186]"
              />
              {q && (
                <button
                  type="button"
                  onClick={() => setQ("")}
                  className="grid h-7 w-7 shrink-0 place-items-center rounded-md text-[#9A9186] transition hover:bg-white/5 hover:text-white"
                  title="Очистить"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              {categories.map((c) => (
                <button
                  key={c}
                  onClick={() => setCat(c)}
                  className={`min-h-[40px] rounded-md border px-3 py-2 text-xs font-semibold uppercase tracking-wide transition ${cat === c ? "border-[#FF6A00] bg-[#FF6A00]/15 text-[#FF8A3D]" : "border-white/10 text-[#9AA3AF] hover:bg-white/5 hover:text-white"}`}
                >
                  {c === "ALL" ? "Все" : c}
                </button>
              ))}
            </div>
          </div>
        </div>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <p className="label text-[#9AA3AF]">Найдено: {filtered.length} / {rows.length}</p>
          {(q || cat !== "ALL") && (
            <button
              onClick={() => { setQ(""); setCat("ALL"); }}
              className="inline-flex min-h-[36px] items-center gap-2 rounded-md border border-white/10 bg-white/5 px-3 text-xs font-bold text-[#9AA3AF] transition hover:text-white"
            >
              <RotateCcw className="h-3.5 w-3.5" /> Сбросить
            </button>
          )}
        </div>
        {state === "empty" && (
          <div className="rounded-xl border border-dashed border-white/15 bg-[#121214] p-16 text-center">
            <p className="font-display text-2xl font-black text-white">Пока нет статей</p>
            <p className="label mt-2 text-[#9A9186]">Первый пост появится после модерации в админке.</p>
          </div>
        )}
        {state === "no-results" && (
          <div className="rounded-xl border border-dashed border-white/15 bg-[#121214] p-14 text-center">
            <p className="font-display text-2xl font-black text-white">Ничего не найдено</p>
            <p className="label mt-2 text-[#9A9186]">Попробуй другой запрос или сними фильтр категории.</p>
          </div>
        )}
        {featured && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35 }}
            className="mb-8"
          >
            <Link
              href={`/blog/${featured.slug}`}
              className="lift group relative block overflow-hidden rounded-xl border border-white/10 bg-[#121214]"
            >
              <div className="grid gap-0 md:grid-cols-[1.1fr_0.9fr]">
                <div className="relative min-h-[260px] overflow-hidden bg-[#0F0F12]">
                  {featured.coverImage ? (
                    <img
                      src={featured.coverImage}
                      alt=""
                      loading="lazy"
                      decoding="async"
                      className="h-full w-full object-cover opacity-75 transition duration-500 group-hover:scale-105 group-hover:opacity-95"
                    />
                  ) : (
                    <div className="h-full w-full bg-gradient-to-br from-[#1A1208] via-[#121214] to-[#0A0A0B]" />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-[#0A0A0B] via-[#0A0A0B]/35 to-transparent md:bg-gradient-to-r md:from-transparent md:via-[#0A0A0B]/10 md:to-[#0A0A0B]" />
                </div>
                <div className="flex flex-col justify-center gap-4 p-6 md:p-8">
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-[#FF6A00]/30 bg-[#FF6A00]/10 px-3 py-1 text-xs font-black uppercase tracking-wide text-[#FF6A00]">
                      <Tag className="h-3.5 w-3.5" /> {normCat(featured.category)}
                    </span>
                    <span className="label inline-flex items-center gap-1.5 text-[#9A9186]">
                      <CalendarDays className="h-3.5 w-3.5" /> {fmtDate(featured.publishedAt)}
                    </span>
                  </div>
                  <h2 className="font-display text-2xl font-black leading-tight text-white group-hover:text-[#FF6A00] md:text-3xl">
                    {featured.title}
                  </h2>
                  {featured.excerpt && (
                    <p className="line-clamp-3 text-sm leading-relaxed text-[#9AA3AF] md:text-base">
                      {featured.excerpt}
                    </p>
                  )}
                  <span className="inline-flex items-center gap-2 text-sm font-bold text-[#FF6A00] transition group-hover:text-[#FF8A3D]">
                    Читать статью <ArrowUpRight className="h-4 w-4" />
                  </span>
                </div>
              </div>
            </Link>
          </motion.div>
        )}
        {rest.length > 0 && (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {rest.map((p, i) => (
              <motion.div
                key={p.id}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: Math.min(i, 8) * 0.04, duration: 0.3 }}
              >
                <Link
                  href={`/blog/${p.slug}`}
                  className="lift group relative flex h-full flex-col overflow-hidden rounded-xl border border-white/10 bg-[#121214]"
                >
                  <div className="relative aspect-[16/9] overflow-hidden bg-[#0F0F12]">
                    {p.coverImage ? (
                      <img
                        src={p.coverImage}
                        alt=""
                        loading="lazy"
                        decoding="async"
                        className="h-full w-full object-cover opacity-70 transition duration-500 group-hover:scale-105 group-hover:opacity-90"
                      />
                    ) : (
                      <div className="h-full w-full bg-gradient-to-br from-[#1A1208] via-[#121214] to-[#0A0A0B]" />
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-[#0A0A0B] via-transparent to-transparent" />
                    <ArrowUpRight className="absolute right-4 top-4 h-5 w-5 text-white/50 transition-transform group-hover:translate-x-1 group-hover:-translate-y-1" />
                  </div>
                  <div className="flex flex-1 flex-col gap-3 p-5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="label rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-[10px] font-black uppercase tracking-wide text-[#FF8A3D]">
                        {normCat(p.category)}
                      </span>
                      <span className="label text-[#9A9186]">{fmtDate(p.publishedAt)}</span>
                    </div>
                    <h3 className="font-display text-lg font-black leading-snug text-white group-hover:text-[#FF6A00]">
                      {p.title}
                    </h3>
                    {p.excerpt && (
                      <p className="line-clamp-3 text-sm leading-relaxed text-[#9AA3AF]">
                        {p.excerpt}
                      </p>
                    )}
                  </div>
                </Link>
              </motion.div>
            ))}
          </div>
        )}
      </div>
    </MotionConfig>
  );
}