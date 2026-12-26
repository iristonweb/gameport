import { eq, desc, sql } from "drizzle-orm";
import { db } from "../../../packages/db/src/client";
import { users, projects, servers, products, orders, tickets, games } from "../../../packages/db/src/schema";

export type ProfileData = { balance: number; isPro: boolean; proExpiresAt: Date | null; createdAt: Date | null };
export async function getProfile(userId: string): Promise<ProfileData | null> {
  try {
    const rows = await db.select().from(users).where(eq(users.id, userId)).limit(1);
    if (rows.length === 0) return null;
    const u = rows[0];
    return { balance: u.balance ?? 0, isPro: !!u.isPro, proExpiresAt: u.proExpiresAt, createdAt: u.createdAt };
  } catch { return null; }
}

export type ProjectRow = {
  id: string;
  name: string;
  slug: string;
  logo: string | null;
  verified: boolean;
  servers: number;
  votes: number;
  players: number;
};
export async function getProjects(userId: string): Promise<ProjectRow[] | null> {
  try {
    const res = await db.execute(sql`
      SELECT p.id, p.name, p.slug, p.logo, p.is_verified AS verified,
             COUNT(s.id)::int AS servers,
             COALESCE(SUM(s.votes), 0)::int AS votes,
             COALESCE(SUM(s.current_players), 0)::int AS players
      FROM projects p
      LEFT JOIN servers s ON s.project_id = p.id
      WHERE p.owner_id = ${userId}
      GROUP BY p.id
      ORDER BY votes DESC, p.created_at DESC
    `);
    const rows = (((res as any).rows ?? res) as Array<Record<string, unknown>>);
    return rows.map((r) => ({
      id: String(r.id),
      name: String(r.name ?? ""),
      slug: String(r.slug ?? ""),
      logo: r.logo ? String(r.logo) : null,
      verified: Boolean(r.verified),
      servers: Number(r.servers ?? 0),
      votes: Number(r.votes ?? 0),
      players: Number(r.players ?? 0),
    }));
  } catch { return null; }
}

export type ProductRow = { id: string; name: string; price: number; category: string | null; available: boolean; server: string | null };
export async function getMyProducts(userId: string): Promise<ProductRow[] | null> {
  try {
    const projs = await db.select({ id: projects.id }).from(projects).where(eq(projects.ownerId, userId));
    const ids = projs.map((p) => p.id);
    if (ids.length === 0) return [];
    const srvs = await db.select().from(servers);
    const mine = srvs.filter((s) => ids.includes(s.projectId ?? ""));
    if (mine.length === 0) return [];
    const prods = await db.select().from(products);
    return prods
      .filter((p) => mine.some((s) => s.id === p.serverId))
      .map((p) => ({
        id: p.id, name: p.name, price: p.price, category: p.category,
        available: !!p.isAvailable,
        server: mine.find((s) => s.id === p.serverId)?.name ?? null,
      }));
  } catch { return null; }
}

export type OrderRow = { id: string; product: string; amount: number; status: string; date: Date };
export async function getOrders(userId: string): Promise<OrderRow[] | null> {
  try {
    const rows = await db.select({ o: orders, p: products })
      .from(orders)
      .leftJoin(products, eq(orders.productId, products.id))
      .where(eq(orders.userId, userId))
      .orderBy(desc(orders.createdAt))
      .limit(50);
    return rows.map((r) => ({
      id: r.o.id, product: r.p?.name ?? "Позиция", amount: r.o.amount,
      status: r.o.status ?? "pending", date: r.o.createdAt,
    }));
  } catch { return null; }
}

export type TicketRow = { id: string; subject: string; status: string; priority: string; response: string | null; date: Date };
export async function getTickets(userId: string): Promise<TicketRow[] | null> {
  try {
    const rows = await db.select().from(tickets).where(eq(tickets.userId, userId)).orderBy(desc(tickets.createdAt)).limit(50);
    return rows.map((t) => ({ id: t.id, subject: t.subject, status: t.status ?? "open", priority: t.priority ?? "normal", response: t.response ?? null, date: t.createdAt }));
  } catch { return null; }
}
export type GameRow = { id: string; slug: string; name: string };
export async function getGamesList(): Promise<GameRow[] | null> {
  try {
    return await db.select({ id: games.id, slug: games.slug, name: games.name }).from(games);
  } catch { return null; }
}
