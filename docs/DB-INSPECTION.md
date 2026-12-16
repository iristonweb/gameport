# GAMEPORT DB Inspection (read-only)

## Column types

| Table | Column | data_type | udt_name | nullable |
|---|---|---|---|---|
| giveaway_entries | id | uuid | uuid | NO |
| giveaway_entries | giveaway_id | uuid | uuid | NO |
| giveaway_entries | user_id | text | text | NO |
| giveaway_entries | created_at | timestamp without time zone | timestamp | NO |
| payments | id | uuid | uuid | NO |
| payments | external_id | text | text | NO |
| payments | provider | text | text | NO |
| payments | server_id | uuid | uuid | YES |
| payments | user_id | text | text | YES |
| payments | amount | integer | int4 | NO |
| payments | currency | text | text | NO |
| payments | status | text | text | NO |
| payments | payer_details | jsonb | jsonb | YES |
| payments | raw_payload | jsonb | jsonb | YES |
| payments | created_at | timestamp without time zone | timestamp | NO |
| payments | paid_at | timestamp without time zone | timestamp | YES |
| payments | fulfilled_at | timestamp without time zone | timestamp | YES |
| promo_codes | id | uuid | uuid | NO |
| promo_codes | code | text | text | NO |
| promo_codes | discount | integer | int4 | NO |
| promo_codes | type | text | text | YES |
| promo_codes | max_uses | integer | int4 | YES |
| promo_codes | current_uses | integer | int4 | YES |
| promo_codes | expires_at | timestamp without time zone | timestamp | YES |
| promo_codes | is_active | boolean | bool | YES |
| promo_codes | created_at | timestamp without time zone | timestamp | NO |
| server_votes | id | uuid | uuid | NO |
| server_votes | server_id | uuid | uuid | NO |
| server_votes | user_id | text | text | YES |
| server_votes | ip_hash | text | text | NO |
| server_votes | voted_at | timestamp without time zone | timestamp | NO |
| server_votes | voted_day | date | date | NO |
| servers | id | uuid | uuid | NO |
| servers | game_id | uuid | uuid | NO |
| servers | name | text | text | NO |
| servers | port | integer | int4 | NO |
| servers | query_port | integer | int4 | YES |
| servers | rcon_password | text | text | YES |
| servers | status | USER-DEFINED | server_status | YES |
| servers | max_players | integer | int4 | YES |
| servers | is_vip | boolean | bool | YES |
| servers | project_id | uuid | uuid | YES |
| servers | address | text | text | NO |
| servers | current_players | integer | int4 | YES |
| servers | map | text | text | YES |
| servers | game_mode | text | text | YES |
| servers | version | text | text | YES |
| servers | tags | jsonb | jsonb | YES |
| servers | wipe_date | timestamp without time zone | timestamp | YES |
| servers | next_wipe_date | timestamp without time zone | timestamp | YES |
| servers | description | text | text | YES |
| servers | logo | text | text | YES |
| servers | votes | integer | int4 | YES |
| servers | ping_ms | integer | int4 | YES |
| servers | activity_score | real | float4 | YES |
| servers | created_at | timestamp without time zone | timestamp | NO |
| servers | updated_at | timestamp without time zone | timestamp | NO |
| servers | banner | text | text | YES |

## Enums

- game_genre = survival
- game_genre = fps
- game_genre = mmo
- game_genre = sandbox
- game_genre = strategy
- game_genre = rpg
- order_status = pending
- order_status = paid
- order_status = fulfilled
- order_status = cancelled
- order_status = refunded
- server_status = online
- server_status = offline
- server_status = maintenance

## Indexes

```sql
CREATE UNIQUE INDEX giveaway_entries_gw_user_idx ON public.giveaway_entries USING btree (giveaway_id, user_id);
CREATE UNIQUE INDEX giveaway_entries_pkey ON public.giveaway_entries USING btree (id);
CREATE UNIQUE INDEX payments_external_id_unique ON public.payments USING btree (external_id);
CREATE UNIQUE INDEX payments_pkey ON public.payments USING btree (id);
CREATE INDEX payments_srv_idx ON public.payments USING btree (server_id);
CREATE INDEX payments_status_idx ON public.payments USING btree (status);
CREATE INDEX payments_user_idx ON public.payments USING btree (user_id);
CREATE UNIQUE INDEX promo_codes_code_unique ON public.promo_codes USING btree (code);
CREATE UNIQUE INDEX promo_codes_pkey ON public.promo_codes USING btree (id);
CREATE UNIQUE INDEX server_votes_pkey ON public.server_votes USING btree (id);
CREATE UNIQUE INDEX votes_ip_srv_day_idx ON public.server_votes USING btree (ip_hash, server_id, voted_day);
CREATE INDEX votes_srv_ip_time_idx ON public.server_votes USING btree (server_id, ip_hash, voted_at);
CREATE UNIQUE INDEX votes_user_srv_day_idx ON public.server_votes USING btree (user_id, server_id, voted_day);
CREATE UNIQUE INDEX servers_addr_idx ON public.servers USING btree (address, port);
CREATE INDEX servers_game_idx ON public.servers USING btree (game_id);
CREATE UNIQUE INDEX servers_pkey ON public.servers USING btree (id);
CREATE INDEX servers_status_idx ON public.servers USING btree (status);
CREATE INDEX servers_vip_idx ON public.servers USING btree (is_vip);
```

## Required unique index for giveaway entries

Present: true
