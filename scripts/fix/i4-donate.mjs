import fs from "node:fs";
import path from "node:path";
const R = process.cwd();
const BK = path.join(R, ".gameport-backups", "i4-donate");
fs.mkdirSync(BK, { recursive: true });
const nobom = s => s.charCodeAt(0) === 0xFEFF ? s.slice(1) : s;
const P = p => path.join(R, p);
const rd = p => fs.readFileSync(P(p), "utf8");
const wr = (p, s) => { fs.mkdirSync(path.dirname(P(p)), { recursive: true }); fs.writeFileSync(P(p), s, "utf8"); };
function bk(p){ if(!fs.existsSync(P(p)))return; const d=path.join(BK,p.replace(/[\\/:*?"<>|[\]]/g,"_")); fs.mkdirSync(path.dirname(d),{recursive:true}); fs.copyFileSync(P(p),d); }
const out=[], warn=[];
function patch(file, pairs, regexes){
  if(!fs.existsSync(P(file))){ warn.push("missing "+file); return; }
  bk(file);
  let s = nobom(rd(file)), n = 0;
  for (const [a,b] of (pairs||[])){
    if(!s.includes(a)){ warn.push(file+" :: not found :: "+String(a).slice(0,70)); continue; }
    n += s.split(a).length - 1; s = s.split(a).join(b);
  }
  for (const [re,b] of (regexes||[])){
    const hits = (s.match(re)||[]).length;
    if(!hits){ warn.push(file+" :: regex miss :: "+String(re).slice(0,60)); continue; }
    s = s.replace(re,b); n += hits;
  }
  wr(file,s); out.push(file+"  ("+n+")");
}
patch("packages/db/src/schema/index.ts", [
  ["  queryPort: integer('query_port'),", "  queryPort: integer('query_port'),\n  rconPort: integer('rcon_port'),"],
  ["  activityScore: real('activity_score').default(0),", "  activityScore: real('activity_score').default(0),\n  playersSuspect: boolean('players_suspect').default(false),"],
]);
patch("src/lib/rcon-compat.ts", [
  ["  const port = Number(row.port ?? 0);", "  const port = Number(row.rconPort ?? row.port ?? 0);"],
]);
const DELIVERY = `import { eq } from "drizzle-orm";
import { db } from "../../packages/db/src/client";
import { payments, paymentItems, servers, shopProducts } from "../../packages/db/src/schema";
import { withRcon } from "./rcon";
import { resolveRconPassword } from "./rcon-compat";
import { applyPremiumFromPayment } from "./premium";
import { isRconTemplateSafe } from "./shop";
export async function grantPro(paymentId: string): Promise<void> {
  await applyPremiumFromPayment(paymentId);
}
export async function deliverPayment(paymentId: string, attempt: number): Promise<void> {
  const [pay] = await db.select().from(payments).where(eq(payments.id, paymentId)).limit(1);
  if (!pay || pay.status !== "paid") return;
  if (!pay.serverId) { await applyPremiumFromPayment(paymentId); return; }
  const [srv] = await db.select().from(servers).where(eq(servers.id, pay.serverId)).limit(1);
  if (!srv) throw new Error("server_missing");
  const password = resolveRconPassword(srv.rconPassword);
  if (!password) throw new Error("rcon_not_configured");
  const items = await db
    .select({ i: paymentItems, p: shopProducts })
    .from(paymentItems)
    .leftJoin(shopProducts, eq(paymentItems.productId, shopProducts.id))
    .where(eq(paymentItems.paymentId, paymentId));
  const steamId = String(pay.userId ?? "").replace("steam:", "");
  const port = Number(srv.rconPort ?? srv.port);
  await withRcon(srv.address, port, password, async (c) => {
    for (const { i, p } of items) {
      if (i.deliveredAt) continue;
      const tpl = String(p?.rconCommand ?? "");
      if (!tpl) {
        await db.update(paymentItems)
          .set({ deliveredAt: new Date(), deliveryAttempts: attempt, deliveryError: "manual_delivery_required" })
          .where(eq(paymentItems.id, i.id));
        continue;
      }
      const cmd = tpl
        .replace(/\\{steamId\\}/g, steamId)
        .replace(/\\{userId\\}/g, String(pay.userId ?? ""))
        .replace(/\\{quantity\\}/g, String(i.quantity ?? 1))
        .replace(/\\{qty\\}/g, String(i.quantity ?? 1))
        .replace(/\\{productId\\}/g, String(i.productId ?? ""))
        .replace(/\\{orderId\\}/g, String(paymentId));
      if (!isRconTemplateSafe(cmd)) throw new Error("unsafe_rcon_command");
      await c.command(cmd);
      await db.update(paymentItems)
        .set({ deliveredAt: new Date(), deliveryAttempts: attempt, deliveryError: null })
        .where(eq(paymentItems.id, i.id));
    }
  });
  await db.update(payments).set({ status: "fulfilled", fulfilledAt: new Date() }).where(eq(payments.id, paymentId));
}
`;
bk("src/lib/delivery.ts"); wr("src/lib/delivery.ts", DELIVERY);
out.push("src/lib/delivery.ts rewritten: shop_products join, rcon_port, token substitution, allowlist");
const PRODUCTS = `import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { and, eq, inArray } from "drizzle-orm";
import { getSessionUser } from "@/lib/auth/session";
import { isOwnerOfServer } from "@/lib/claims";
import { resolveAdmin } from "@/lib/admin";
import { isRconTemplateSafe } from "@/lib/shop";
import { rateLimit, sha256 } from "@/lib/security/rate-limit";
import { db } from "../../../../../packages/db/src/client";
import { shopProducts, serverClaims } from "../../../../../packages/db/src/schema";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const Create = z.object({
  serverId: z.uuid(),
  name: z.string().trim().min(1).max(100),
  description: z.string().trim().max(500).optional(),
  priceRub: z.number().int().min(100).max(100000000),
  category: z.string().trim().max(32).optional(),
  rconCommand: z.string().trim().max(500).optional(),
  stock: z.number().int().min(0).max(100000).optional(),
  maxPerUser: z.number().int().min(1).max(1000).optional(),
});
const Delete = z.object({ productId: z.uuid() });
export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  if (await resolveAdmin(user)) {
    return NextResponse.json({ products: await db.select().from(shopProducts) });
  }
  const claims = await db.select({ serverId: serverClaims.serverId }).from(serverClaims)
    .where(and(eq(serverClaims.userId, user.id), eq(serverClaims.status, "verified")));
  const ids = claims.map((c) => c.serverId);
  if (ids.length === 0) return NextResponse.json({ products: [] });
  const rows = await db.select().from(shopProducts).where(inArray(shopProducts.serverId, ids));
  return NextResponse.json({ products: rows });
}
export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  if (!(await rateLimit("shop:products:" + sha256(user.id + ":" + ip), 30, 3600000))) {
    return NextResponse.json({ error: "RATE_LIMITED" }, { status: 429 });
  }
  const b = Create.safeParse(await req.json().catch(() => null));
  if (!b.success) return NextResponse.json({ error: "INVALID", issues: b.error.issues }, { status: 400 });
  if (!isRconTemplateSafe(b.data.rconCommand)) {
    return NextResponse.json({ error: "UNSAFE_RCON_TEMPLATE" }, { status: 400 });
  }
  if (!(await resolveAdmin(user)) && !(await isOwnerOfServer(user.id, b.data.serverId))) {
    return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });
  }
  const [row] = await db.insert(shopProducts).values({
    serverId: b.data.serverId,
    name: b.data.name,
    description: b.data.description ?? null,
    category: b.data.category ?? "other",
    priceCredits: 0,
    priceRub: b.data.priceRub,
    rconCommand: b.data.rconCommand ?? null,
    stock: b.data.stock ?? null,
    maxPerUser: b.data.maxPerUser ?? null,
    isActive: true,
  }).returning();
  return NextResponse.json({ ok: true, product: row });
}
export async function DELETE(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  const b = Delete.safeParse(await req.json().catch(() => null));
  if (!b.success) return NextResponse.json({ error: "INVALID" }, { status: 400 });
  const [p] = await db.select().from(shopProducts).where(eq(shopProducts.id, b.data.productId)).limit(1);
  if (!p) return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });
  if (!(await resolveAdmin(user)) && !(await isOwnerOfServer(user.id, p.serverId))) {
    return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });
  }
  await db.update(shopProducts).set({ isActive: false }).where(eq(shopProducts.id, b.data.productId));
  return NextResponse.json({ ok: true });
}
`;
bk("app/api/v1.1/shop/products/route.ts"); wr("app/api/v1.1/shop/products/route.ts", PRODUCTS);
out.push("shop/products: canonical shop_products, priceRub kopecks, owner-scoped GET");
const CHECKOUT = `import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { and, eq, inArray } from "drizzle-orm";
import { getSessionUser } from "@/lib/auth/session";
import { rateLimit, sha256 } from "@/lib/security/rate-limit";
import { getProvider } from "@/lib/payments";
import { db } from "../../../../../packages/db/src/client";
import { shopProducts, servers } from "../../../../../packages/db/src/schema";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const Body = z.object({
  serverId: z.uuid(),
  items: z.array(z.object({ productId: z.uuid(), quantity: z.number().int().min(1).max(99) })).min(1).max(20),
});
export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  if (!(await rateLimit("checkout:" + sha256(user.id + ":" + ip), 20, 60000))) {
    return NextResponse.json({ error: "RATE_LIMITED" }, { status: 429 });
  }
  const body = Body.safeParse(await req.json().catch(() => null));
  if (!body.success) return NextResponse.json({ error: "INVALID" }, { status: 400 });
  const { serverId, items } = body.data;
  const [srv] = await db.select({ id: servers.id }).from(servers).where(eq(servers.id, serverId)).limit(1);
  if (!srv) return NextResponse.json({ error: "SERVER_NOT_FOUND" }, { status: 404 });
  const ids = items.map((i) => i.productId);
  const rows = await db.select().from(shopProducts)
    .where(and(inArray(shopProducts.id, ids), eq(shopProducts.serverId, serverId), eq(shopProducts.isActive, true)));
  const byId = new Map(rows.map((r) => [r.id, r]));
  const cart = [];
  for (const i of items) {
    const p = byId.get(i.productId);
    if (!p) return NextResponse.json({ error: "PRODUCT_NOT_FOUND", productId: i.productId }, { status: 404 });
    const price = Number(p.priceRub ?? 0);
    if (price <= 0) return NextResponse.json({ error: "PRODUCT_NOT_FIAT", productId: i.productId }, { status: 400 });
    if (p.stock !== null && Number(p.stock) < i.quantity) {
      return NextResponse.json({ error: "OUT_OF_STOCK", productId: i.productId }, { status: 409 });
    }
    cart.push({ productId: p.id, quantity: i.quantity, price, name: p.name });
  }
  const site = process.env.NEXT_PUBLIC_SITE_URL ?? new URL(req.url).origin;
  const result = await getProvider().createPayment({
    serverId,
    userId: user.id,
    items: cart,
    returnUrl: site + "/dashboard/billing?paid=1",
    failUrl: site + "/servers/" + serverId + "/shop?paid=0",
  });
  return NextResponse.json(result);
}
`;
bk("app/api/v1.1/shop/checkout/route.ts"); wr("app/api/v1.1/shop/checkout/route.ts", CHECKOUT);
out.push("shop/checkout: buyer-facing, shop_products, priceRub, stock guard");
const FIATBTN = `"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, ShoppingBag } from "lucide-react";
type Props = { serverId: string; productId: string; label: string };
export default function FiatBuyButton({ serverId, productId, label }: Props) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  async function buy() {
    if (busy) return;
    setBusy(true);
    setErr(null);
    try {
      const res = await fetch("/api/v1.1/shop/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ serverId, items: [{ productId, quantity: 1 }] }),
      });
      if (res.status === 401) {
        router.push("/login?next=/servers/" + serverId + "/shop");
        return;
      }
      const data = (await res.json().catch(() => ({}))) as { paymentUrl?: string; error?: string };
      if (data.paymentUrl) {
        window.location.href = data.paymentUrl;
        return;
      }
      setErr(data.error ?? "CHECKOUT_FAILED");
    } catch {
      setErr("NETWORK_ERROR");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="grid gap-1">
      <button
        type="button"
        onClick={() => void buy()}
        disabled={busy}
        className="inline-flex min-h-[40px] items-center justify-center gap-2 rounded-md bg-[#FF6A00] px-4 py-2 text-sm font-bold text-black transition hover:bg-[#FF8A3D] disabled:opacity-50"
      >
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShoppingBag className="h-4 w-4" />}
        {label}
      </button>
      {err && <span className="font-mono text-[10px] font-bold text-[#FF4D4D]">{err}</span>}
    </div>
  );
}
`;
wr("src/components/shop/FiatBuyButton.tsx", FIATBTN);
out.push("created FiatBuyButton: real checkout instead of login link");
patch("app/servers/[id]/shop/page.tsx", [
  ['import { ArrowLeft, ShoppingCart } from "lucide-react";', 'import { ArrowLeft, ShoppingCart } from "lucide-react";\nimport FiatBuyButton from "@/components/shop/FiatBuyButton";'],
  ['WHERE server_id = ${id} AND is_active = true', 'WHERE server_id = ${id} AND is_active = true AND COALESCE(price_rub, 0) > 0'],
  ["const rub = num(p.price_rub ?? p.price);", "const rub = num(p.price_rub) / 100;"],
], [
  [/<Link\s+href=\{`\/login\?next=\/servers\/\$\{id\}\/shop`\}[\s\S]*?<\/Link>/g, '<FiatBuyButton serverId={id} productId={String(p.id)} label="\u041A\u0443\u043F\u0438\u0442\u044C" />'],
]);
patch("app/dashboard/shop/page.tsx", [
  ["price: number;", "priceRub: number | null;"],
  ["body: JSON.stringify({ serverId: selected, ...form }),", "body: JSON.stringify({ serverId: selected, name: form.name, description: form.description || undefined, priceRub: Math.round(Number(form.price) * 100), category: form.category, rconCommand: form.rconCommand || undefined }),"],
  ["(p.price / 100).toFixed(0)", "(Number(p.priceRub ?? 0) / 100).toFixed(0)"],
]);
patch("app/servers/[id]/credits-shop/page.tsx", [
  ["try { products = await listProducts(id); } catch {}", "try { products = (await listProducts(id)).filter((p) => Number(p.priceCredits) > 0); } catch {}"],
]);
patch("app/api/admin/servers/route.ts", [
  ["  queryPort: z.coerce.number().int().optional(),", "  queryPort: z.coerce.number().int().optional(),\n  rconPort: z.coerce.number().int().min(1).max(65535).nullable().optional(),"],
]);
patch("src/components/admin/ServerFormModal.tsx", [
  ["port: number; maxPlayers: number;", "port: number; rconPort?: number | null; maxPlayers: number;"],
  ['<input type="number" value={form.maxPlayers}', '<input type="number" value={form.rconPort ?? ""} onChange={(e) => setForm({ ...form, rconPort: e.target.value === "" ? null : Number(e.target.value) })} placeholder="RCON port (blank = game port)" className="w-full rounded-md border border-white/10 bg-[#17171A] px-3 py-2.5 text-white outline-none focus:border-[#FF6A00]" />\n<input type="number" value={form.maxPlayers}'],
]);
console.log("\n=== APPLIED ===");
out.forEach(x=>console.log("  OK  "+x));
if(warn.length){ console.log("\n=== WARNINGS ==="); warn.forEach(x=>console.log("  !!  "+x)); }
console.log("");