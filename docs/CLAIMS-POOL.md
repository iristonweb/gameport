# Claimed servers pool

Generated: 2026-12-17T13:04:03.851Z

claim tables found: none

## Claim table shape

| column | type | nullable |
|---|---|---|

- claim rows: 0
- distinct claimed servers: 0

## Claim status distribution

(no status column or no rows)

## Claimed servers health

```json
{}
```

## Top claimed by players

```json
```

## Failures

### claimTables

```text
Error: Failed query: 
    SELECT table_name FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name LIKE '%claim%' ORDER BY table_name
params: 
NeonDbError: Server error (HTTP status 402): {"message":"Your account or project has exceeded the quota. Upgrade your plan to increase limits.","code":"","detail":null,"hint":null,"position":null,"internalPosition":null,"internalQuery":null,"severity":"","where":null,"table":null,"column":null,"schema":null,"dataType":null,"constraint":null,"file":null,"line":null,"routine":null,"neon:retryable":true}
```

### claimedLive

```text
Error: Failed query: 
    WITH per_ip AS (
      SELECT address, count(*) AS n, count(DISTINCT current_players) AS d FROM servers GROUP BY address
    ), claimed AS (
      SELECT DISTINCT s.id, s.name, s.address, s.port, s.current_players, s.max_players,
             s.votes, s.ping_ms, s.updated_at, s.status
      FROM servers s
      JOIN server_claims c ON c.server_id = s.id
    )
    SELECT
      count(*)::int AS claimed_servers,
      count(*) FILTER (WHERE coalesce(cl.max_players,0) > 0)::int AS with_slots,
      count(*) FILTER (WHERE cl.updated_at > now() - interval '24 hours')::int AS fresh_24h,
      count(*) FILTER (WHERE coalesce(cl.votes,0) > 0)::int AS with_votes,
      count(*) FILTER (WHERE p.n >= 20 AND p.d <= 2)::int AS on_flat_farm
    FROM claimed cl JOIN per_ip p ON p.address = cl.address
params: 
NeonDbError: Server error (HTTP status 402): {"message":"Your account or project has exceeded the quota. Upgrade your plan to increase limits.","code":"","detail":null,"hint":null,"position":null,"internalPosition":null,"internalQuery":null,"severity":"","where":null,"table":null,"column":null,"schema":null,"dataType":null,"constraint":null,"file":null,"line":null,"routine":null,"neon:retryable":true}
```

### topClaimed

```text
Error: Failed query: 
    SELECT s.name, s.address, s.port, s.current_players, s.max_players, s.votes, s.updated_at
    FROM servers s JOIN server_claims c ON c.server_id = s.id
    ORDER BY s.current_players DESC NULLS LAST LIMIT 25
params: 
NeonDbError: Server error (HTTP status 402): {"message":"Your account or project has exceeded the quota. Upgrade your plan to increase limits.","code":"","detail":null,"hint":null,"position":null,"internalPosition":null,"internalQuery":null,"severity":"","where":null,"table":null,"column":null,"schema":null,"dataType":null,"constraint":null,"file":null,"line":null,"routine":null,"neon:retryable":true}
```

