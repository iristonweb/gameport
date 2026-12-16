# GAMEPORT Monitoring Architecture
## Rule
Vercel is not the primary A2S poller.
## Topology
```text
Vercel Next.js UI/API
        |
        v
Neon PostgreSQL
        ^
        |
Separate Poller Service
Fly.io / Railway / VPS / Docker
        |
        v
gamedig A2S
RCON optional
Steam connect
```
## Poller cycle
For each server:
1. A2S query:
   - name;
   - map;
   - players;
   - maxPlayers;
   - botCount;
   - tags;
   - version.
2. Ping measurement.
3. Uptime check.
4. Wipe detection:
   - map change;
   - player reset;
   - RCON wipe audit;
   - external wipe schedule.
5. Snapshot write.
6. Activity score recalculation.
7. Publish to API/UI.
## Frequency
```text
TOP servers: every 60 seconds
ACTIVE servers: every 2-5 minutes
INACTIVE servers: every 15-30 minutes
OFFLINE retry: exponential backoff
```
## Anti-fake
Mark server as `suspected_fake_online` when:
- players jump unnaturally;
- ping is absent;
- map never changes;
- uptime pattern is suspicious;
- bot count is abnormally high;
- vote velocity is anomalous.