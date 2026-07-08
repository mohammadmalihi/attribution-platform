# Reporting & Analytics API

Turns the stored events (Phase 3) and attribution results (Phase 4) into reports: conversions by dimension, retention, funnels, cohorts, and LTV/ROAS.

Base URL (local dev): `http://localhost:4004`

## Why REST (not GraphQL)

REST, to stay consistent with the collector and attribution services (no new stack, no schema/resolver layer to maintain) and because every report here is naturally REST-shaped: a time range, a set of group-by dimensions, and pagination all map cleanly onto query parameters. GraphQL's main advantage — letting the client shape the response — doesn't pay for itself against five fixed report types with well-known shapes.

## Authentication & per-app access control

Every request needs an **App Key** in `X-API-Key` or `Authorization: Bearer <key>`. Unlike the collector/attribution services (which check an env-configured map), the reporting API resolves the key against the **`app_keys` Postgres table** seeded in Phase 3 (`app_key -> app_id`, `revoked_at` for key rotation). The resolved `app_id` scopes every query — a customer's key can only ever produce rows for their own `app_id`; there is no way to request another app's data. Unauthenticated or unknown/revoked keys get `401`.

## Endpoints

All report endpoints accept `from` / `to` (ISO-8601, default: last 30 days) except where noted.

### `GET /v1/reports/conversions`

Events/conversions by dimension.

| Param               | Notes                                                                            |
| ------------------- | -------------------------------------------------------------------------------- |
| `group_by`          | comma-separated subset of `source,medium,campaign,event_name` (default `source`) |
| `event_names`       | comma-separated filter, e.g. `signup,purchase`                                   |
| `page`, `page_size` | pagination (default 50, max 500)                                                 |

```json
{
  "rows": [
    { "source": "google", "medium": null, "campaign": null, "event_name": null, "count": 6 }
  ],
  "total": 3,
  "page": 1,
  "page_size": 50
}
```

### `GET /v1/reports/retention`

Day 1 / 7 / 30 retention. `group_by=none` collapses into a single ungrouped row; default groups by source. A visitor is "retained" on window _N_ if they have any event on exactly `signup_day + N`.

```json
{
  "windows": [1, 7, 30],
  "rows": [
    {
      "source": "google",
      "cohort_size": 5,
      "retained": { "1": 3, "7": 2, "30": 0 },
      "retention_rate": { "1": 0.6, "7": 0.4, "30": 0 }
    }
  ]
}
```

### `POST /v1/reports/funnel`

Configurable, arbitrary-length ordered funnel.

```json
{ "steps": ["page_view", "signup", "purchase"], "from": "2026-06-01T00:00:00Z" }
```

Each step only counts visitors who completed the previous step **strictly earlier** (sequential, not just "did this event at some point").

```json
{
  "steps": [
    {
      "event_name": "page_view",
      "count": 11,
      "conversion_rate_from_start": 1,
      "conversion_rate_from_previous": 1
    },
    {
      "event_name": "signup",
      "count": 5,
      "conversion_rate_from_start": 0.4545,
      "conversion_rate_from_previous": 0.4545
    },
    {
      "event_name": "purchase",
      "count": 2,
      "conversion_rate_from_start": 0.1818,
      "conversion_rate_from_previous": 0.4
    }
  ]
}
```

### `GET /v1/reports/cohorts`

Weekly acquisition cohorts (grouped by each visitor's first-ever event week) with return-activity over `periods` subsequent weeks (default 4, max 12).

```json
{
  "unit": "week",
  "rows": [
    {
      "cohort_start": "2026-06-15T00:00:00.000Z",
      "cohort_size": 5,
      "periods": [
        { "offset": 0, "count": 5, "retention_rate": 1 },
        { "offset": 1, "count": 3, "retention_rate": 0.6 }
      ]
    }
  ]
}
```

### `GET /v1/reports/ltv`

Basic LTV and ROAS. `group_by=source|campaign` (default `source`). LTV = revenue / distinct paying visitors. ROAS = revenue / spend, read from the `campaign_spend` table (`spend: null` / `roas: null` when no spend row exists for that campaign/period).

```json
{
  "group_by": "campaign",
  "rows": [
    {
      "key": "summer_sale",
      "revenue": 79.99,
      "customers": 1,
      "ltv": 79.99,
      "spend": 500,
      "roas": 0.16
    }
  ]
}
```

### `GET /healthz`, `GET /metrics`, `GET /docs`

Health, Prometheus metrics, and interactive Swagger UI (Authorize button takes the App Key).

## Caching & query cost control

- **Redis cache**: every report result is cached under `report:{name}:{appId}:{stable-hash-of-params}` for `REPORT_CACHE_TTL_SECONDS` (default 60s). Identical requests within the window are served from cache.
- **Pre-aggregated rollups**: `event_daily_rollup` (app_id, day, event_name, source, medium, campaign, event_count, revenue_sum) is populated by `pnpm --filter @attribution/reporting rollup` (idempotent upsert). The **conversions report automatically reads from the rollup table whenever the whole requested range is in the past** (all days closed), and falls back to a live query over `events` otherwise — so a dashboard scanning months of history doesn't have to scan the raw partitioned `events` table every time, while "today so far" is always live and accurate.
- The other four reports currently query `events`/`attribution_results` live; they are the natural next candidates for rollups if volume grows (retention/cohorts by pre-computed daily activity, funnel by pre-computed step-completion tables).

## Run it

```bash
pnpm run infra:up
pnpm --filter @attribution/worker db:migrate
cp services/reporting/.env.example services/reporting/.env
pnpm --filter @attribution/reporting dev        # :4004
pnpm --filter @attribution/reporting rollup      # optional: populate rollups for closed days
```

## Seeding demo data and correctness

```bash
pnpm --filter @attribution/reporting demo
```

Seeds a deterministic dataset directly into Postgres (two acquisition sources, a signup→purchase funnel, campaign spend) and prints all five reports computed against it — this is also how correctness was hand-verified end to end. `pnpm --filter @attribution/reporting test` runs 16 automated tests asserting exact expected counts/rates against known seed data for every report type, plus HTTP-level auth and per-app isolation tests.

## Real request/response examples

Against the data already produced by earlier phases (plus the demo seed above):

```bash
curl -s http://localhost:4004/healthz
# {"status":"ok","service":"reporting","timestamp":"...","dependencies":{"redis":{"ok":true},"postgres":{"ok":true}}}

curl -s "http://localhost:4004/v1/reports/conversions?group_by=source" -H 'x-api-key: dev-key-123'
# {"rows":[{"source":"organic",...,"count":20},{"source":"newsletter",...,"count":6},{"source":"google",...,"count":6}],"total":3,"page":1,"page_size":50}

curl -s "http://localhost:4004/v1/reports/retention" -H 'x-api-key: dev-key-123'
# {"windows":[1,7,30],"rows":[{"source":"google","cohort_size":5,"retained":{"1":3,"7":2,"30":0},...}]}

curl -s "http://localhost:4004/v1/reports/conversions"
# HTTP 401 (no app key)
```
