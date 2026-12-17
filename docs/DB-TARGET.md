# DB target resolution

Generated: 2026-12-17T13:18:59.033Z

## Environment keys (hosts only, no credentials)

| key | provider | host |
|---|---|---|
| DATABASE_URL | NEON | postgresql://ep-hidden-darkness-atal7utx-pooler.c-9.us-east-1.aws.neon.tech/neondb |
| DIRECT_URL | NEON | postgresql://ep-hidden-darkness-atal7utx-pooler.c-9.us-east-1.aws.neon.tech/neondb |
| SUPABASE_URL | ABSENT | absent |
| SUPABASE_DB_URL | ABSENT | absent |
| POSTGRES_URL | ABSENT | absent |
| POSTGRES_URL_NON_POOLING | ABSENT | absent |
| POSTGRES_PRISMA_URL | ABSENT | absent |
| NEXT_PUBLIC_SUPABASE_URL | ABSENT | absent |

## Live probes over pg TCP

### DATABASE_URL - NEON

- host: postgresql://ep-hidden-darkness-atal7utx-pooler.c-9.us-east-1.aws.neon.tech/neondb
- reachable: false
- db size: 
- servers rows: -1
- games rows: -1
- claim tables: none
- claim rows: -1
- snapshots est rows: -1

```text
error: Your account or project has exceeded the quota. Upgrade your plan to increase limits.
  code=53000
  severity=ERROR
```

## Decision rule

- If DATABASE_URL provider is NEON while a SUPABASE candidate is reachable with data, the app is pointed at the wrong database.
- If the Supabase probe shows servers=0, the schema and data were never migrated there.
- counts of -1 mean the table does not exist in that database.
