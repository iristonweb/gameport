# GAMEPORT Data Forensics

Generated: 2026-12-16T20:24:47.752Z | elapsed 2683ms

| Metric | Value |
|---|---|
| total | 124692 |
| withReplacementChar | 90 |
| withC1Control | 3 |
| withLatinMojibake | 17 |
| withBoxMojibake | 1322 |
| cleanCyrillic | 16348 |
| playersOverMax | 307 |
| zeroMaxPlayers | 611 |
| numericMode | 9559 |
| emptyMap | 10376 |
| pingNull | 124583 |
| activityZero | 103061 |
| votesZero | 124681 |
| vipCount | 0 |
| staleOver24h | 34783 |
| hasRcon | 0 |
| rconLenMin | 0 |
| rconLenMax | 0 |
| sample size | 200 |
| sample repairable | 0 |
| sample repairable ratio | 0.000 |

## Verdict

- servers table: 124692 rows; catalog exposes 500.
- 90 rows contain U+FFFD (irreversible, needs A2S re-import).
- repairable share estimate: 0.000
- ping_ms NULL: 124583 / 124692
- activity_score <= 0: 103061
- players > maxPlayers: 307

## Status distribution

- online: 124600
- offline: 92

## Farm suspects

- 47.109.99.71: servers=619, distinct players=1
- 139.155.145.128: servers=586, distinct players=1
- 193.124.121.168: servers=530, distinct players=14
- 1.14.94.169: servers=525, distinct players=1
- 185.40.78.228: servers=523, distinct players=7
- 31.130.138.65: servers=519, distinct players=8
- 2.56.204.132: servers=516, distinct players=21
- 193.124.121.173: servers=496, distinct players=1
- 146.185.197.56: servers=479, distinct players=1
- 31.130.138.127: servers=476, distinct players=1
- 79.108.161.48: servers=460, distinct players=11
- 193.24.233.114: servers=459, distinct players=8
- 146.185.196.17: servers=451, distinct players=11
- 45.147.46.83: servers=450, distinct players=11
- 146.185.197.35: servers=449, distinct players=8

## Samples

```json
{"id":"cc7b4fb1-6985-400a-8e95-bdb7ed50196c","endpoint":"212.22.93.171:27015","name":"＞＞ GAMBITRP ╽ МАШИНЫ ╽ ＦＲＥＥ  ＶＩＰ","repairable":false}
{"id":"4a36f734-b728-47eb-9b9e-cf168df3957b","endpoint":"185.9.145.113:20126","name":"MagicRP#Prime ╽БＯＨＹＣ ５０００Ｐ╽ ПРОМОKO","repairable":false}
{"id":"742fabb6-0b7e-484b-ab87-358ca0a60f74","endpoint":"212.22.93.109:27015","name":"Обычный InfinityRP#1 ╽ ПРОМОKOД ５０００Ｐ","repairable":false}
{"id":"2cadd104-65dc-4681-b9d8-292496dd2ad6","endpoint":"212.22.85.249:27016","name":"━━━ Pyccкий cepвep ━━━ ( ͡° ͜ʖ├┬┴","repairable":false}
{"id":"f1fb6a59-e2c2-42eb-b073-0cb509ceee26","endpoint":"212.22.85.19:27015","name":"☢ Nexus-RP.ru ╽ Русский STALKER RP ╽ W 27.10.26","repairable":false}
{"id":"bd6a8ee7-eea3-4ba5-893a-b1421214e141","endpoint":"83.168.107.170:27015","name":"[PL]🐦FableZone DarkRP LAST DANCE?┇discord.gg/fablezone","repairable":false}
{"id":"20da849e-bc52-4641-b820-092fcbee07de","endpoint":"66.51.99.59:27015","name":"Rambos sandbox RP & Anarchy   ▄︻デ╦═一━💥💥💥","repairable":false}
{"id":"e6dc6b0a-599b-46db-86c8-701127ad0327","endpoint":"212.22.93.60:27016","name":"MagicRP#3 ╽БＯＨＹＣ ５０００Ｐ╽ ПРОМОKOДЫ","repairable":false}
{"id":"3d396fb2-caaf-4fa7-ac59-f1ff26f5a2df","endpoint":"212.22.93.215:27015","name":"＞＞ GAMBITRP ╽ ПОДАРКИ ╽ ＦＲＥＥ ＶＩＰ","repairable":false}
{"id":"8f2a6624-a14f-4398-bbb4-d95a3e25610b","endpoint":"212.22.85.40:27015","name":"☢️ Русский Stalker-Online ╽ Сервер #1","repairable":false}
{"id":"219a3959-0c9c-4dee-a01e-372a5788231d","endpoint":"5.181.254.226:27073","name":"[GEBZE PRO] ︻デ═一 • ••/Rütbe /Level /Rank","repairable":false}
{"id":"23389928-4061-4ab6-ba5b-0e3cbea8d1de","endpoint":"5.181.254.226:27096","name":"OSMANGAZİ - R4 [PRO-PUB] ︻デ═一 •••","repairable":false}
{"id":"6f46d5fc-fb58-4dc6-8b7e-3d4b52430da9","endpoint":"107.181.155.158:27015","name":"𒊹GMOD.GG𒊹 ┇️ Atomic Sandbox Turkey","repairable":false}
{"id":"3a435f0b-1992-407e-a692-5e42ee80ab36","endpoint":"148.251.44.101:24727","name":"Venom │ DevServer","repairable":false}
{"id":"c0e2cb24-606a-4755-9f36-0046fb2c0cd9","endpoint":"216.201.78.155:27055","name":"❰Eclipse Gaming❱ ┃ DWURP┃ Open Beta ┃ Semi-Serious","repairable":false}
{"id":"7075adc7-b6c4-44c1-81ab-7cf2630829b1","endpoint":"31.187.156.220:7782","name":"OG Duelyard│128 Tick│Active Admins│Noob Friendly","repairable":false}
{"id":"ae86a7bd-44af-490a-82de-c620054b22a7","endpoint":"54.36.122.231:30001","name":"QuebecRoleplay.com │ Exclu │ Custom │ .gg/qcrp │ En dev","repairable":false}
{"id":"186bdf5f-07ae-4559-ac6c-18575dc0371b","endpoint":"82.26.157.101:27015","name":"[FR] Elipcee │ Factions • ACF • PvE • PvP • Build","repairable":false}
{"id":"b3f7132d-2fc9-49ed-83fa-72da4860c77c","endpoint":"2.56.204.132:10472","name":"ЧЁTKO B XЭД ︻デ═一✮ A.W.P 🎯 SGaming.RU","repairable":false}
{"id":"a91e4633-c201-4a30-97ba-beaa79ccd584","endpoint":"2.56.204.132:10072","name":"ЧЁTKO B XЭД ︻デ═一✮ A.W.P 🎯 SGaming.RU","repairable":false}
```

## Section failures

none
