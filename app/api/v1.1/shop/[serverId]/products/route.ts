import { NextResponse } from "next/server";
import { sql } from "drizzle-orm";
import { db } from "../../../../../../packages/db/src/client";
import { rateLimit } from "@/lib/security/rate-limit";
import { sha256 } from "@/lib/security/rate-limit";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
function unpack(res: unknown): any[] {
  if (Array.isArray(res)) return res;
  const r = res as { rows?: any[] };
  return r?.rows ?? [];
}
function mapProduct(p: any) {
  return {
    id: String(p.id ?? ""),
    name: String(p.name ?? p.title ?? "Товар"),
    description: p.description ?? null,
    category: String(p.category ?? "item"),
    priceCredits: Number(p.price_credits ?? p.priceCredits ?? 0),
    priceRub: p.price_rub == null ? null : Number(p.price_rub),
    stock: p.stock == null ? null : Number(p.stock),
    isActive: p.is_active == null ? true : Boolean(p.is_active),
    sortOrder: Number(p.sort_order ?? p.sortOrder ?? 0),
  };
}
export async function GET(_: Request, ctx: any) {
  // gp:anon-rate-limit
    const __h = _.headers;
    const __ip = __h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? (__h.get("x-real-ip") ?? "unknown");
    if (!(await rateLimit("api:api:v1:1:shop:serverId:products:" + sha256(__ip), 120, 60000))) {
      return NextResponse.json({ error: "RATE_LIMITED", retryAfterMs: 60000 }, { status: 429 });
    }

  try {
    const params = await ctx?.params;
    const serverId = String(params?.serverId ?? "");
    if (!serverId) {
      return NextResponse.json({ products: [], tier: 0, error: "serverId required" }, { status: 400 });
    }
    let rows: any[] = [];
    let tier = 0;
    let error: string | null = null;
    // Tier 1: полный безопасный набор (без rcon_command наружу).
    try {
      rows = unpack(
        await db.execute(sql`
          SELECT
            id,
            name,
            description,
            category,
            price_credits,
            price_rub,
            stock,
            is_active,
            sort_order
          FROM shop_products
          WHERE server_id = ${serverId}
            AND is_active = true
          ORDER BY sort_order DESC, id DESC
        `)
      );
      tier = 1;
    } catch (e1: any) {
      error = String(e1?.message ?? e1);
      // Tier 2: если вдруг нет name/description.
      try {
        rows = unpack(
          await db.execute(sql`
            SELECT
              id,
              category,
              price_credits,
              price_rub,
              stock,
              is_active,
              sort_order
            FROM shop_products
            WHERE server_id = ${serverId}
              AND is_active = true
            ORDER BY sort_order DESC, id DESC
          `)
        );
        tier = 2;
        error = null;
      } catch (e2: any) {
        error = String(e2?.message ?? e2);
        // Tier 3: минимальный fallback.
        try {
          rows = unpack(
            await db.execute(sql`
              SELECT
                id,
                category,
                price_credits,
                price_rub,
                stock
              FROM shop_products
              WHERE server_id = ${serverId}
            `)
          );
          tier = 3;
          error = null;
        } catch (e3: any) {
          error = String(e3?.message ?? e3);
        }
      }
    }
    return NextResponse.json({
      products: rows.map(mapProduct),
      tier,
      error,
    });
  } catch (e: any) {
    return NextResponse.json({
      products: [],
      tier: 0,
      error: String(e?.message ?? e),
    });
  }
}