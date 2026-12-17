# A2S probe - LOCAL, game port vs query port

Generated: 2026-12-17T13:12:40.809Z
success 2 / 8

| target | type | endpoint | ok | ms | ping | players | max |
|---|---|---|---|---|---|---|---|
| SoftRP gmod (known OK) | garrysmod | 46.174.53.244:27016 | true | 728 | 30 | 127 | 127 |
| Legacy gmod gameport | garrysmod | 95.135.1.16:27015 | false | 10122 | null | null | null |
| Blackrock DayZ QUERY 27016 | dayz | 95.156.230.29:27016 | false | 15039 | null | null | null |
| Blackrock DayZ game 2302 | dayz | 95.156.230.29:2302 | false | 10023 | null | null | null |
| KarmaKrew DayZ QUERY 27016 | dayz | 193.25.252.51:27016 | true | 150 | 72 | 8 | 90 |
| Rustopia QUERY 28016 | rust | 176.118.33.7:28016 | false | 10022 | null | null | null |
| Rustopia game 28015 | rust | 176.118.33.7:28015 | false | 10012 | null | null | null |
| RustyMoose QUERY 28011 | rust | 205.178.168.211:28011 | false | 10025 | null | null | null |

## Conclusion rule

If QUERY ports succeed where game ports fail, the poller must use COALESCE(query_port, port).

## Errors

### Legacy gmod gameport

```text
Error: Failed all 2 attempts
```

### Blackrock DayZ QUERY 27016

```text
Error: Failed all 3 attempts
```

### Blackrock DayZ game 2302

```text
Error: Failed all 2 attempts
```

### Rustopia QUERY 28016

```text
Error: Failed all 2 attempts
```

### Rustopia game 28015

```text
Error: Failed all 2 attempts
```

### RustyMoose QUERY 28011

```text
Error: Failed all 2 attempts
```

