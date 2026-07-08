# Collector API

The collector is the ingestion gateway — the highest-traffic service. It authenticates the caller, validates each event against the [event contract](./EVENT_CONTRACT.md), enriches it with server-side data, and pushes it onto a BullMQ queue. It does **no** heavy processing; the worker (Phase 3) drains the queue.

Base URL (local dev): `http://localhost:4001`

## Authentication

Every ingestion call needs an **App Key**.

- `POST /v1/events`: send the key in `X-API-Key: <key>` or `Authorization: Bearer <key>`.
- `GET /v1/pixel`: send the key as the `k` query parameter.

The key maps to an `app_id`. The collector **overrides** `event.app_id` with the key's `app_id`, so a client cannot spoof another app. Unknown/missing keys → `401` on `/v1/events`; the pixel always returns the GIF but only enqueues when authenticated.

App keys are configured for Phase 2 via the `APP_KEYS` env var (`key:app_id,key2:app_id2`); the default dev key is `dev-key-123:app_demo`. Phase 3 moves key storage into the `app_keys` Postgres table.

## Endpoints

### `POST /v1/events`

Accepts a single event, an array of events, or `{ "events": [...] }`.

- Content-Type: `application/json`
- Body limit: `BODY_LIMIT_BYTES` (default 256 KiB) → `413` if exceeded.
- Batch limit: `MAX_BATCH_SIZE` (default 50) → `413` if exceeded.

Response `202 Accepted` (or `400` for a single invalid event):

```json
{
  "accepted": 1,
  "duplicate": 0,
  "rejected": 0,
  "results": [{ "outcome": "accepted", "queue": "events.conversion", "event_id": "..." }]
}
```

| Outcome     | Meaning                                                                                      |
| ----------- | -------------------------------------------------------------------------------------------- |
| `accepted`  | Validated, enriched, enqueued.                                                               |
| `duplicate` | `event_id` already seen within the idempotency window; not re-enqueued.                      |
| `rejected`  | Failed validation, or was an `attribution_result` (engine-only). `error` carries the reason. |

Status codes: `202` accepted/mixed · `400` single invalid event or empty body · `401` bad key · `413` body/batch too large · `429` rate limited · `503` backpressure (queue overloaded; includes `Retry-After`).

### `GET /v1/pixel`

A 1×1 transparent GIF beacon for contexts where a JS `POST` is not possible (e.g. email opens, `<img>` fallback). Always returns `200` with `Content-Type: image/gif` and no-store cache headers, so it never breaks the host page.

Query params: `k` (app key, required), `e` (event_name, default `page_view`), `vid` (visitor_id), `sid` (session_id), `eid` (event_id), `url`, `path`, `ref`, `title`, and the UTM params + `click_id`. Missing ids are generated server-side.

### `GET /healthz`

`200` with `{ status: "ok", dependencies: { redis: { ok } } }`, `503` when Redis is unreachable.

### `GET /metrics`

Prometheus exposition. Key series:

- `collector_events_received_total{event_name,result}` — `result` ∈ accepted/duplicate/rejected.
- `collector_queue_enqueued_total{queue}`
- `collector_request_duration_seconds{method,route,status}` (histogram)
- `collector_batch_size` (histogram) · `collector_errors_total{type}` · default process metrics.

## Enrichment

Before enqueue the collector adds, without re-validating (the contract uses `passthrough`):

- `received_at` — server receive time (UTC).
- `client.user_agent` / `client.geo` — filled from the request if the client omitted them.
- `enrichment` — `{ ip, collector_version, user_agent_parsed: { browser, os, device }, geo: { country, region, city } }`. Geo is resolved from IP via an offline `geoip-lite` lookup.

## Resilience

- **Rate limiting** — Redis-backed (`@fastify/rate-limit`), keyed by app key (falls back to IP). `RATE_LIMIT_MAX` per `RATE_LIMIT_WINDOW` (default 1000/min) → `429`.
- **Idempotency** — a Redis `SET NX` on `idemp:{app_id}:{event_id}` (TTL `IDEMPOTENCY_TTL_SECONDS`, default 24h) drops duplicates at the edge; the BullMQ `jobId = event_id` is a second safety net.
- **Payload limits** — body and batch caps above.
- **CORS** — reflective origin, methods `GET/POST/OPTIONS`, headers `content-type, x-api-key, authorization`, no credentials.
- **Backpressure** — total waiting jobs are sampled (~1s cache); above `MAX_QUEUE_DEPTH` the collector returns `503` + `Retry-After` instead of accepting more.

## Queue design

BullMQ, prefix `attribution` (`QUEUE_PREFIX`). Events are split by value so they can scale and be retained independently:

| Queue               | Events                               | Rationale                                 |
| ------------------- | ------------------------------------ | ----------------------------------------- |
| `events.standard`   | `page_view`, `session_start`         | High volume, low individual value.        |
| `events.conversion` | `signup`, `purchase`, `custom_event` | Conversions; prioritized for attribution. |

`attribution_result` is produced by the attribution engine, not ingested here, so it is rejected.

- **Job name** = `event_name`; **Job id** = `event_id` (queue-level dedup).
- **Retry**: `attempts: 5`, exponential backoff from 1s.
- **Retention**: completed removed after 1h / 10k jobs; failed kept 7 days for inspection (feeds the DLQ work in Phase 3).

## Run it

```bash
pnpm run infra:up
cp services/collector/.env.example services/collector/.env
pnpm --filter @attribution/collector dev
```

## Sample: send an event and inspect the queue

```bash
EID=$(node -e "console.log(crypto.randomUUID())")

curl -s -X POST http://localhost:4001/v1/events \
  -H 'content-type: application/json' \
  -H 'x-api-key: dev-key-123' \
  -d "{\"schema_version\":1,\"event_id\":\"$EID\",\"event_name\":\"signup\",
       \"visitor_id\":\"v_demo\",\"session_id\":\"s_demo\",\"user_id\":\"u_demo\",
       \"timestamp\":\"2026-06-30T13:00:00.000Z\",\"sdk_version\":\"web-1.0.0\",
       \"page\":{\"url\":\"https://ex.com/signup\",\"path\":\"/signup\"},
       \"properties\":{\"method\":\"email\"}}"

pnpm --filter @attribution/collector queue:peek
```

`queue:peek` prints job counts per queue and the most recent jobs. You can also browse Redis keys (`attribution:events.conversion:*`) directly in Adminer's sibling tools or `redis-cli`.
