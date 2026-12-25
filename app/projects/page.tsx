import { sql } from "drizzle-orm";
import { db } from "../../packages/db/src/client";
import ProjectsClient, { type ProjectRow } from "@/components/projects/ProjectsClient";
export const metadata = {
  title: "Проекты - GAMEPORT",
  description: "Реальные серверные сети из мониторинга GAMEPORT: онлайн, игроки, голоса и связи проектов.",
};
export const dynamic = "force-dynamic";
async function getProjects(): Promise<ProjectRow[]> {
  try {
    const res = await db.execute(sql`
      SELECT
        p.id,
        p.slug,
        p.name,
        p.description,
        p.logo,
        p.website,
        p.discord,
        p.vk,
        p.is_verified AS verified,
        COUNT(s.id)::int AS "serverCount",
        COUNT(s.id) FILTER (WHERE s.status = 'online')::int AS "onlineCount",
        COALESCE(SUM(s.current_players) FILTER (WHERE s.status = 'online' AND NOT COALESCE(s.players_suspect, false)), 0)::int AS players,
        COALESCE(SUM(s.votes), 0)::int AS votes
      FROM projects p
      LEFT JOIN servers s ON s.project_id = p.id
      GROUP BY p.id
      HAVING COUNT(s.id) > 0
      ORDER BY players DESC, COUNT(s.id) DESC
      LIMIT 30
    `);
    const rows = ((res as any).rows ?? res) as any[];
    return rows.map((r) => ({
      id: String(r.id),
      slug: String(r.slug),
      name: String(r.name),
      description: r.description ? String(r.description) : null,
      logo: r.logo ? String(r.logo) : null,
      website: r.website ? String(r.website) : null,
      discord: r.discord ? String(r.discord) : null,
      vk: r.vk ? String(r.vk) : null,
      verified: Boolean(r.verified),
      serverCount: Number(r.serverCount ?? 0),
      onlineCount: Number(r.onlineCount ?? 0),
      players: Number(r.players ?? 0),
      votes: Number(r.votes ?? 0),
    }));
  } catch {
    return [];
  }
}
export default async function ProjectsPage() {
  const list = await getProjects();
  return <ProjectsClient rows={list} />;
}