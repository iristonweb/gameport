import { sql } from "drizzle-orm";
import { db } from "../../packages/db/src/client";
import GiveawaysClient, { type GiveawayItem } from "@/components/giveaways/GiveawaysClient";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const metadata = {
  title: "Розыгрыши - GAMEPORT",
  description: "Активные и завершённые розыгрыши VIP, кредитов, ресурсов и призов от серверов GAMEPORT.",
};
async function getGiveaways(): Promise<GiveawayItem[]> {
  try {
    const res = await db.execute(sql`
      SELECT
        g.id,
        g.title,
        g.prize,
        g.description,
        g.image_url,
        g.end_date,
        g.created_at,
        g.status,
        (SELECT COUNT(*)::int FROM giveaway_entries e WHERE e.giveaway_id = g.id) AS participants,
        u.name AS winner_name
      FROM giveaways g
      LEFT JOIN users u ON u.id = g.winner_id
      WHERE g.status IN ('active', 'ended')
      ORDER BY
        CASE WHEN g.status = 'active' THEN 0 ELSE 1 END,
        g.end_date DESC
      LIMIT 50
    `);
    const rows = ((res as any).rows ?? res) as any[];
    return rows.map((r) => ({
      id: String(r.id),
      title: String(r.title ?? "Без названия"),
      prize: String(r.prize ?? "Приз уточняется"),
      description: r.description ? String(r.description) : null,
      imageUrl: r.image_url ? String(r.image_url) : null,
      endDate: new Date(r.end_date).toISOString(),
      createdAt: new Date(r.created_at).toISOString(),
      status: String(r.status ?? "active"),
      participants: Number(r.participants ?? 0),
      winnerName: r.winner_name ? String(r.winner_name) : null,
    }));
  } catch {
    return [];
  }
}
export default async function GiveawaysPage() {
  const rows = await getGiveaways();
  return <GiveawaysClient rows={rows} />;
}