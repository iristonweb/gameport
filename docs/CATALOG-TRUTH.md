# GAMEPORT Catalog Truth (read-only)

Generated: 2026-12-16T20:27:10.309Z | 3028ms

## server_status enum values

online, offline, maintenance

## Farm histogram (servers per IP)

| bucket | IPs | servers | IPs with <=2 distinct players | servers in those |
|---|---|---|---|---|
| 200+ | 135 | 39124 | 89 | 25179 |
| 100-199 | 51 | 7746 | 25 | 3712 |
| 50-99 | 70 | 4915 | 54 | 3859 |
| 20-49 | 237 | 6971 | 178 | 5252 |
| 5-19 | 1973 | 17107 | 1672 | 14419 |
| 1-4 | 40293 | 48829 | 40134 | 48291 |

## Quarantine rule impact

```json
{
  "ips_20_2": 346,
  "rows_20_2": 38002,
  "ips_50_2": 168,
  "rows_50_2": 32750,
  "ips_20_5": 420,
  "rows_20_5": 45199
}
```

## Freshness of updated_at

- 1h-24h: 89909
- 1d-7d: 34783

## Composition of top-500 by current_players

```json
{
  "total": 500,
  "from_flat_farm": 183,
  "ping_null": 491,
  "votes_zero": 496,
  "impossible": 110
}
```

## Data rule impact (whole table)

```json
{
  "cap_players": 307,
  "null_mode": 9559,
  "zero_slots": 611,
  "stale_online": 124600
}
```

## Repairability per corruption class

| class | sample | latin1-repairable |
|---|---|---|
| latin | 17 | 0 |
| box | 100 | 0 |
| replacement | 90 | 0 |
| c1 | 3 | 0 |

### latin

```json
{"original":"â€¢HappyÂ·HourÂ·Gamingâ€¢ Gentlemen's Club","latin1":"⬢Happy·Hour·Gaming⬢ Gentlemen's Club","repairable":false}
{"original":"[SPQR] ⚔ ⳩ ROMÃ AETERNA ⳩ ⚔ [RUS]","latin1":"[SPQR] � � ROM� AETERNA � � [RUS]","repairable":false}
{"original":"[FR] ADRP | RP MÃ©diÃ©val Francophone | DEV","latin1":"[FR] ADRP | RP Médiéval Francophone | DEV","repairable":false}
{"original":"Jaa jaa... damit k├Ânnte man bestimmt tolle Sachen machen...","latin1":"Jaa jaa... damit k\u001c�nnte man bestimmt tolle Sachen machen...","repairable":false}
{"original":"BAROTRAUMA ESPAÑA - Libre - Votación","latin1":"BAROTRAUMA ESPA�A - Libre - Votaci�n","repairable":false}
```

### box

```json
{"original":"❰Eclipse Gaming❱ ┃ DWURP┃ Open Beta ┃ Semi-Serious","latin1":"pEclipse Gamingq \u0003 DWURP\u0003 Open Beta \u0003 Semi-Serious","repairable":false}
{"original":"OG Duelyard│128 Tick│Active Admins│Noob Friendly","latin1":"OG Duelyard\u0002128 Tick\u0002Active Admins\u0002Noob Friendly","repairable":false}
{"original":"QuebecRoleplay.com │ Exclu │ Custom │ .gg/qcrp │ En dev","latin1":"QuebecRoleplay.com \u0002 Exclu \u0002 Custom \u0002 .gg/qcrp \u0002 En dev","repairable":false}
{"original":"[FR] Elipcee │ Factions • ACF • PvE • PvP • Build","latin1":"[FR] Elipcee \u0002 Factions \" ACF \" PvE \" PvP \" Build","repairable":false}
{"original":"ЧЁTKO B XЭД ︻デ═一✮ A.W.P 🎯 SGaming.RU","latin1":"'\u0001TKO B X-\u0014 ;�P\u0000. A.W.P <� SGaming.RU","repairable":false}
```

### replacement

```json
{"original":"� AWP | Napas Project | !ws !rank","latin1":"� AWP | Napas Project | !ws !rank","repairable":false}
{"original":"AWP [MODELS] 🎭️ ДЕTИ 00-ЫX 🎭️ DUELS EVENTS FPS ��","latin1":"AWP [MODELS] <�\u000f \u0014\u0015T\u0018 00-+X <�\u000f DUELS EVENTS FPS ��","repairable":false}
{"original":"â—� [ Furious ] COMBAT Ù  FFA Ù ","latin1":"�\u0014� [ Furious ] COMBAT ٠ FFA ٠","repairable":false}
{"original":"AWP [MODELS] 🎭️ ДЕTИ 00-ЫX 🎭️ DUELS EVENTS FPS ��","latin1":"AWP [MODELS] <�\u000f \u0014\u0015T\u0018 00-+X <�\u000f DUELS EVENTS FPS ��","repairable":false}
{"original":"� Public | Napas Project | !ws !rank","latin1":"� Public | Napas Project | !ws !rank","repairable":false}
```

### c1

```json
{"original":"ç§æé¦éèå¤ç§æmczbc.cn","latin1":"租服首选蓝夜科技mczbc.cn","repairable":false}
{"original":"ãCNãMore bosses, more happiness","latin1":"【CN】More bosses, more happiness","repairable":false}
{"original":"ä¸è½¯æåè¿å¾å","latin1":"东软极北远征军","repairable":false}
```

## Failures

none
