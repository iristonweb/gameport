# Neon quota triage

Generated: 2026-12-17T13:11:33.922Z

- reads working: false
- writes working: false
- database size:  (0 bytes)
- claim tables: none/blocked

## Largest tables (reltuples estimate, no scan)

| table | est rows | size |
|---|---|---|

## Failures

### readProbe

```text
Error: Failed query: SELECT 1 AS ok
params: 
NeonDbError: Server error (HTTP status 402): {"message":"Your account or project has exceeded the quota. Upgrade your plan to increase limits.","code":"","detail":null,"hint":null,"position":null,"internalPosition":null,"internalQuery":null,"severity":"","where":null,"table":null,"column":null,"schema":null,"dataType":null,"constraint":null,"file":null,"line":null,"routine":null,"neon:retryable":true}
```

### writeProbe

```text
Error: Failed query: UPDATE servers SET updated_at = updated_at WHERE false
params: 
NeonDbError: Server error (HTTP status 402): {"message":"Your account or project has exceeded the quota. Upgrade your plan to increase limits.","code":"","detail":null,"hint":null,"position":null,"internalPosition":null,"internalQuery":null,"severity":"","where":null,"table":null,"column":null,"schema":null,"dataType":null,"constraint":null,"file":null,"line":null,"routine":null,"neon:retryable":true}
```

### dbSize

```text
Error: Failed query: SELECT pg_size_pretty(pg_database_size(current_database())) AS size, pg_database_size(current_database()) AS bytes
params: 
NeonDbError: Server error (HTTP status 402): {"message":"Your account or project has exceeded the quota. Upgrade your plan to increase limits.","code":"","detail":null,"hint":null,"position":null,"internalPosition":null,"internalQuery":null,"severity":"","where":null,"table":null,"column":null,"schema":null,"dataType":null,"constraint":null,"file":null,"line":null,"routine":null,"neon:retryable":true}
```

### tableSizes

```text
Error: Failed query: 
    SELECT c.relname::text AS table_name,
           c.reltuples::bigint AS est_rows,
           pg_total_relation_size(c.oid) AS bytes,
           pg_size_pretty(pg_total_relation_size(c.oid)) AS size
    FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public' AND c.relkind = 'r'
    ORDER BY pg_total_relation_size(c.oid) DESC LIMIT 20
params: 
NeonDbError: Server error (HTTP status 402): {"message":"Your account or project has exceeded the quota. Upgrade your plan to increase limits.","code":"","detail":null,"hint":null,"position":null,"internalPosition":null,"internalQuery":null,"severity":"","where":null,"table":null,"column":null,"schema":null,"dataType":null,"constraint":null,"file":null,"line":null,"routine":null,"neon:retryable":true}
```

### claimTables

```text
Error: Failed query: 
    SELECT table_name FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name LIKE '%claim%' ORDER BY table_name
params: 
NeonDbError: Server error (HTTP status 402): {"message":"Your account or project has exceeded the quota. Upgrade your plan to increase limits.","code":"","detail":null,"hint":null,"position":null,"internalPosition":null,"internalQuery":null,"severity":"","where":null,"table":null,"column":null,"schema":null,"dataType":null,"constraint":null,"file":null,"line":null,"routine":null,"neon:retryable":true}
```

## Interpretation

- readProbe FAIL with HTTP 402 -> compute or transfer quota exhausted; project throttled. Check Neon console Usage.
- readProbe OK but writeProbe FAIL -> storage limit reached; project is read-only. Shrink largest tables.
- server_status_snapshots dominating size -> run scripts/db/shrink-snapshots.ts.
