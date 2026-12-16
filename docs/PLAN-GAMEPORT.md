# GAMEPORT - Premium Portal Plan v1.1
> Source of truth for all iterations.
> Do not start premium UI polish before P0 data/security hotfixes are closed.
Repository: github.com/iristonweb/gameport.git
Deploy target: Vercel
Database: PostgreSQL / Neon
ORM: Drizzle
Date: 2026-12-16
---
## 0. Current snapshot
GAMEPORT already has a working skeleton, but it is not yet premium-grade.
Known state:
- `/api/v1.1/games` returns approximately 55 games.
- `/api/v1.1/server/catalog` returns approximately 500 servers.
- `/rating` page exists and describes a rating formula.
- Drizzle ORM + Neon PostgreSQL are used.
- There is a script `scripts/mass-max.ts`.
- Current import/upsert flow can fail with:
  `ON CONFLICT DO UPDATE command cannot affect row a second time`.
- Server names/maps/tags can contain mojibake, for example:
  `╨в╨╡╨▒╨╡ ╨║ ╨╜╨░╨╝ ╨б╤Г╤З╨║╨░`.
- Blog page may use `dangerouslySetInnerHTML` without proven sanitization.
- Local Node version may be newer than Vercel-supported LTS runtime.
- Steam WebAPI can return Forbidden if key is missing, invalid, or overused.
- Vercel is not suitable as the primary long-running A2S poller.
Conclusion:
GAMEPORT has a base, but currently carries critical technical debt, data-quality issues, and security risks.
---
## 1. Target state
GAMEPORT must become a premium gaming server portal comparable to WARGM.RU, but better in:
- speed;
- visual identity;
- monitoring transparency;
- API quality;
- trust in online statistics;
- anti-fraud voting;
- server owner experience;
- monetization through PRO, donations, giveaways, and promo codes.
Product modules:
1. Home page.
2. Games catalog.
3. Server monitoring.
4. Server detail page.
5. Projects / clans / communities.
6. Steam-like showcase widgets.
7. Auto-donation.
8. REST API v1.1.
9. PRO subscriptions.
10. Billing.
11. Giveaways.
12. Promo codes.
13. Blog.
14. Utilities.
15. Documentation.
16. Tickets / support.
17. Server owner dashboard.
18. Admin panel.
---
## 2. Architecture
### Frontend
- Next.js App Router.
- TypeScript strict.
- Tailwind CSS.
- shadcn/ui only as primitives, not as a ready-made template.
- Framer Motion for meaningful animations.
- TanStack Query for client data.
- TanStack Table for server catalog.
- Recharts for online / ping / uptime graphs.
- cmdk for global search and command palette.
- Zod for forms and API validation.
### Backend
- Next.js Route Handlers.
- Server Actions where appropriate.
- Drizzle ORM.
- PostgreSQL / Neon.
- Redis / Upstash for rate limiting and cache.
- Auth.js with Steam OpenID.
- HMAC signatures for webhooks and trusted internal events.
- OpenAPI for REST API v1.1.
### Monitoring / A2S
Important architectural rule:
Vercel must not be the primary A2S poller.
Required topology:
```text
Vercel Next.js UI/API
        |
        v
Neon PostgreSQL
        ^
        |
Separate Poller Service
Fly.io / Railway / VPS / Docker
        |
        v
gamedig A2S
RCON optional
Steam connect
```
Poller responsibilities:
- A2S queries;
- ping measurement;
- uptime checks;
- snapshot persistence;
- wipe detection;
- activity score recalculation;
- anti-fake heuristics.
### Payments
Use a provider abstraction:
```ts
interface PaymentProvider {
  createInvoice(): Promise<Invoice>;
  verifyWebhook(): Promise<boolean>;
  refund(): Promise<void>;
}
```
Candidates:
- ЮKassa;
- CloudPayments;
- CryptoBot;
- Stripe where geography allows.
Business logic must not be coupled to a single provider.
---
## 3. Design concept
Style: dark natural survival.
Visual references:
- coniferous slate;
- wet stone;
- emerald signal;
- amber fire;
- fog;
- bark textures;
- topographic lines;
- low gloss;
- high readability.
Palette:
```css
--bg-primary: #0D1110;
--bg-surface: #111615;
--bg-elevated: #161C1A;
--border-subtle: rgba(255,255,255,0.08);
--text-primary: #E8EDEB;
--text-secondary: #9BA7A2;
--emerald: #10B981;
--emerald-soft: #34D399;
--amber: #F59E0B;
--amber-soft: #FBBF24;
--danger: #EF4444;
--info: #38BDF8;
```
Typography:
- Display: Unbounded, Space Grotesk, or Manrope ExtraBold.
- Text: Inter or Geist.
- Mono: JetBrains Mono or IBM Plex Mono.
UI principles:
- No generic admin-template feeling.
- Server rows must read like an instrument panel.
- Online, ping, wipe, rating are visually prioritized.
- Animations only when meaningful.
- Support `prefers-reduced-motion`.
- WCAG AA contrast.
- Mobile-first table degradation.
- Empty, loading, error, offline states are mandatory.
---
## 4. P0 problems to close first
### P0-1. Mojibake in server names
Symptom:
```text
╨в╨╡╨▒╨╡ ╨║ ╨╜╨░╨╝ ╨б╤Г╤З╨║╨░
```
Likely causes:
- game server returns CP1251 / Windows-1251;
- parser decodes as UTF-8;
- double decoding happens somewhere in the pipeline.
Required solution:
- introduce a central normalizer;
- store only normalized UTF-8 in DB;
- keep debug fields such as raw hex or detected encoding;
- sanitize control characters;
- add tests for Russian, Ukrainian, Kazakh, Chinese, emoji names.
Target module:
```text
lib/text/normalize.ts
lib/text/encoding.ts
```
### P0-2. Upsert duplicate conflict
Error:
```text
ON CONFLICT DO UPDATE command cannot affect row a second time
```
Cause:
- batch contains duplicate `(address, port)` rows.
Required solution:
- deduplicate before upsert;
- use small chunks;
- preferably use staging table + single conflict-safe upsert;
- add tests for duplicate addresses/ports.
### P0-3. Blog XSS risk
Current risky pattern:
```tsx
dangerouslySetInnerHTML={{ __html: post.content }}
```
Required solution:
Either:
- migrate blog to Markdown / MDX pipeline;
- or sanitize HTML with a strict allow-list.
Preferred:
```text
Markdown / MDX -> rehype-sanitize -> React
```
Bootstrap implementation:
- central `SanitizedHtml` component;
- `sanitize-html` allow-list;
- codemod for obvious `dangerouslySetInnerHTML` usages in `app/blog`.
### P0-4. Node version mismatch
Local Node may be too new for Vercel.
Required:
- pin Node 20 or 22;
- add `.nvmrc`;
- set `engines.node` in `package.json`;
- configure Vercel Node runtime explicitly.
### P0-5. Steam WebAPI Forbidden
Do not depend on Steam WebAPI for the core catalog.
Use:
- gamedig master server queries;
- own poller;
- PostgreSQL cache;
- optional Steam WebAPI only for enrichment.
### P0-6. Vercel is not a poller
A2S polling requires:
- long-running processes;
- outbound UDP/TCP;
- batch cycles;
- backoff;
- worker isolation.
Therefore poller must be a separate service.
---
## 5. Full iteration plan
### I0 - Audit, baseline, plan preservation
Goal: understand what exists and freeze the baseline.
Deliverables:
```text
docs/PLAN-GAMEPORT.md
docs/AUDIT-BASELINE.md
docs/RISK-REGISTER.md
```
Acceptance criteria:
- [ ] Exact list of pages is known.
- [ ] Exact list of API routes is known.
- [ ] Environment variable names are known, values are not leaked.
- [ ] Typecheck / lint / build status is recorded.
- [ ] Dangerous patterns are recorded in sanitized form.
- [ ] Plan is committed.
---
### I1 - Hotfix: data stability and security
Goal: remove critical bugs that make the portal look raw and unsafe.
Deliverables:
```text
lib/text/encoding.ts
lib/text/normalize.ts
lib/security/sanitize.ts
components/gameport/SanitizedHtml.tsx
lib/api/error-handler.ts
lib/validation/zod-schemas.ts
lib/db/dedupe.ts
lib/security/hmac.ts
lib/security/rate-limit.ts
app/api/health/route.ts
scripts/codemod/fix-blog-xss.mjs
scripts/checks/dedupe.mjs
```
API error format:
```ts
type ApiError = {
  error: {
    code: string;
    message: string;
    requestId: string;
    details?: unknown;
  };
};
```
Acceptance criteria:
- [ ] Russian server names display correctly.
- [ ] Emoji do not break UI.
- [ ] Control characters are removed.
- [ ] Upsert does not fail on duplicates.
- [ ] Blog does not render unsanitized HTML.
- [ ] All API errors use one format.
- [ ] `pnpm build` succeeds or errors are recorded.
- [ ] Basic checks exist for encoding and deduplication.
---
### I2 - Data layer: schema, migrations, data quality
Goal: create a reliable data model for monitoring, rating, users, billing, and API.
Core entities:
```text
User, Account, Session, Role, Permission
Game, Server, ServerOwner, ServerSnapshot, UptimeCheck, PingSample, PlayerSample
Vote, VoteDailyLimit
Project, Showcase, OverlayWidget
Plan, Subscription, Invoice, Payment, Refund
DonationPackage, DonationOrder, DonationFulfillment
PromoCode, PromoRedemption
Giveaway, GiveawayEntry, GiveawayWinner
BlogPost, BlogCategory
Ticket, TicketMessage, TicketAttachment
ApiKey, ApiScope, AuditLog, WebhookEndpoint, WebhookDelivery, RateLimitBucket
```
Key rules:
- `Server` unique by `(address, port)`.
- `ServerSnapshot` stores history separately.
- `Vote` limited to one vote per user per server per day.
- `Payment` idempotent by `provider_payment_id`.
- `PromoCode` supports total, per-user, per-game, per-server limits.
- `ApiKey` has scopes and hashed secret.
- `AuditLog` is mandatory for admin and financial actions.
Important indexes:
```sql
CREATE INDEX servers_game_status_idx ON servers(game_id, status);
CREATE INDEX servers_current_players_idx ON servers(current_players DESC);
CREATE INDEX servers_activity_idx ON servers(activity_score DESC);
CREATE INDEX server_snapshots_server_created_idx ON server_snapshots(server_id, created_at DESC);
CREATE INDEX votes_user_server_day_idx ON votes(user_id, server_id, voted_at DESC);
CREATE INDEX payments_provider_id_idx ON payments(provider_payment_id);
CREATE INDEX api_keys_key_hash_idx ON api_keys(key_hash);
```
Acceptance criteria:
- [ ] Migrations are reproducible.
- [ ] Dev seed script exists.
- [ ] Catalog/search/rating indexes exist.
- [ ] Snapshot history does not duplicate.
- [ ] Votes are protected from repeat abuse.
- [ ] Financial tables have audit fields.
---
### I3 - Monitoring engine: gamedig, uptime, ping, history
Goal: make monitoring honest and resistant to fake online.
Components:
```text
apps/poller/
  src/
    scheduler.ts
    workers/
      a2s-worker.ts
      ping-worker.ts
      wipe-detector.ts
    integrations/
      gamedig.ts
      rcon.ts
      steam.ts
    db/
      snapshots.ts
      uptime.ts
```
Polling frequency:
```text
TOP servers: every 60 seconds
ACTIVE servers: every 2-5 minutes
INACTIVE servers: every 15-30 minutes
OFFLINE retry: exponential backoff
```
Anti-fake rules:
- do not trust a single source;
- compare A2S players with history;
- detect abnormal jumps;
- account for bot count;
- mark server as `suspected_fake_online` when:
  - players jump unnaturally;
  - ping is absent;
  - map never changes;
  - uptime pattern is suspicious.
Acceptance criteria:
- [ ] Poller runs outside Vercel.
- [ ] A2S polling does not block API.
- [ ] Online history is persisted.
- [ ] Uptime is calculated for 7/30 days.
- [ ] Ping is displayed honestly.
- [ ] Fake spikes are marked.
- [ ] Graceful degradation exists for unavailable servers.
---
### I4 - Auth: Steam OpenID, users, roles
Goal: secure login and permission separation.
Roles:
```text
guest
user
server_owner
project_owner
moderator
admin
superadmin
```
Permissions:
```text
server.claim
server.manage
server.rcon
server.vote
server.promote
billing.manage
blog.publish
tickets.answer
admin.access
api.key.manage
```
Acceptance criteria:
- [ ] Steam login works.
- [ ] SteamID is stable.
- [ ] Sessions are httpOnly, secure, sameSite.
- [ ] RBAC is enforced server-side.
- [ ] CSRF protection exists.
- [ ] Audit log records login and privileged actions.
---
### I5 - UI design system: premium shell
Goal: create a visual language that does not look like a template.
Core components:
```text
AppShell
TopBar
SidebarNav
CommandPalette
StatusPulse
ServerRow
ServerCard
PlayerBar
PingGauge
WipeCountdown
RatingBadge
GameLogoTile
LiveCounter
SectionHeader
FadeIn
GlowBorder
TopographicBackground
```
Acceptance criteria:
- [ ] No Bootstrap/admin-template feeling.
- [ ] All states exist: loading, empty, error, offline.
- [ ] Responsive from 360px to 1920px.
- [ ] Dark mode has layered depth.
- [ ] Animations do not harm readability.
- [ ] Contrast meets WCAG AA.
---
### I6 - Home page
Goal: immediately show scale, liveness, and trust.
Blocks:
1. Hero with live counters and search.
2. Popular games.
3. Top servers.
4. Fresh wipes.
5. Active projects.
6. Monitoring summary.
7. PRO benefits.
8. Latest blog posts.
9. Footer with API/docs/status.
Acceptance criteria:
- [ ] Home loads fast.
- [ ] Counters do not flicker chaotically.
- [ ] Top servers use real sorting.
- [ ] Skeleton/loading exists.
- [ ] SEO metadata is complete.
- [ ] Mobile layout does not break tables.
---
### I7 - Games catalog
Goal: present 50+ games as a living ecosystem.
Features:
- game grid;
- search;
- filters by genre, popularity, VIP, auto-donation, region;
- active server counter;
- navigation to game monitoring.
Acceptance criteria:
- [ ] Games are a showcase, not a plain list.
- [ ] Filters work without full reload.
- [ ] URL state is preserved.
- [ ] Empty states are understandable.
---
### I8 - Monitoring and server table
Goal: build the main working tool of the portal.
Features:
- TanStack Table;
- virtualized rows;
- server/game/online/slots/map/mode/ping/wipe/votes/rating/status/actions columns;
- filters and search;
- cursor pagination;
- live status updates.
Acceptance criteria:
- [ ] 500+ rows render without lag.
- [ ] Sorting is server-side or hybrid.
- [ ] Filters are reflected in URL.
- [ ] No mojibake.
- [ ] Connect button is safe and understandable.
---
### I9 - Server detail page
Goal: provide the most complete server card.
Blocks:
- header with connect/copy/discord/website/vote;
- live stats;
- Recharts history;
- info;
- shop/donation;
- votes and anti-fraud;
- reports;
- similar servers;
- Steam showcase preview.
Acceptance criteria:
- [ ] Graphs are honest.
- [ ] History exists, not only current value.
- [ ] Owner can manage server after claim.
- [ ] Votes are limited.
- [ ] Connect works.
- [ ] SEO and OpenGraph exist for sharing.
---
### I10 - Projects and communities
Goal: portal is not only for servers, but also for clans/projects.
Acceptance criteria:
- [ ] Project can combine multiple servers.
- [ ] Owner verification exists.
- [ ] Public project page exists.
- [ ] Project admin area exists.
---
### I11 - Steam-like showcase widgets
Goal: create beautiful Steam-style showcase widgets for websites and portals.
Important:
Real Steam Overlay is only available inside Steam applications via Steamworks.
For web portal, build Steam-like showcase widgets, not a system overlay.
Acceptance criteria:
- [ ] Widget is responsive.
- [ ] Theme selectable: dark/emerald/amber.
- [ ] Safe CORS policy exists.
- [ ] Widget cannot be exploited via XSS through hostname/server name.
- [ ] Connection documentation exists.
---
### I12 - Votes, rating, anti-fraud
Goal: make rating honest.
Current formula from `/rating`:
```text
Online: 45%
Votes: 30%
Uptime: 25%
VIP: +8
Boost: +15
Max bonus: +20
```
Improvements:
- votes counted over 7 days;
- one vote per user per server per day;
- PRO gives bonus votes;
- auto-vote only for verified owners with limits;
- suspicious accounts get reduced weight;
- new accounts have reduced vote weight;
- vote IP fingerprinting without storing unnecessary personal data;
- HMAC for internal vote events.
Acceptance criteria:
- [ ] Votes cannot be inflated by refresh.
- [ ] Rating recalculates predictably.
- [ ] Public formula explanation exists.
- [ ] Admin audit view exists.
- [ ] Bot protection exists.
---
### I13 - PRO subscriptions
Goal: monetization and advantages for players/owners.
Player PRO:
- bonus votes;
- auto-vote;
- extended statistics;
- no ads;
- early giveaway access;
- increased API limits;
- custom profile badge.
Owner PRO:
- rating priority;
- VIP badge;
- extended analytics;
- custom banner;
- API access;
- RCON integrations;
- support SLA.
Acceptance criteria:
- [ ] Plans are clearly separated.
- [ ] Statuses: trial, active, past_due, canceled, expired.
- [ ] Webhook is idempotent.
- [ ] Invoice history exists.
- [ ] Cancellation and refund exist.
- [ ] PRO rights are applied server-side.
---
### I14 - Billing and auto-donation
Goal: transparent payments and privilege delivery.
Security:
- webhook HMAC signature;
- idempotency key;
- raw body verification;
- no client-side price trust;
- server-side price catalog;
- immutable ledger;
- fulfillment retry queue;
- manual review for failed fulfillments.
Acceptance criteria:
- [ ] Webhook cannot be forged.
- [ ] Repeated webhook does not credit twice.
- [ ] Fulfillment errors are visible in admin.
- [ ] Invoices/receipts exist.
- [ ] Refunds exist.
- [ ] All accruals are audited.
---
### I15 - REST API v1.1
Goal: make API a product, not a side effect.
Principles:
- versioned: `/api/v1.1`;
- REST + JSON;
- cursor pagination;
- stable field names;
- Zod request/response schemas;
- OpenAPI spec;
- API keys with scopes;
- rate limits;
- HMAC webhooks;
- deprecation policy.
Acceptance criteria:
- [ ] OpenAPI is generated from code or kept synchronized.
- [ ] All responses are Zod-validated.
- [ ] Rate limit headers exist.
- [ ] API keys page exists.
- [ ] Sandbox/dev environment exists.
- [ ] Breaking changes only via v1.2.
---
### I16 - Giveaways
Goal: engagement with fairness.
Security:
- one entry per eligible action;
- cooldown;
- fraud score;
- manual hold for suspicious users;
- HMAC random draw;
- public proof hash.
Acceptance criteria:
- [ ] Giveaway cannot be inflated.
- [ ] Winner is verifiable.
- [ ] Giveaway history exists.
- [ ] Notifications exist.
- [ ] Admin control exists.
---
### I17 - Promo codes
Goal: marketing and retention.
Types:
- discount;
- bonus balance;
- free trial;
- vote multiplier;
- donation match.
Acceptance criteria:
- [ ] Promo code is validated server-side.
- [ ] Cannot be applied twice.
- [ ] Redemption analytics exist.
- [ ] Anti-bruteforce rate limit exists.
---
### I18 - Blog
Goal: SEO and expertise.
Security:
- no raw HTML without sanitization;
- image CDN;
- alt text;
- OG images.
Acceptance criteria:
- [ ] Blog is not an XSS vector.
- [ ] SEO metadata exists.
- [ ] Structured data exists.
- [ ] Posts are editable via admin.
- [ ] Draft/published workflow exists.
---
### I19 - Utilities
Goal: useful tools for owners and players.
Utilities:
1. Server status checker.
2. IP/port validator.
3. Steam connect generator.
4. RCON command preview.
5. Wipe countdown.
6. Ping tester.
7. Server compare.
8. Screenshot/banner optimizer.
9. API playground.
10. Vote embed generator.
Acceptance criteria:
- [ ] Each utility has a clear purpose.
- [ ] Dangerous commands are not executed without confirmation.
- [ ] RCON preview does not send commands without auth and audit.
- [ ] Documentation exists.
---
### I20 - Documentation
Goal: reduce support load and attract developers.
Sections:
- Getting Started;
- Server Monitoring;
- API v1.1;
- Webhooks;
- Authentication;
- Billing;
- PRO;
- Widgets;
- Security Policy;
- Changelog.
Acceptance criteria:
- [ ] Docs are public.
- [ ] API docs match real API.
- [ ] Copy-to-clipboard examples exist.
- [ ] Beta/stable/deprecated status is visible.
---
### I21 - Tickets and support
Goal: SLA and communication.
Acceptance criteria:
- [ ] Tickets are visible only to participants.
- [ ] Change audit exists.
- [ ] Attachments are safe.
- [ ] Response templates exist.
- [ ] SLA metrics exist.
---
### I22 - Admin panel
Goal: manage portal without direct DB access.
Security:
- optional admin IP allowlist;
- 2FA for admins;
- impersonation with audit;
- destructive actions require confirmation;
- all actions logged.
Acceptance criteria:
- [ ] Admin does not work via raw SQL.
- [ ] Role-based access exists.
- [ ] Audit trail exists.
- [ ] Emergency kill switch for feature flags exists.
---
### I23 - Hardening, observability, performance
Goal: prepare for production.
Security:
- CSP;
- HSTS;
- X-Content-Type-Options;
- Referrer-Policy;
- Permissions-Policy;
- rate limiting;
- dependency audit;
- secret scanning;
- SAST;
- webhook signature tests;
- API input fuzzing.
Observability:
- structured logs;
- request IDs;
- error tracking;
- uptime monitoring;
- API latency dashboards;
- DB slow queries;
- poller health.
Performance:
- ISR for catalogs;
- edge caching;
- image optimization;
- table virtualization;
- query batching;
- DB indexes;
- payload compression.
Acceptance criteria:
- [ ] Lighthouse mobile >= 90 for key pages.
- [ ] API p95 < 300ms for catalog.
- [ ] No critical security warnings.
- [ ] Logs do not contain secrets.
- [ ] Alerting exists.
---
### I24 - Release and ops
Goal: ship stably.
Deployment:
- Vercel for Next.js;
- separate poller service;
- Neon branching for staging;
- Upstash Redis;
- Sentry/Logtail;
- GitHub Releases.
Acceptance criteria:
- [ ] Main is protected.
- [ ] PR is required.
- [ ] Staging auto-deploys.
- [ ] Production manual promote or protected auto.
- [ ] Rollback plan exists.
- [ ] DB backup exists.
- [ ] Secrets rotation exists.
---
## 6. Priority sprint for next 7 days
### Day 1 - Audit + save plan
- save this plan to `docs/PLAN-GAMEPORT.md`;
- run audit;
- record typecheck/lint/build errors;
- inspect ENV names;
- inspect git status.
### Day 2 - Encoding + upsert hotfix
- fix `normalizeServerName`;
- fix `mass-max.ts`;
- add tests;
- rerun server import/update.
### Day 3 - Security hotfix
- remove/replace unsafe `dangerouslySetInnerHTML`;
- add sanitize/MDX;
- add CSP;
- check secrets.
### Day 4 - API contract stabilization
- unified error format;
- Zod schemas;
- health endpoint;
- OpenAPI skeleton;
- fix catalog pagination.
### Day 5 - UI baseline
- design tokens;
- app shell;
- server row component;
- live status pulse;
- mobile fixes.
### Day 6 - Monitoring MVP
- uptime sample;
- player history sample;
- activity score recalculation;
- Recharts on server page.
### Day 7 - Release candidate
- build;
- smoke tests;
- deploy staging;
- review metrics;
- commit docs.
---
## 7. Immediate execution rule
Do not build premium UI first.
Correct order:
1. Encoding.
2. Upsert.
3. XSS.
4. API contract.
5. Monitoring engine.
6. Auth/RBAC.
7. Only then premium UI and monetization.
Otherwise GAMEPORT will look expensive but break on real data, which is fatal for a monitoring portal.