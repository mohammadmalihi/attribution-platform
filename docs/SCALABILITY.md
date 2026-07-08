# Scalability Review

## Current state (verified against the live dev database)

```
partition        size
events_202607    33 MB   (28,494 rows, mostly load-test traffic from this review)
events_202606    120 kB
events_202605    96 kB
```

Indexes on `events`: primary key `(event_id, timestamp)`, plus `(app_id, timestamp DESC)`, `(app_id, event_name, timestamp DESC)`, `(app_id, visitor_id)` — all defined on the partitioned parent, so every monthly partition inherits them automatically (Phase 3).

## Partitioning

Monthly range partitioning on `timestamp` is appropriate at current and near-term scale: it bounds index size per partition, lets old partitions be dropped or archived by simply `DETACH PARTITION` (near-instant, no table scan), and every query in the reporting API already filters by a time range, so the planner prunes to the relevant partition(s) automatically.

**Recommendation for higher volume**: switch to **daily** partitions once a single month regularly exceeds a few GB or a few hundred million rows — daily partitions keep autovacuum and index maintenance windows small, at the cost of more partition-management bookkeeping (already automated by the worker's `ensurePartition`). No action needed yet; the partition strategy is a config change, not a redesign, when that threshold is reached.

## Indexing

The four indexes above cover every access pattern actually used by the reporting API (per-app time range, per-app+event_name time range, per-app+visitor). No unused indexes were added speculatively. If a future report needs a new dimension (e.g. filtering by `marketing->>'utm_campaign'` directly instead of joining `attribution_results`), a **partial or expression index** on that JSONB path would be the next addition — not a redesign.

## Read replicas

Not needed yet: single-instance Postgres handled the collector's auth lookups, the reporting API's analytical queries, and the load test's write path simultaneously without contention in this review (see load test report). The natural point to introduce a **read replica** is when reporting queries (analytical, potentially slow) start measurably competing with the collector/worker's write path (ingestion, latency-sensitive) for I/O or connections.

When that point is reached:
- Point `reporting-api` and `antifraud`'s read-only queries at a streaming replica (`hot_standby`), keeping `collector`/`worker`/`attribution` on the primary for writes.
- `pg` (`node-postgres`) supports this today via two separate `Pool` instances and no application-logic changes — the read/write split is purely a config seam already present (`DATABASE_URL` per service).
- Accept replica lag (typically sub-second) as a trade-off: the reporting API already caches for up to 60s (Redis), which already tolerates more staleness than realistic replication lag.

## ClickHouse migration evaluation

The `events` table is the only one that grows without bound; every other table (`apps`, `app_keys`, `clicks`, `attribution_results`, `tracking_links`, rollups) stays small relative to it. This is exactly the shape ClickHouse is built for (columnar, append-only, analytical scans) and Postgres is not.

**When to migrate**: once `events` exceeds roughly 50–100M rows per month, or reporting query p95 latency (already tracked via `reporting_query_duration_seconds`, alertable via the `ReportingSlowQueries` Prometheus rule) stays elevated even after the rollup table is populated.

**Migration shape** (not yet implemented — a plan, matching Phase 3's original note):
1. Worker dual-writes each event batch to Postgres (operational path, unchanged) and to ClickHouse (via its native batch insert, which is cheap for the append-only `events` shape already used here).
2. `reporting-api`'s five report queries are re-pointed at ClickHouse one at a time behind the existing `runXReport` function signatures — call sites (`routes/reports.ts`) do not change, only the query implementation inside each `reports/*.ts` file.
3. Postgres keeps `apps`, `app_keys`, `clicks`, `attribution_results`, `tracking_links`, `consents`, `webhooks` — all small, all needing transactional guarantees ClickHouse doesn't provide.
4. `event_daily_rollup` becomes redundant once ClickHouse's own materialized views take over pre-aggregation, and can be retired.

This is intentionally **not implemented now** — introducing a second datastore before it's needed adds operational cost (a cluster to run, a dual-write consistency story, a second query language) with no present benefit. The design keeps the door open without walking through it early.

## Load test summary

See [LOAD_TEST_REPORT.md](./LOAD_TEST_REPORT.md) for the full methodology and numbers. Headline: a single collector process sustained **~1,430 requests/sec** with 0 errors before latency-based saturation, on a single dev machine with Postgres/Redis in Docker. The collector is stateless and horizontally scalable (Redis-backed rate limiting and idempotency already make this safe); the practical next lever for more throughput is **running more collector instances behind a load balancer**, not vertical tuning of one instance.
