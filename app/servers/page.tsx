import Link from "next/link";
import { sql } from "drizzle-orm";
import { Layers, X } from "lucide-react";
import ServersClient from "@/components/servers/ServersClient";
import { loadCatalog, type CatalogRow } from "@/lib/catalog";
import { db } from "../../packages/db/src/client";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;
export const metadata = {
  title: "Серверы - GAMEPORT",
  description: "Живой каталог игровых серверов: онлайн, пинг, голоса и рейтинг.",
};
async function loadProject(slug: string): Promise<{ id: string; name: string; slug: string } | null> {
  try {
    const res = await db.execute(sql`SELECT id, name, slug FROM projects WHERE slug = ${slug} LIMIT 1`);
    const rows = ((res as any).rows ?? res) as any[];
    const r = rows[0];
    if (!r) return null;
    return { id: String(r.id), name: String(r.name), slug: String(r.slug) };
  } catch {
    return null;
  }
}
async function projectServerIds(projectId: string): Promise<Set<string>> {
  try {
    const res = await db.execute(sql`SELECT id::text AS id FROM servers WHERE project_id = ${projectId}::uuid`);
    const rows = ((res as any).rows ?? res) as any[];
    return new Set(rows.map((r) => String(r.id)));
  } catch {
    return new Set();
  }
}
export default async function ServersPage({ searchParams }: { searchParams: Promise<{ project?: string }> }) {
  const sp = await searchParams;
  const projectSlug = String(sp?.project ?? "").trim().slice(0, 80);
  let rows: CatalogRow[] = [];
  let error: string | null = null;
  try {
    const res = await loadCatalog(projectSlug ? 2000 : 500);
    rows = res.rows;
    error = res.error;
  } catch (e: any) {
    error = String(e?.message ?? e);
  }
  let project: { name: string; slug: string; total: number; shown: number } | null = null;
  if (projectSlug) {
    const p = await loadProject(projectSlug);
    if (p) {
      const ids = await projectServerIds(p.id);
      rows = rows.filter((r) => ids.has(String((r as any).id)));
      project = { name: p.name, slug: p.slug, total: ids.size, shown: rows.length };
    }
  }
  return (
    <div data-servers-page="1" data-servers-project={project?.slug ?? ""}>
      {project && (
        <div className="mx-auto max-w-[1400px] px-4 pt-6 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#FF6A00]/30 bg-[#FF6A00]/[0.07] px-4 py-3">
            <div className="flex min-w-0 items-center gap-3">
              <Layers className="h-5 w-5 shrink-0 text-[#FF6A00]" />
              <div className="min-w-0">
                <p className="label text-[#FF6A00]">Фильтр по проекту</p>
                <p className="font-display truncate text-lg font-black text-white">{project.name}</p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="label text-[#9AA3AF]">
                В витрине {project.shown} из {project.total}
              </span>
              <Link
                href={`/projects/${project.slug}`}
                className="rounded-md border border-white/10 bg-white/5 px-3 py-2 text-xs font-bold text-[#9AA3AF] transition hover:border-[#FF6A00]/40 hover:text-white"
              >
                Все серверы сети
              </Link>
              <Link
                href="/servers"
                className="inline-flex items-center gap-1.5 rounded-md bg-white/10 px-3 py-2 text-xs font-bold text-white transition hover:bg-white/15"
              >
                <X className="h-3.5 w-3.5" /> Сбросить
              </Link>
            </div>
          </div>
          {project.shown < project.total && (
            <p className="mt-2 text-xs text-[#9A9186]">
              Витрина показывает топ‑серверы по играм. Полный список сети - на странице проекта.
            </p>
          )}
        </div>
      )}
      <ServersClient rows={rows} loadError={!!error && rows.length === 0} />
    </div>
  );
}