# Attribution Engine (Web)

The attribution engine answers the core question: **where did this conversion come from?** It records ad/marketing clicks via tracking links, then matches each conversion (`signup`, `purchase`) back to the best click and writes an `attribution_result`.

Base URL (local dev): `http://localhost:4002`

## Two entry points, one core

The matching logic (`processConversion` → `attributeConversion`) is transport-agnostic and reached two ways:

1. **Async** — a BullMQ worker consumes the `events.conversion` queue produced by the collector (Phase 2). This is the production path: SDK → collector → queue → attribution.
2. **Sync** — `POST /v1/attribute` runs attribution inline and returns the result. Useful for server-to-server conversions and for deterministic testing/demos.

> Phase note: Phase 3 (storage worker) was not built yet. Until it lands, the attribution worker is the consumer of `events.conversion`. When Phase 3 arrives, the storage worker becomes the queue consumer and forwards conversions to the engine; `CONVERSION_QUEUE` is configurable for exactly this repointing.

## Tracking-link system

### `POST /v1/links` (app key required)

```json
{ "destination_url": "https://shop.example.com/pricing", "source": "google", "medium": "cpc", "campaign": "summer_sale", "content": "banner_a" }
```

Returns the link and its shareable click URL:

```json
{ "link_id": "...", "url": "http://localhost:4002/v1/click/<link_id>", "source": "google", ... }
```

### `GET /v1/click/:link_id` (public)

On click the engine:

1. Generates a `click_id`.
2. Reads the first-party visitor cookie (`_apv`) if present; otherwise issues a new `visitor_id`.
3. Captures `ip`, `user_agent`, parsed `device/browser/os`, `referrer`, landing URL, and a `fingerprint = sha256(ip|ua)`.
4. Stores the click in **Postgres** (durable) and **Redis** (with TTL = attribution window) for fast lookup.
5. Sets first-party cookies `_apv` (visitor) and `_apc` (click).
6. `302`-redirects to the destination with `click_id` + UTM params appended, so the landing-page SDK can capture them.

## Click data structure

`click_id`, `app_id`, `link_id`, `source/medium/campaign/content`, `landing_url`, `referrer`, `ip`, `user_agent`, `device/browser/os`, `fingerprint`, `visitor_id`, `created_at`. Stored in the `clicks` table (indexed on `(app_id, visitor_id, created_at)`, `(app_id, fingerprint, created_at)`, `(app_id, created_at)`).

## Matching engine

For each conversion, methods are tried in priority order, all bounded by a configurable window:

1. **Deterministic — by `click_id`.** If the conversion carries `marketing.click_id` (propagated through the URL → SDK), look up that exact click within the attribution window. The most reliable web method.
2. **Deterministic — by `visitor_id`.** The first-party cookie issued at click time gives the conversion the same `visitor_id`; find that visitor's qualifying click (last-touch = most recent).
3. **Probabilistic — by fingerprint.** Fallback combining `ip + user_agent` (extensible to screen/browser characteristics) within a shorter fingerprint window, for cross-context cases where cookies/click_id are unavailable.
4. **No match → `organic` or `direct`.** `organic` when there is an external referrer (e.g. a search engine); `direct` otherwise. `method = none`.

Windows and priority are configurable: `ATTRIBUTION_WINDOW_HOURS` (deterministic, default 168h / 7d), `FINGERPRINT_WINDOW_HOURS` (default 24h). Deterministic always outranks probabilistic.

## Attribution model

Default is **last-touch** (`ATTRIBUTION_MODEL=last_touch`): among qualifying clicks, the most recent wins. The model is a single parameter on the matcher — `first_touch` is already supported (earliest click), and the structure (candidate selection + ordering) is built to extend to `linear` / `position_based` multi-touch later without touching the matching methods.

## Result

The engine builds a contract-valid `attribution_result` event (validated by `@attribution/event-schema`) and stores it in `attribution_results` (unique on `conversion_event_id`, so re-processing is idempotent). The stored row records `result`, `method`, `model`, the matched `click_id`, and the source/medium/campaign/content — including `organic`/`direct` when there is no match.

## Endpoints summary

| Method & path           | Auth     | Purpose |
| ----------------------- | -------- | ------- |
| `POST /v1/links`        | app key  | Create a tracking link. |
| `GET /v1/click/:id`     | public   | Record a click, set cookies, redirect. |
| `POST /v1/attribute`    | app key  | Attribute a conversion synchronously (S2S). |
| `GET /healthz`          | —        | Postgres + Redis status. |
| `GET /metrics`          | —        | Prometheus metrics. |

Metrics: `attribution_results_total{result,method}`, `attribution_clicks_total`, `attribution_links_total`, `attribution_request_duration_seconds`.

## Run it

```bash
pnpm run infra:up
cp services/attribution/.env.example services/attribution/.env
pnpm --filter @attribution/attribution db:migrate
pnpm --filter @attribution/attribution dev      # http :4002 + queue worker
```

## Full scenario

```bash
pnpm --filter @attribution/attribution scenario
```

Runs click → conversion → attribution end to end and prints the stored result. Example output:

```
redirect -> https://shop.example.com/pricing?click_id=...&utm_source=google&utm_medium=cpc&utm_campaign=summer_sale
attribution_result.attribution: {"result":"matched","method":"deterministic","model":"last_touch","click_id":"...","source":"google","campaign":"summer_sale",...}
```
