import Link from "next/link";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { Coins, ArrowLeft } from "lucide-react";
import { getCheckedSessionUser } from "@/lib/auth/session-server";
import { getWalletSummary } from "@/lib/wallet";
import { listProducts } from "@/lib/shop-engine";
import CreditsBuyButton from "@/components/shop/CreditsBuyButton";
import { db } from "../../../../packages/db/src/client";
import { servers } from "../../../../packages/db/src/schema";
export const dynamic = "force-dynamic";
export default async function CreditsShopPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [srv] = await db.select({ id: servers.id, name: servers.name }).from(servers).where(eq(servers.id, id)).limit(1);
  if (!srv) notFound();
  let products: Awaited<ReturnType<typeof listProducts>> = [];
  try { products = (await listProducts(id)).filter((p) => Number(p.priceCredits) > 0); } catch {}
  const session = await getCheckedSessionUser();
  let balance: number | null = null;
  if (session) {
    try { balance = (await getWalletSummary(session.id)).balance; } catch {}
  }
  return (
    <div className="mx-auto max-w-[1200px] px-4 py-10 sm:px-6">
      <Link href={"/servers/" + id} className="label mb-6 inline-flex min-h-[44px] items-center gap-2 text-[#9AA3AF] hover:text-[#FF6A00]">
        <ArrowLeft className="h-4 w-4" /> Назад к серверу
      </Link>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="label mb-1 text-[#9AA3AF]">Магазин за кредиты</p>
          <h1 className="font-display text-3xl font-black text-white sm:text-4xl">{srv.name}</h1>
          <p className="mt-2 text-sm text-[#9AA3AF]">Предметы, VIP и услуги этого сервера за кредиты GAMEPORT. Выдача через RCON после покупки.</p>
        </div>
        <div className="rounded-xl border border-[#FF6A00]/30 bg-[#FF6A00]/10 px-4 py-3">
          <p className="label mb-1 text-[#9AA3AF]">Ваш баланс</p>
          <p className="font-display text-2xl font-black text-white">
            <Coins className="mr-1 inline h-5 w-5 text-[#FF6A00]" />
            {balance === null ? "-" : balance}
          </p>
          {!session && (
            <Link href="/login?next=/servers" className="mt-1 inline-block text-sm font-bold text-[#FF6A00] underline">Войти</Link>
          )}
        </div>
      </div>
      {products.length === 0 ? (
        <div className="mt-8 rounded-xl border border-white/10 bg-[#121214] p-8 text-center">
          <p className="text-sm text-[#9AA3AF]">Владелец ещё не добавил товары за кредиты. Загляни позже или голосуй за сервер, чтобы заработать кредиты.</p>
          <Link href="/servers" className="mt-4 inline-flex min-h-[44px] items-center rounded-md bg-[#FF6A00] px-5 py-2.5 text-base font-black text-black">Голосовать за серверы</Link>
        </div>
      ) : (
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {products.map((p) => (
            <div key={p.id} className="rounded-xl border border-white/10 bg-[#121214] p-5">
              <p className="label mb-1 text-[#9AA3AF]">{p.category}</p>
              <h2 className="font-display text-xl font-black text-white">{p.name}</h2>
              {p.description && <p className="mt-2 text-sm text-[#9AA3AF]">{p.description}</p>}
              <p className="mt-3 font-display text-2xl font-black text-[#FF6A00]">{p.priceCredits} кредитов</p>
              {p.stock !== null && <p className="mt-1 text-xs text-[#9A9186]">Остаток: {p.stock}</p>}
              <CreditsBuyButton productId={p.id} priceCredits={p.priceCredits} name={p.name} />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}