import { db } from "../../../../packages/db/src/client";
import { servers, games, products } from "../../../../packages/db/src/schema";
import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import PublicShop from "@/components/shop/PublicShop";

export default async function ShopPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const rows = await db.select({ s: servers, g: games }).from(servers).leftJoin(games, eq(servers.gameId, games.id)).where(eq(servers.id, id)).limit(1);
  if (rows.length === 0) notFound();
  const prods = await db.select().from(products).where(eq(products.serverId, id));
  const { s, g } = rows[0];
  return (
    <div className="mx-auto max-w-[1000px] px-6 py-10">
      <Link href={"/servers/" + id} className="label mb-6 inline-flex items-center gap-2 hover:text-[#FF6A00]"><ArrowLeft className="h-4 w-4" />Назад к серверу</Link>
      <p className="label mb-2">{(g?.name ?? "Game").toUpperCase()} · автодонат</p>
      <h1 className="font-display text-4xl font-black text-white">{s.name}</h1>
      <div className="mt-8"><PublicShop serverId={id} products={prods} /></div>
    </div>
  );
}