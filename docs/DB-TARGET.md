# DB target resolution

Generated: 2026-12-17T13:47:27.482Z

## Environment keys (hosts only, no credentials)

| key | provider | host |
|---|---|---|
| DATABASE_URL | SUPABASE | postgresql://aws-0-eu-west-1.pooler.supabase.com:5432/postgres |
| DIRECT_URL | SUPABASE | postgresql://aws-0-eu-west-1.pooler.supabase.com:5432/postgres |
| SUPABASE_DB_URL | ABSENT | absent |
| POSTGRES_URL | ABSENT | absent |
| POSTGRES_URL_NON_POOLING | ABSENT | absent |
| POSTGRES_PRISMA_URL | ABSENT | absent |
| NEXT_PUBLIC_SUPABASE_URL | ABSENT | absent |

## Live probes over pg TCP (sslmode stripped, rejectUnauthorized=false)

### DATABASE_URL - SUPABASE

- host: postgresql://aws-0-eu-west-1.pooler.supabase.com:5432/postgres
- reachable: false
- db size: 
- servers rows: -1
- games rows: -1
- claim tables: none
- claim rows: -1
- snapshots est rows: -1

```text
Error: SASL: SCRAM-SERVER-FIRST-MESSAGE: client password must be a string
```

## Decision rule

- servers=-1 means table does not exist yet (need db:push).
- servers=0 means schema exists but no data (need A2S poller).
- servers>0 means data present (can verify catalog).
