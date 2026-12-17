# DB target resolution

Generated: 2026-12-17T14:36:39.045Z

## Environment keys (hosts only, no credentials)

| key | provider | host |
|---|---|---|
| DATABASE_URL | SUPABASE | postgresql://aws-0-eu-west-1.pooler.supabase.com:5432/postgres |
| DIRECT_URL | SUPABASE | postgresql://aws-0-eu-west-1.pooler.supabase.com:5432/postgres |
| SUPABASE_DB_URL | SUPABASE | postgresql://aws-0-eu-west-1.pooler.supabase.com:5432/postgres |
| POSTGRES_URL | ABSENT | absent |
| POSTGRES_URL_NON_POOLING | ABSENT | absent |
| POSTGRES_PRISMA_URL | ABSENT | absent |
| NEXT_PUBLIC_SUPABASE_URL | ABSENT | absent |

## Live probes over pg TCP (sslmode stripped, rejectUnauthorized=false)

### DATABASE_URL - SUPABASE

- host: postgresql://aws-0-eu-west-1.pooler.supabase.com:5432/postgres
- reachable: true
- db size: 12 MB
- servers rows: 0
- games rows: 53
- claim tables: server_claims
- claim rows: 0
- snapshots est rows: -1

| table | est rows | size |
|---|---|---|
| games | -1 | 80 kB |
| users | -1 | 48 kB |
| local_accounts | -1 | 40 kB |
| server_api_keys | -1 | 24 kB |
| promo_codes | -1 | 24 kB |
| api_keys | -1 | 24 kB |
| server_claims | -1 | 24 kB |
| referrals | -1 | 24 kB |
| projects | -1 | 24 kB |
| payments | -1 | 24 kB |
| blog_posts | -1 | 24 kB |
| server_moderation | -1 | 24 kB |

## Decision rule

- servers=-1 means table does not exist yet (need db:push).
- servers=0 means schema exists but no data (need A2S poller).
- servers>0 means data present (can verify catalog).
