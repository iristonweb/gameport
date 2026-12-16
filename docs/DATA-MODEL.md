# GAMEPORT Data Model v1.0
## Core principle
Store normalized UTF-8 text only.
Store monitoring history separately from current server state.
All financial and administrative mutations must be auditable.
## Entities
### Identity
- User
- Account
- Session
- Role
- Permission
### Games and servers
- Game
- Server
- ServerOwner
- ServerSnapshot
- UptimeCheck
- PingSample
- PlayerSample
Rules:
- `Server` unique by `(address, port)`.
- `ServerSnapshot` is append-only history.
- Current server state is denormalized for fast catalog reads.
### Voting and rating
- Vote
- VoteDailyLimit
Rules:
- one vote per user per server per day;
- vote weight depends on account age, fraud score, PRO status;
- suspicious vote bursts are down-weighted, not silently deleted.
### Projects and widgets
- Project
- Showcase
- OverlayWidget
### Billing
- Plan
- Subscription
- Invoice
- Payment
- Refund
- DonationPackage
- DonationOrder
- DonationFulfillment
Rules:
- payment idempotent by `provider_payment_id`;
- ledger is immutable;
- fulfillment has retry queue and manual review state.
### Marketing
- PromoCode
- PromoRedemption
- Giveaway
- GiveawayEntry
- GiveawayWinner
### Content
- BlogPost
- BlogCategory
### Support
- Ticket
- TicketMessage
- TicketAttachment
### Platform security
- ApiKey
- ApiScope
- AuditLog
- WebhookEndpoint
- WebhookDelivery
- RateLimitBucket
## Important indexes
```sql
CREATE INDEX servers_game_status_idx ON servers(game_id, status);
CREATE INDEX servers_current_players_idx ON servers(current_players DESC);
CREATE INDEX servers_activity_idx ON servers(activity_score DESC);
CREATE INDEX server_snapshots_server_created_idx ON server_snapshots(server_id, created_at DESC);
CREATE INDEX votes_user_server_day_idx ON votes(user_id, server_id, voted_at DESC);
CREATE INDEX payments_provider_id_idx ON payments(provider_payment_id);
CREATE INDEX api_keys_key_hash_idx ON api_keys(key_hash);
```