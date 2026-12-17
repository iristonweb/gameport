# DB target resolution

Generated: 2026-12-17T14:33:15.302Z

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
- db size: 11 MB
- servers rows: 0
- games rows: 0
- claim tables: server_claims
- claim rows: 0
- snapshots est rows: -1

| table | est rows | size |
|---|---|---|
| servers | -1 | 48 kB |
| server_status_snapshots | -1 | 32 kB |
| server_claims | -1 | 24 kB |
| games | -1 | 24 kB |

## Decision rule

- servers=-1 means table does not exist yet (need db:push).
- servers=0 means schema exists but no data (need A2S poller).
- servers>0 means data present (can verify catalog).
