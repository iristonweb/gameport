import { db } from "../../../../packages/db/src/client";
import { servers, games, products } from "../../../../packages/db/src/schema";
import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, ShoppingBag } from "lucide-react";
import PublicShop from "@/components/shop/PublicShop";
export const metadata = { title: "Магазин - GAMEPORT" };
async function getServer(id: string) {
  const rows = await db.select({ s: servers, g: games }).from(servers).leftJoin(games, eq(servers.gameId, games.id)).where(eq(servers.id, id)).limit(1);
  if (rows.length === 0) return null;
  const prods = await db.select().from(products).where(eq(products.serverId, id));
  return { ...rows[0], products: prods };
}
export default async function ShopPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const data = await getServer(id);
  if (!data) notFound();
  const { s, g } = data;
  return (
    <div className="mx-auto max-w-[1000px] px-6 py-10">
      <Link href={`/servers/${id}`} className="label mb-6 inline-flex items-center gap-2 hover:text-[#0E2A1F]">
        <ArrowLeft className="h-4 w-4" />Назад к серверу
      </Link>
      <div className="mb-8">
        <p className="label mb-2">{g?.name.toUpperCase()} · {s.gameMode ?? "-"}</p>
        <h1 className="font-display text-5xl font-bold">{s.name}</h1>
        <p className="label mt-2">Автодонат</p>
      </div>
      <PublicShop serverId={id} products={data.products} />
    </div>
  );
}