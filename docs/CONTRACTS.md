# GAMEPORT Contracts (read-only inspection)

Generated: 2026-12-16T20:03:32.759Z

## Summary
- lib modules: 42
- api routes: 58
- routes with rate limit: 20
- routes with zod: 24
- routes with auth guard: 39
- db tables: 30

## src/lib/security/rate-limit.ts (authoritative contract)

```ts
import { createHash } from "node:crypto";
import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";

const hasUpstash = !!(process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN);
const redis = hasUpstash ? Redis.fromEnv() : null;
const limiters = new Map<string, Ratelimit>();
const mem = new Map<string, { count: number; resetAt: number }>();
let warned = false;

export async function rateLimit(key: string, limit: number, windowMs: number): Promise<boolean> {
  if (redis) {
    const ck = limit + ":" + windowMs;
    let rl = limiters.get(ck);
    if (!rl) { rl = new Ratelimit({ redis, limiter: Ratelimit.slidingWindow(limit, Math.ceil(windowMs / 1000) + " s" as `${number} s`), prefix: "gp:rl" }); limiters.set(ck, rl); }
    const { success } = await rl.limit(key);
    return success;
  }
  if (!warned) { console.warn("[rate-limit] Upstash not configured; using in-memory fallback (DB unique indexes remain the real anti-spam guard)"); warned = true; }
  const now = Date.now();
  const b = mem.get(key);
  if (!b || b.resetAt <= now) { mem.set(key, { count: 1, resetAt: now + windowMs }); return true; }
  if (b.count >= limit) return false;
  b.count++;
  return true;
}

export function sha256(text: string): string {
  const salt = process.env.AUTH_SECRET ?? "dev-salt";
  return createHash("sha256").update(salt + ":" + text).digest("hex");
}
```

## DB tables

| Export | Table |
|---|---|
| games | games |
| projects | projects |
| servers | servers |
| serverStatusSnapshots | server_status_snapshots |
| serverVotes | server_votes |
| users | users |
| serverBoosts | server_boosts |
| accounts | accounts |
| sessions | sessions |
| products | products |
| orders | orders |
| wipes | wipes |
| reviews | reviews |
| referrals | referrals |
| giveaways | giveaways |
| giveawayEntries | giveaway_entries |
| promoCodes | promo_codes |
| blogPosts | blog_posts |
| tickets | tickets |
| apiKeys | api_keys |
| auditLogs | audit_logs |
| adminAudit | admin_audit |
| serverModeration | server_moderation |
| localAccounts | local_accounts |
| socialBonusGrants | social_bonus_grants |
| voteHistory | vote_history |
| transactions | transactions |
| shopProducts | shop_products |
| shopOrders | shop_orders |
| subscriptionHistory | subscription_history |

## Route coverage

| Route | Methods | RateLimit | Zod | Auth | RawSQL |
|---|---|---|---|---|---|
| app/api/admin/audit/route.ts | GET | NO | NO | yes | no |
| app/api/admin/export/route.ts | GET | NO | NO | yes | no |
| app/api/admin/notify-test/route.ts | POST | NO | NO | yes | no |
| app/api/admin/servers/route.ts | GET,POST,PUT,DELETE | NO | yes | NO | no |
| app/api/admin/settings/route.ts | GET | NO | NO | yes | no |
| app/api/admin/subscriptions/route.ts | POST,GET | yes | yes | yes | no |
| app/api/admin/upload/route.ts | POST | NO | NO | NO | no |
| app/api/admin/[resource]/route.ts | GET,POST,PATCH,DELETE | NO | NO | yes | no |
| app/api/auth/discord/callback/route.ts | GET,POST | NO | NO | NO | no |
| app/api/auth/logout/route.ts | GET,POST | NO | NO | NO | no |
| app/api/auth/steam/callback/route.ts | GET | NO | NO | yes | no |
| app/api/auth/steam/login/route.ts | GET | NO | NO | NO | no |
| app/api/auth/telegram/callback/route.ts | GET | NO | NO | yes | no |
| app/api/cron/daily-refresh/route.ts | GET,POST | NO | NO | NO | no |
| app/api/diag/session/route.ts | GET | NO | NO | yes | no |
| app/api/health/route.ts | GET | NO | NO | NO | no |
| app/api/v1/giveaways/[id]/enter/route.ts | POST | NO | NO | yes | no |
| app/api/v1/me/role/route.ts | GET | NO | NO | yes | no |
| app/api/v1/premium/autovote/route.ts | PATCH | NO | yes | yes | no |
| app/api/v1/premium/autovote/run/route.ts | POST | yes | NO | yes | no |
| app/api/v1/premium/me/route.ts | GET | NO | NO | yes | no |
| app/api/v1/server/vote/route.ts | POST | yes | yes | yes | no |
| app/api/v1/server/[id]/reviews/route.ts | POST | NO | yes | yes | no |
| app/api/v1/tickets/route.ts | POST,GET | yes | yes | yes | no |
| app/api/v1.1/auth/login/route.ts | POST | yes | yes | NO | no |
| app/api/v1.1/auth/register/route.ts | POST | yes | yes | NO | no |
| app/api/v1.1/deploy/route.ts | GET | NO | NO | NO | no |
| app/api/v1.1/games/route.ts | GET | NO | NO | NO | no |
| app/api/v1.1/health/route.ts | GET | NO | NO | NO | no |
| app/api/v1.1/me/avatar/route.ts | GET,POST,PUT,PATCH,DELETE | NO | NO | NO | no |
| app/api/v1.1/me/email/route.ts | POST | yes | yes | yes | no |
| app/api/v1.1/me/password/route.ts | POST | yes | yes | yes | no |
| app/api/v1.1/me/route.ts | GET,PATCH | yes | yes | yes | no |
| app/api/v1.1/me/social/bonus/check/route.ts | POST | yes | yes | yes | no |
| app/api/v1.1/me/social/bonus/status/route.ts | GET | yes | NO | yes | no |
| app/api/v1.1/me/social/discord/start/route.ts | GET | NO | NO | yes | no |
| app/api/v1.1/promo/apply/route.ts | POST | NO | NO | NO | no |
| app/api/v1.1/referrals/me/route.ts | GET | NO | NO | yes | no |
| app/api/v1.1/server/add/route.ts | POST | yes | yes | yes | no |
| app/api/v1.1/server/apikeys/route.ts | GET,POST,DELETE | NO | yes | yes | no |
| app/api/v1.1/server/badge/route.ts | GET | yes | yes | NO | no |
| app/api/v1.1/server/boost/route.ts | POST | yes | yes | yes | no |
| app/api/v1.1/server/boosts/route.ts | GET | NO | NO | yes | no |
| app/api/v1.1/server/catalog/route.ts | GET | NO | NO | NO | no |
| app/api/v1.1/server/claim/check/route.ts | POST | NO | yes | yes | no |
| app/api/v1.1/server/claim/start/route.ts | POST | yes | yes | yes | no |
| app/api/v1.1/server/claims/route.ts | GET | NO | NO | yes | no |
| app/api/v1.1/server/media/route.ts | POST | yes | yes | yes | no |
| app/api/v1.1/server/mine/route.ts | GET | NO | NO | yes | no |
| app/api/v1.1/server/status/route.ts | GET | yes | yes | NO | no |
| app/api/v1.1/shop/checkout/route.ts | POST | yes | yes | yes | no |
| app/api/v1.1/shop/credits/checkout/route.ts | POST | yes | yes | yes | no |
| app/api/v1.1/shop/credits/products/route.ts | GET,POST | yes | yes | yes | no |
| app/api/v1.1/shop/payments/route.ts | GET | NO | NO | yes | no |
| app/api/v1.1/shop/products/route.ts | GET,POST,DELETE | NO | yes | yes | no |
| app/api/v1.1/shop/[serverId]/products/route.ts | GET | NO | NO | NO | YES |
| app/api/v1.1/wallet/route.ts | GET | NO | NO | yes | no |
| app/api/v1.1/webhooks/robokassa/route.ts | POST | NO | NO | NO | no |

## Lib export signatures

### src/lib/admin-auth.ts

```ts
export async function requireAdmin() {
```

### src/lib/admin.ts

```ts
export async function resolveAdmin(user: { id: string; steamId?: string | null }): Promise<boolean> {
```

### src/lib/apikeys.ts

```ts
export function generateApiKey(): { plaintext: string; hash: string; prefix: string } {
export function hashApiKey(plaintext: string): string {
export async function createKey(serverId: string, userId: string, label = "default") {
export async function verifyKey(header: string | null): Promise<{ serverId: string; userId: string } | null> {
export async function listKeys(userId: string, serverId?: string) {
export async function revokeKey(id: string, userId: string) {
```

### src/lib/auth/guard.ts

```ts
export type GuardResult =
export function isRealSteamId(steamId?: string | null): boolean {
export async function requireRealSteam(): Promise<GuardResult> {
```

### src/lib/auth/password.ts

```ts
export function hashPassword(password: string): string {
export function verifyPassword(password: string, stored: string): boolean {
```

### src/lib/auth/session-server.ts

```ts
export {
export type { SessionUser } from "./session";
export async function getCheckedSessionUser(): Promise<SessionUser | null> {
```

### src/lib/auth/session.ts

```ts
export const SESSION_COOKIE = "gp_session";
export type SessionUser = {
export async function createSessionToken(user: SessionUser): Promise<string> {
export async function verifySessionToken(token: string): Promise<SessionUser | null> {
export async function setSessionCookie(user: SessionUser) {
export async function clearSessionCookie() {
export async function getSessionUser(): Promise<SessionUser | null> {
```

### src/lib/auth/steam.ts

```ts
export const STEAM_STATE_COOKIE = "gp_steam_state";
export function getSteamIdFromClaimedId(claimedId: string | null): string | null {
export function createSteamState(): string { return randomBytes(24).toString("hex"); }
export function signSteamState(state: string): string { return state + "." + stateSignature(state); }
export function verifySteamState(signed: string | undefined): string | null {
export function buildSteamLoginUrl(returnTo: string, realm: string): string {
export async function validateSteamAssertion(query: URLSearchParams, expectedOrigin: string): Promise<{ steamId: string } | { error: string }> {
export type SteamProfile = { steamId: string; name: string; avatar: string | null };
export async function fetchSteamProfile(steamId: string): Promise<SteamProfile> {
export function stateCookieOptions() {
```

### src/lib/auth.ts

```ts
export const authOptions: NextAuthOptions = {
```

### src/lib/autovote.ts

```ts
export async function runAutoVoteForUser(userId: string): Promise<{ voted: number; skipped: number; slots: number; tier: TierId }> {
export async function runAutoVoteForAll(maxUsers = 100): Promise<{ users: number; voted: number; skipped: number }> {
```

### src/lib/boosts.ts

```ts
export const BOOST_HOURS = 24;
export async function activateBooster(userId: string, serverId: string): Promise<{ ok: boolean; error?: string; endsAt?: string }> {
export async function getActiveBoostsForUser(userId: string, limit: number) {
export async function expireOldBoosts(): Promise<number> {
```

### src/lib/catalog-sanitize.ts

```ts
export function sanitizeCatalogRow<T extends Record<string, unknown>>(row: T): T {
export function sanitizeCatalogResponseRows(rows: unknown): unknown[] {
```

### src/lib/catalog.ts

```ts
export type CatalogRow = {
export async function loadCatalog(limit = 200): Promise<{ rows: CatalogRow[]; tier: number; error: string | null }> {
export type SafeServer = {
export async function loadServerSafe(id: string): Promise<{ server: SafeServer | null; tier: number; error: string | null }> {
```

### src/lib/claims.ts

```ts
export async function createClaim(serverId: string, userId: string): Promise<{ challenge: string; claimId: string }> {
export async function getPendingClaim(serverId: string, userId: string) {
export async function isOwnerOfServer(userId: string, serverId: string): Promise<boolean> {
export async function verifyChallenge(serverId: string, userId: string): Promise<boolean> {
export async function listClaimsByUser(userId: string) {
```

### src/lib/dashboard/data.ts

```ts
export type ProfileData = { balance: number; isPro: boolean; proExpiresAt: Date | null; createdAt: Date | null };
export async function getProfile(userId: string): Promise<ProfileData | null> {
export type ProjectRow = { id: string; name: string; verified: boolean; servers: number; votes: number };
export async function getProjects(userId: string): Promise<ProjectRow[] | null> {
export type ProductRow = { id: string; name: string; price: number; category: string | null; available: boolean; server: string | null };
export async function getMyProducts(userId: string): Promise<ProductRow[] | null> {
export type OrderRow = { id: string; product: string; amount: number; status: string; date: Date };
export async function getOrders(userId: string): Promise<OrderRow[] | null> {
export type TicketRow = { id: string; subject: string; status: string; priority: string; date: Date };
export async function getTickets(userId: string): Promise<TicketRow[] | null> {
export type GameRow = { id: string; slug: string; name: string };
export async function getGamesList(): Promise<GameRow[] | null> {
```

### src/lib/data/server-quality.ts

```ts
export function safeMaxPlayers(value: unknown): number {
export function safePlayerCount(players: unknown, maxPlayers: unknown): number {
export function safeNonNegativeInt(value: unknown, fallback = 0): number {
export function safePing(value: unknown): number | null {
export function safeRating(value: unknown): number {
export function deriveOnline(status: unknown, online: unknown): boolean {
```

### src/lib/delivery.ts

```ts
export async function grantPro(paymentId: string): Promise<void> {
export async function deliverPayment(paymentId: string, attempt: number): Promise<void> {
```

### src/lib/email.ts

```ts
export async function sendEmail(to: string, subject: string, html: string): Promise<boolean> {
```

### src/lib/fonts.ts

```ts
export const oswald = Oswald({
export const manrope = Manrope({
export const dmMono = DM_Mono({
```

### src/lib/games-catalog.ts

```ts
export type GameCard = {
export async function loadGamesCatalog(): Promise<{ rows: GameCard[]; tier: number; error: string | null }> {
```

### src/lib/http/origin.ts

```ts
export function getRequestOrigin(req: NextRequest): string {
```

### src/lib/notify.ts

```ts
export async function notify(text: string): Promise<void> {
```

### src/lib/payments/index.ts

```ts
export type { PaymentProvider, CreatePaymentArgs, CreatePaymentResult } from "./types";
export function getProvider(name: string = process.env.PAYMENT_PROVIDER ?? "robokassa"): PaymentProvider {
```

### src/lib/payments/robokassa.ts

```ts
export const robokassa: PaymentProvider = {
```

### src/lib/payments/types.ts

```ts
export type CartItem = { productId: string; quantity: number; price: number; name: string };
export type CreatePaymentArgs = { serverId: string | null; userId: string; items: CartItem[]; returnUrl: string; failUrl: string };
export type CreatePaymentResult = { paymentId: string; externalId: string; paymentUrl: string; amount: number; currency: string };
export type WebhookResult = { ok: boolean; paymentId?: string; error?: string };
export interface PaymentProvider {
```

### src/lib/premium.ts

```ts
export type TierId = "free" | "premium" | "pro" | "max";
export type Period = "month" | "year";
export const TIERS: Record<TierId, {
export function productId(tier: TierId, period: Period): string { return tier + "-" + period; }
export function priceFor(tier: TierId, period: Period): number { return period === "year" ? TIERS[tier].yearly : TIERS[tier].monthly; }
export function parsePlan(plan: string): { tier: TierId; period: Period } | null {
export async function getActivePremium(userId: string) {
export async function applyPremiumFromPayment(paymentId: string): Promise<void> {
```

### src/lib/rcon-compat.ts

```ts
export type RconResult = {
export async function sendRconCommand(
```

### src/lib/rcon.ts

```ts
export class RconClient {
export async function withRcon<T>(host: string, port: number, password: string, fn: (c: RconClient) => Promise<T>): Promise<T> {
```

### src/lib/security/oauth-env.ts

```ts
export function isDiscordConfigured(): boolean {
export function isTelegramConfigured(): boolean {
```

### src/lib/security/rate-limit.ts

```ts
export async function rateLimit(key: string, limit: number, windowMs: number): Promise<boolean> {
export function sha256(text: string): string {
```

### src/lib/shop-engine.ts

```ts
export type ProductRow = {
export type OrderResult = {
export async function listProducts(serverId: string, category?: string): Promise<ProductRow[]> {
export async function getProduct(productId: string): Promise<ProductRow | null> {
export async function placeOrder(
export async function getUserOrders(userId: string, limit = 30): Promise<any[]> {
```

### src/lib/shop.ts

```ts
export const deliveryTypeEnum = z.enum(["rcon","manual","none"]);
export const categoryEnum = z.enum(["vip","resource","kit","unban","slot","other"]);
export const orderStatusEnum = z.enum(["pending","paid","delivered","failed","refunded"]);
export const promoKindEnum = z.enum(["percent","fixed","free_item"]);
export const steamIdSchema = z.string().regex(/^7\d{16}$/, "invalid steamid");
export const rubSchema = z.number().min(1).max(1_000_000);
export const fiProductInputSchema = z.object({
export const orderCreateSchema = z.object({
export const promoInputSchema = z.object({
export type FiProductInput = z.infer<typeof fiProductInputSchema>;
export type OrderCreateInput = z.infer<typeof orderCreateSchema>;
export type PromoInput = z.infer<typeof promoInputSchema>;
export const DANGEROUS_RCON = /\b(stop|shutdown|restart|quit|exit|reload|changelevel|sv_cheats|rcon\b)/i;
export function isRconTemplateSafe(tpl?: string | null): boolean {
export function resolveTotal(unitPriceRub: number, qty: number, promo?: { kind: "percent"|"fixed"|"free_item"; value: number } | null): number {
```

### src/lib/social-bonus.ts

```ts
export type SocialStatus = {
export function socialBonusCap(): number {
export async function getSocialBonusVotes(userId: string): Promise<number> {
export async function getSocialStatus(userId: string): Promise<SocialStatus> {
export async function linkDiscord(userId: string, discordId: string): Promise<void> {
export async function linkTelegram(userId: string, telegramId: string): Promise<void> {
export async function unlinkSocial(userId: string, provider: "discord" | "telegram"): Promise<void> {
```

### src/lib/steam/cdn.ts

```ts
export function steamCover(appId: number | null | undefined): string | null {
```

### src/lib/steam-refresh.ts

```ts
export async function refreshFromSteam(limitPerGame = 20): Promise<{ games: number; servers: number }> {
```

### src/lib/text/catalog-normalize.ts

```ts
export function normalizeServerRow<T>(row: T): T {
export function normalizeCatalogRows<T>(rows: T): T {
```

### src/lib/text/encoding.ts

```ts
export function repairMojibake(input: string): string {
export function decodeBufferPossibleEncodings(buf: Buffer): string {
export function decodeBufferPossibleCp1251(buf: Buffer): string {
export function hasCyrillic(value: string): boolean {
export function hasMojibakeSigns(value: string): boolean {
export function hasReplacementChar(value: string): boolean {
export function sanitizeText(value: string, maxLength = 160): string {
export function normalizeText(input: unknown, maxLength = 160): string {
export function normalizeNullable(input: unknown, maxLength = 160): string | null {
export function normalizeTags(value: unknown, max = 8): string[] {
```

### src/lib/text/normalize.ts

```ts
export {
```

### src/lib/utils.ts

```ts
export function cn(...inputs: ClassValue[]) {
```

### src/lib/vote-budget.ts

```ts
export function socialCap(): number {
export function globalCap(): number {
export async function getEffectiveBonusVotes(userId: string): Promise<number> {
```

### src/lib/vote-engine.ts

```ts
export type VoteResult = {
export async function getUserMultiplier(userId: string): Promise<number> {
export async function canVote(userId: string, serverId: string): Promise<{ allowed: boolean; reason?: string; cooldownMs?: number }> {
export async function executeVote(
export async function resetDailyVotes(): Promise<number> {
```

### src/lib/wallet.ts

```ts
export type WalletSummary = {
export type TransactionRow = {
export async function getWalletSummary(userId: string): Promise<WalletSummary> {
export async function getTransactions(userId: string, limit = 50, offset = 0): Promise<TransactionRow[]> {
export async function deductCredits(userId: string, amount: number, reason: string, referenceId?: string, serverId?: string): Promise<boolean> {
export async function refundCredits(userId: string, amount: number, reason: string, referenceId?: string): Promise<void> {
```

## Strict-TS violations (any)

- app/admin/servers/page.tsx:19
- app/api/admin/[resource]/route.ts:29
- app/api/admin/[resource]/route.ts:175
- app/api/admin/[resource]/route.ts:260
- app/api/admin/[resource]/route.ts:277
- app/api/admin/[resource]/route.ts:306
- app/api/admin/[resource]/route.ts:350
- app/api/admin/[resource]/route.ts:382
- app/api/v1.1/auth/register/route.ts:77
- app/api/v1.1/server/add/route.ts:32
- app/api/v1.1/shop/[serverId]/products/route.ts:6
- app/api/v1.1/shop/[serverId]/products/route.ts:8
- app/api/v1.1/shop/[serverId]/products/route.ts:11
- app/api/v1.1/shop/[serverId]/products/route.ts:24
- app/api/v1.1/shop/[serverId]/products/route.ts:31
- app/api/v1.1/shop/[serverId]/products/route.ts:55
- app/api/v1.1/shop/[serverId]/products/route.ts:77
- app/api/v1.1/shop/[serverId]/products/route.ts:95
- app/api/v1.1/shop/[serverId]/products/route.ts:105
- app/dashboard/layout.tsx:50
- app/dashboard/page.tsx:20
- app/dashboard/profile/page.tsx:37
- app/dashboard/profile/page.tsx:38
- app/servers/page.tsx:16
- lib/security/sanitize.ts:20
- packages/db/src/client.ts:25
- scripts/diag-covers.ts:7
- scripts/diag-covers.ts:8
- scripts/diag-covers.ts:11
- scripts/diag-covers.ts:12
- scripts/fill-covers.ts:7
- scripts/fill-covers.ts:9
- scripts/fill-covers.ts:14
- scripts/mass-max.ts:66
- scripts/mass-max.ts:68
- scripts/mass-max.ts:109
- scripts/mass-max.ts:128
- scripts/mass-max.ts:137
- scripts/mass-max.ts:142
- scripts/mass-max.ts:193
- scripts/mass-max.ts:203
- scripts/recompute-ratings.ts:49
- scripts/recompute-ratings.ts:50
- scripts/recompute-ratings.ts:52
- scripts/test-steam-api.ts:31
- src/components/admin/AdminServersClient.tsx:30
- src/components/dashboard/Card.tsx:19
- src/lib/auth.ts:20
- src/lib/catalog.ts:16
- src/lib/catalog.ts:35
- src/lib/catalog.ts:40
- src/lib/catalog.ts:41
- src/lib/catalog.ts:69
- src/lib/catalog.ts:70
- src/lib/catalog.ts:83
- src/lib/games-catalog.ts:29
- src/lib/games-catalog.ts:30
- src/lib/games-catalog.ts:41
- src/lib/rcon-compat.ts:48
- src/lib/rcon-compat.ts:49
- src/lib/rcon-compat.ts:134
- src/lib/shop-engine.ts:115
- src/lib/shop-engine.ts:144
- src/lib/shop-engine.ts:153
- src/lib/shop-engine.ts:172
- src/lib/shop-engine.ts:189

## Raw SQL

- scripts/fill-covers.ts:11

## HTML sinks / native dialogs

- components/gameport/SanitizedHtml.tsx:10
- src/components/admin/AdminClient.tsx:43 [native-dialog]
- src/components/admin/AdminClient.tsx:45 [native-dialog]
- src/components/admin/AdminClient.tsx:46 [native-dialog]
- src/components/admin/AdminClient.tsx:47 [native-dialog]
- src/components/admin/AdminClient.tsx:51 [native-dialog]
- src/components/admin/AdminClient.tsx:163 [native-dialog]
- src/components/admin/AdminClient.tsx:168 [native-dialog]
- src/components/admin/AdminServersClient.tsx:36 [native-dialog]
- src/components/PwaInstallPrompt.tsx:23 [native-dialog]

