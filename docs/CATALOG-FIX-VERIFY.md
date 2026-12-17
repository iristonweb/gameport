# GAMEPORT catalog fix verification

Generated: 2026-12-17T13:56:16.718Z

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
Error: DATABASE_URL is not set
```

## 2. Catalog composition after fix

tier=0 error=DATABASE_URL is not set farmIPs=0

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
