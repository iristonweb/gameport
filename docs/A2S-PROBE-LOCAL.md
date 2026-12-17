# A2S probe - LOCAL machine

Generated: 2026-12-17T13:05:09.211Z
success 1 / 6

| target | type | endpoint | ok | ms | ping | players | max |
|---|---|---|---|---|---|---|---|
| Rustopia EU | rust | 176.118.33.7:28015 | false | 13093 | null | null | null |
| Rusty Moose EU Small | rust | 205.178.168.211:28010 | false | 12024 | null | null | null |
| Blackrock DayZ | dayz | 95.156.230.29:2302 | false | 12021 | null | null | null |
| KarmaKrew Krasna | dayz | 193.25.252.51:2402 | false | 12011 | null | null | null |
| Legacy Roleplay gmod | garrysmod | 95.135.1.16:27015 | false | 12134 | null | null | null |
| SoftRP gmod | garrysmod | 46.174.53.244:27016 | true | 336 | 107 | 127 | 127 |

## Errors

### Rustopia EU

```text
Error: Failed all 2 attempts
```

### Rusty Moose EU Small

```text
Error: Failed all 2 attempts
```

### Blackrock DayZ

```text
Error: Failed all 2 attempts
```

### KarmaKrew Krasna

```text
Error: Failed all 2 attempts
```

### Legacy Roleplay gmod

```text
Error: Failed all 2 attempts
```

## Next

Deploy, then call the Vercel probe with the same targets. If local OK and Vercel FAIL with timeout, UDP egress is blocked on Vercel and the poller must run on GitHub Actions.
