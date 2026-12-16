// GAMEPORT I10 - модель fiat-магазина + zod-схемы для API S2.
import { z } from "zod";

export const deliveryTypeEnum = z.enum(["rcon","manual","none"]);
export const categoryEnum = z.enum(["vip","resource","kit","unban","slot","other"]);
export const orderStatusEnum = z.enum(["pending","paid","delivered","failed","refunded"]);
export const promoKindEnum = z.enum(["percent","fixed","free_item"]);

export const steamIdSchema = z.string().regex(/^7\d{16}$/, "invalid steamid");
export const rubSchema = z.number().min(1).max(1_000_000);

export const fiProductInputSchema = z.object({
  serverId: z.string().uuid(),
  name: z.string().min(1).max(120),
  description: z.string().max(2000).optional(),
  priceRub: rubSchema,
  category: categoryEnum.default("other"),
  deliveryType: deliveryTypeEnum.default("none"),
  rconCommand: z.string().max(500).optional(),
  stock: z.number().int().min(0).nullable().optional(),
  maxPerUserPerDay: z.number().int().min(0).nullable().optional(),
  isActive: z.boolean().default(true),
});

export const orderCreateSchema = z.object({
  serverId: z.string().uuid(),
  productId: z.string().uuid(),
  qty: z.number().int().min(1).max(20),
  steamId: steamIdSchema,
  promoCode: z.string().max(64).optional(),
});

export const promoInputSchema = z.object({
  serverId: z.string().uuid(),
  code: z.string().min(3).max(64).regex(/^[A-Z0-9_-]+$/i),
  kind: promoKindEnum,
  value: z.number().min(0),
  maxUses: z.number().int().min(1).nullable().optional(),
  validUntil: z.string().datetime().nullable().optional(),
  isActive: z.boolean().default(true),
});

export type FiProductInput = z.infer<typeof fiProductInputSchema>;
export type OrderCreateInput = z.infer<typeof orderCreateSchema>;
export type PromoInput = z.infer<typeof promoInputSchema>;

export const DANGEROUS_RCON = /\b(stop|shutdown|restart|quit|exit|reload|changelevel|sv_cheats|rcon\b)/i;
export function isRconTemplateSafe(tpl?: string | null): boolean {
  if (!tpl) return true;
  if (DANGEROUS_RCON.test(tpl)) return false;
  const tokens = tpl.match(/\{[^}]+\}/g) ?? [];
  return tokens.every((t) => t === "{steamId}" || t === "{qty}" || t === "{productId}");
}
export function resolveTotal(unitPriceRub: number, qty: number, promo?: { kind: "percent"|"fixed"|"free_item"; value: number } | null): number {
  const base = Math.round(unitPriceRub * qty * 100) / 100;
  if (!promo) return base;
  if (promo.kind === "percent") return Math.round(base * (1 - Math.min(100, Math.max(0, promo.value)) / 100) * 100) / 100;
  if (promo.kind === "fixed") return Math.max(0, Math.round((base - promo.value) * 100) / 100);
  return base;
}