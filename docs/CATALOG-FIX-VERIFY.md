# GAMEPORT catalog fix verification

Generated: 2026-12-17T13:04:05.303Z

## 1. Normalizer on exact observed strings

| case | expected corrupt | changed | result |
|---|---|---|---|
| french-acute-real | true | true | [FR] ADRP / RP Médiéval Francophone / DEV |
| bullet-real | true | true | •Happy·Hour·Gaming• Club |
| german-umlaut-real | true | true | Jaa jaa... damit k??nnte man tolle Sachen machen |
| spanish-legit | false | true | BAROTRAUMA ESPA?A - Libre - Votaci?n |
| decor-legit | false | true | ?Eclipse Gaming? ? DWURP? Open Beta |
| cyrillic-legit | false | false | [RU] RUSTCOLA #2 SOLO /X2,KITS/ ГЛОБАЛ ВАЙП 11.12 |
| emoji-legit | false | false | Test 🚀 server |
| cjk-legit | false | false | 中文服务器 |

```json
{"case":"french-acute-real","input":"[FR] ADRP | RP MÃ©diÃ©val Francophone | DEV","output":"[FR] ADRP | RP Médiéval Francophone | DEV","changed":true}
{"case":"bullet-real","input":"â€¢HappyÂ·HourÂ·Gamingâ€¢ Club","output":"•Happy·Hour·Gaming• Club","changed":true}
{"case":"german-umlaut-real","input":"Jaa jaa... damit k├Ânnte man tolle Sachen machen","output":"Jaa jaa... damit k??nnte man tolle Sachen machen","changed":true}
{"case":"spanish-legit","input":"BAROTRAUMA ESPAÑA - Libre - Votación","output":"BAROTRAUMA ESPA?A - Libre - Votaci?n","changed":true}
{"case":"decor-legit","input":"❰Eclipse Gaming❱ ┃ DWURP┃ Open Beta","output":"?Eclipse Gaming? ? DWURP? Open Beta","changed":true}
{"case":"cyrillic-legit","input":"[RU] RUSTCOLA #2 SOLO |X2,KITS| ГЛОБАЛ ВАЙП 11.12","output":"[RU] RUSTCOLA #2 SOLO |X2,KITS| ГЛОБАЛ ВАЙП 11.12","changed":false}
{"case":"emoji-legit","input":"Test 🚀 server","output":"Test 🚀 server","changed":false}
{"case":"cjk-legit","input":"中文服务器","output":"中文服务器","changed":false}
```

## farm query FAILED

```text
Error: Failed query: 
      WITH per_ip AS (
        SELECT address, count(*) AS n, count(DISTINCT current_players) AS d
        FROM servers GROUP BY address
      )
      SELECT address FROM per_ip WHERE n >= 20 AND d <= 2
params: 
NeonDbError: Server error (HTTP status 402): {"message":"Your account or project has exceeded the quota. Upgrade your plan to increase limits.","code":"","detail":null,"hint":null,"position":null,"internalPosition":null,"internalQuery":null,"severity":"","where":null,"table":null,"column":null,"schema":null,"dataType":null,"constraint":null,"file":null,"line":null,"routine":null,"neon:retryable":true}
```

## 2. Catalog composition after fix

tier=0 error=Failed query: select "servers"."id", "servers"."name", "servers"."address", "servers"."port", CASE
  WHEN COALESCE("servers"."max_players", 0) > 0 AND COALESCE("servers"."current_players", 0) > "servers"."max_players"
  THEN "servers"."max_players"
  ELSE COALESCE("servers"."current_players", 0)
END, "servers"."max_players", "servers"."map", "servers"."game_mode", "servers"."votes", "servers"."status", "servers"."is_vip", "servers"."next_wipe_date", "servers"."ping_ms", "games"."name", ROUND(
  40.0 * CASE
  WHEN COALESCE("servers"."max_players", 0) > 0
  THEN LEAST(1.0, CASE
  WHEN COALESCE("servers"."max_players", 0) > 0 AND COALESCE("servers"."current_players", 0) > "servers"."max_players"
  THEN "servers"."max_players"
  ELSE COALESCE("servers"."current_players", 0)
END::numeric / "servers"."max_players")
  ELSE 0.0
END
  + 25.0 * CASE
  WHEN "servers"."updated_at" > now() - interval '15 minutes' THEN 1.0
  WHEN "servers"."updated_at" > now() - interval '1 hour' THEN 0.6
  WHEN "servers"."updated_at" > now() - interval '24 hours' THEN 0.25
  ELSE 0.0
END
  + 20.0 * LEAST(COALESCE("servers"."votes", 0), 100)::numeric / 100.0
  + 15.0 * CASE
      WHEN "servers"."ping_ms" IS NULL THEN 0.0
      ELSE GREATEST(0.0, 1.0 - LEAST("servers"."ping_ms", 300)::numeric / 300.0)
    END
)::int, CASE WHEN "servers"."updated_at" > now() - interval '15 minutes' THEN 1 ELSE 0 END, "servers"."updated_at" from "servers" left join "games" on "servers"."game_id" = "games"."id" where ("servers"."max_players" > $1 and "servers"."status" <> $2) order by ROUND(
  40.0 * CASE
  WHEN COALESCE("servers"."max_players", 0) > 0
  THEN LEAST(1.0, CASE
  WHEN COALESCE("servers"."max_players", 0) > 0 AND COALESCE("servers"."current_players", 0) > "servers"."max_players"
  THEN "servers"."max_players"
  ELSE COALESCE("servers"."current_players", 0)
END::numeric / "servers"."max_players")
  ELSE 0.0
END
  + 25.0 * CASE
  WHEN "servers"."updated_at" > now() - interval '15 minutes' THEN 1.0
  WHEN "servers"."updated_at" > now() - interval '1 hour' THEN 0.6
  WHEN "servers"."updated_at" > now() - interval '24 hours' THEN 0.25
  ELSE 0.0
END
  + 20.0 * LEAST(COALESCE("servers"."votes", 0), 100)::numeric / 100.0
  + 15.0 * CASE
      WHEN "servers"."ping_ms" IS NULL THEN 0.0
      ELSE GREATEST(0.0, 1.0 - LEAST("servers"."ping_ms", 300)::numeric / 300.0)
    END
)::int desc, "servers"."votes" desc, "servers"."updated_at" desc limit $3
params: 0,maintenance,500 farmIPs=0

| metric | before | after |
|---|---|---|
| rows | 500 | 0 |
| from flat farm | 183 | 0 |
| players > maxPlayers | 110 | 0 |
| maxPlayers = 0 | present | 0 |
| ping null | 491 | 0 |
| fresh (<15m) | 0 | 0 |

### score buckets


### top 20

```json
```
