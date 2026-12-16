# GAMEPORT REST API v1.1
Base path:
```text
/api/v1.1
```
## Principles
- Versioned API.
- JSON only.
- Cursor pagination.
- Zod-validated request/response contracts.
- Rate limit headers on mutating and heavy endpoints.
- HMAC-signed webhooks.
- API keys with scopes.
- Stable field names. Breaking changes only in v1.2.
## Error format
```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Некорректные данные",
    "requestId": "req_...",
    "details": {}
  }
}
```
## Endpoints
### Health
```http
GET /api/health
GET /api/v1.1/health
```
### Games
```http
GET /api/v1.1/games
GET /api/v1.1/games/{slug}
GET /api/v1.1/games/{slug}/servers
```
### Server catalog
```http
GET /api/v1.1/server/catalog
GET /api/v1.1/server/{id}
GET /api/v1.1/server/{id}/snapshot
GET /api/v1.1/server/{id}/history
POST /api/v1.1/server/{id}/vote
POST /api/v1.1/server/{id}/report
```
### Shop
```http
GET /api/v1.1/shop/packages
POST /api/v1.1/shop/orders
GET /api/v1.1/shop/orders/{id}
POST /api/v1.1/webhooks/payment
```
### User
```http
GET /api/v1.1/me
GET /api/v1.1/me/subscriptions
GET /api/v1.1/me/wallet
```
### OpenAPI
```http
GET /api/v1.1/openapi.json
```
## Catalog response contract
```ts
type ServerCatalogResponse = {
  data: ServerListItem[];
  meta: {
    total: number;
    nextCursor: string | null;
    fetchedAt: string;
    cacheVersion: string;
  };
};
type ServerListItem = {
  id: string;
  name: string;
  game: {
    id: string;
    slug: string;
    name: string;
  };
  address: string;
  port: number;
  status: 'online' | 'offline' | 'unknown';
  players: number;
  maxPlayers: number;
  map: string | null;
  mode: string | null;
  ping: number | null;
  wipe: string | null;
  votes: number;
  rating: number;
  isVip: boolean;
  logo: string | null;
  banner: string | null;
  connectUrl: string;
};
```
## Vote request contract
```ts
const voteSchema = z.object({
  serverId: z.string().min(1),
  fingerprint: z.string().min(8).max(128),
  timestamp: z.number().int(),
  signature: z.string().min(32).optional(),
  reason: z.string().max(280).optional(),
});
```
Server must:
- verify HMAC if signature is required;
- verify timestamp window;
- verify rate limit;
- verify daily vote limit;
- write audit.