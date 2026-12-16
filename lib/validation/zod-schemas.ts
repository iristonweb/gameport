import { z } from 'zod';
const booleanString = z.enum(['true', 'false']).transform((value) => value === 'true');
export const paginationSchema = z.object({
  cursor: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});
export const catalogQuerySchema = paginationSchema.extend({
  game: z.string().optional(),
  q: z.string().max(120).optional(),
  status: z.enum(['online', 'offline', 'unknown']).optional(),
  region: z.string().max(64).optional(),
  vip: booleanString.optional(),
});
export const voteSchema = z.object({
  serverId: z.string().min(1),
  fingerprint: z.string().min(8).max(128),
  timestamp: z.number().int(),
  signature: z.string().min(32).optional(),
  reason: z.string().max(280).optional(),
});
export const reportSchema = z.object({
  serverId: z.string().min(1),
  category: z.enum(['fake_online', 'abuse', 'spam', 'other']),
  comment: z.string().max(1000).optional(),
});
export const orderSchema = z.object({
  packageId: z.string().min(1),
  serverId: z.string().optional(),
  quantity: z.coerce.number().int().min(1).max(10).default(1),
  promoCode: z.string().max(64).optional(),
});
export const promoRedeemSchema = z.object({
  code: z
    .string()
    .min(3)
    .max(64)
    .transform((value) => value.trim().toUpperCase()),
  context: z
    .object({
      serverId: z.string().optional(),
      gameId: z.string().optional(),
    })
    .optional(),
});