# Schema usage audit (READ-ONLY, no mutations)

Generated: 2026-12-17T14:27:16.156Z
DB host: postgresql://***@aws-0-eu-west-1.pooler.supabase.com:5432/postgres
Code files scanned: 220
Schema tables declared: 30
Tables physically in DB: 4

## 1. What is physically in Supabase

| table | rows | size | columns |
|---|---|---|---|
| games | 0 | 24 kB | 5 |
| server_claims | 0 | 24 kB | 4 |
| server_status_snapshots | 0 | 32 kB | 8 |
| servers | 0 | 48 kB | 19 |

## 2. What the code expects (from schema/index.ts) vs reality

| table | in DB? | expected cols | present cols | missing cols | drizzle refs | sql refs | files |
|---|---|---|---|---|---|---|---|
| games | yes | 11 | 5 | 6 | 9 | 1 | 10 |
| projects | NO | 11 | 0 | 11 | 4 | 0 | 3 |
| servers | yes | 26 | 19 | 8 | 52 | 8 | 29 |
| server_status_snapshots | yes | 2 | 8 | 0 | 0 | 0 | 0 |
| server_votes | NO | 2 | 0 | 2 | 0 | 0 | 0 |
| users | NO | 21 | 0 | 21 | 63 | 6 | 36 |
| server_boosts | NO | 2 | 0 | 2 | 0 | 0 | 0 |
| accounts | NO | 1 | 0 | 1 | 0 | 0 | 0 |
| sessions | NO | 2 | 0 | 2 | 0 | 0 | 0 |
| products | NO | 11 | 0 | 11 | 6 | 0 | 4 |
| orders | NO | 10 | 0 | 10 | 1 | 0 | 1 |
| wipes | NO | 6 | 0 | 6 | 1 | 0 | 1 |
| reviews | NO | 2 | 0 | 2 | 1 | 0 | 1 |
| referrals | NO | 2 | 0 | 2 | 1 | 0 | 1 |
| giveaways | NO | 11 | 0 | 11 | 6 | 6 | 4 |
| giveaway_entries | NO | 2 | 0 | 2 | 0 | 0 | 0 |
| promo_codes | NO | 9 | 0 | 9 | 0 | 0 | 0 |
| blog_posts | NO | 12 | 0 | 12 | 0 | 0 | 0 |
| tickets | NO | 8 | 0 | 8 | 5 | 5 | 4 |
| api_keys | NO | 7 | 0 | 7 | 0 | 0 | 0 |
| audit_logs | NO | 8 | 0 | 8 | 0 | 0 | 0 |
| admin_audit | NO | 6 | 0 | 6 | 0 | 0 | 0 |
| server_moderation | NO | 2 | 0 | 2 | 0 | 0 | 0 |
| local_accounts | NO | 2 | 0 | 2 | 0 | 0 | 0 |
| social_bonus_grants | NO | 2 | 0 | 2 | 0 | 0 | 0 |
| vote_history | NO | 2 | 0 | 2 | 0 | 0 | 0 |
| transactions | NO | 2 | 0 | 2 | 3 | 0 | 1 |
| shop_products | NO | 2 | 0 | 2 | 0 | 0 | 0 |
| shop_orders | NO | 2 | 0 | 2 | 0 | 0 | 0 |
| subscription_history | NO | 8 | 0 | 8 | 0 | 0 | 0 |

## 3. Verdict

### НЕЛЬЗЯ сносить (код читает, а схемы нет/неполная) - чинить ALTER/полной схемой:
- games (не хватает 6 колонок: description,cover_image,genre,steam_app_id,tags,is_featured)
- projects (нет в БД, код ссылается)
- servers (не хватает 8 колонок: game_id,version,tags,wipe_date,next_wipe_date,description…)
- users (нет в БД, код ссылается)
- products (нет в БД, код ссылается)
- orders (нет в БД, код ссылается)
- wipes (нет в БД, код ссылается)
- reviews (нет в БД, код ссылается)
- referrals (нет в БД, код ссылается)
- giveaways (нет в БД, код ссылается)
- tickets (нет в БД, код ссылается)
- transactions (нет в БД, код ссылается)

### Можно сносить безопасно (нет ссылок в коде И нет строк):
- server_status_snapshots

### Таблицы в БД, которых нет в schema/index.ts (осколки/мусор):
- server_claims (rows=0, drizzle=0, sql=0)

## 4. Steam API blocker

- IGameServersService/GetServerList returns Forbidden -> AUTH_STEAM_API_KEY invalid.
- mass-max cannot populate servers from Steam. Only A2S (gamedig) works locally.
- Populate path: A2S poller over a candidate list, writing COALESCE(query_port, port), ping_ms, snapshots.
