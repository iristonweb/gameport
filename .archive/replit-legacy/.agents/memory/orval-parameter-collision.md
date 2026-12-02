---
name: Orval parameter schema collision
description: How GET path and query parameters can collide in generated API Zod exports.
---

For this workspace's Orval setup, a GET operation that has both path and query parameters can generate a Zod path-parameter schema and a TypeScript query-parameter type with the same `<OperationId>Params` export name. The `api-zod` barrel then fails with TS2308.

**Why:** Orval derives both names from the operation ID, and the API Zod package re-exports generated schemas and types together.

**How to apply:** When adding a GET endpoint, check the generated exports after codegen. If the operation triggers this collision, avoid the duplicate naming shape, such as by making the range a path parameter instead of a query parameter.
