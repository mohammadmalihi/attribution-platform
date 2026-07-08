# Processing Pipeline & Storage

The storage worker drains the ingestion queues and writes events to PostgreSQL. It is the missing middle of the pipeline: the collector (Phase 2) produces queue jobs, and this worker persists them so reporting (Phase 6) can query them.

```
collector → events.standard ┐
            events.conversion ┴→ [ storage worker ] → Postgres (events)
                                          └→ attribution.conversions → attribution engine
```

## Migration tool: node-pg-migrate

Chosen over Prisma Migrate and Knex:

- **Raw SQL, no ORM.** The rest of the platform uses the `pg` driver with hand-written SQL; node-pg-migrate keeps that model (migrations are `pgm.sql(...)`), so there is no second source of truth, no generated client, and no schema DSL to learn.
- **Partitioning support.** Declarative partitioned tables and `CREATE TABLE ... PARTITION OF` are plain SQL — Prisma's schema language does not model Postgres range partitioning cleanly.
- **Lightweight & versioned.** Timestamped migration files, an applied-migrations table (`pgmigrations`), and reversible `up`/`down`. Migrations live in `services/worker/migrations/*.cjs`.

Run: `pnpm --filter @attribution/worker db:migrate` (and `db:migrate:down` to roll back one).

## Schema

### `events` (partitioned)

Range-partitioned by `timestamp` (monthly), tuned for high insert volume and analytical reads.

| Column                                                        | Notes                                                    |
| ------------------------------------------------------------- | -------------------------------------------------------- |
| `event_id`, `timestamp`                                       | Composite primary key (partition key must be in the PK). |
| `app_id`, `event_name`, `visitor_id`, `user_id`, `session_id` | Core dimensions.                                         |
| `received_at`, `sdk_version`, `schema_version`                | Provenance.                                              |
| `page`, `client`, `marketing`, `enrichment`, `properties`     | `jsonb` — the structured sub-objects.                    |
| `payload`                                                     | `jsonb` — the full original event, so nothing is lost.   |
| `inserted_at`                                                 | Write time.                                              |

Indexes: `(app_id, timestamp DESC)`, `(app_id, event_name, timestamp DESC)`, `(app_id, visitor_id)`. Indexes on the partitioned parent propagate to every partition.

**Partitions are auto-provisioned.** Before each batch the worker runs `CREATE TABLE IF NOT EXISTS events_YYYYMM PARTITION OF events FOR VALUES FROM (month_start) TO (next_month)` for the months present in the batch (cached in memory so it runs once per month). No cron needed for partition creation.

### Operational tables

- `apps` (`app_id`, `name`), `app_keys` (`app_key` → `app_id`, `label`, `revoked_at`), `settings` (`app_id`, `key`, `value jsonb`).
- Seeded with `app_demo` + `dev-key-123` to match the collector's dev key. (The collector still resolves keys from its `APP_KEYS` env for now; moving key lookup to this table is a later step.)

### Where ClickHouse fits later

The `events` table is the one that grows without bound. For very high analytical volume it is the natural candidate to move to **ClickHouse** (columnar, built for append-only event analytics). The design keeps that migration open: events are append-only, carry a self-contained `payload`, and are partitioned by time — reporting reads through a query layer that could be repointed to ClickHouse while Postgres remains the operational store. **Postgres is the store for now.**

## The worker/consumer

- **Consumes** `events.standard` and `events.conversion` (one BullMQ `Worker` per queue, each with its own Redis connection).
- **Micro-batches** for throughput: each job's event is buffered and flushed as a single multi-row `INSERT` when the buffer hits `BATCH_MAX_SIZE` (default 100) or `BATCH_INTERVAL_MS` (default 200 ms). A job only completes after its batch is committed — **at-least-once** semantics.
- **Dedup**: `INSERT ... ON CONFLICT (event_id, "timestamp") DO NOTHING`, so redelivered jobs never double-insert.
- **Fan-out**: after storing, conversion events (`signup`, `purchase`, `custom_event`) are forwarded to `attribution.conversions` (jobId = `event_id`, idempotent) for the attribution engine. This makes the storage worker the single consumer of the ingestion queues, so it no longer competes with attribution.

## Error handling & observability

- **Dead-letter queue**: events that fail schema validation are pushed to `events.dead` (with the validation issues) and acked, so a poison message never blocks or infinitely retries.
- **Retry with backoff**: transient DB failures reject the job; BullMQ retries with backoff, and exhausted jobs land in BullMQ's `failed` set for inspection.
- **Metrics** (`GET /metrics` on `:4003`): `worker_events_processed_total{outcome}`, `worker_events_stored_total`, `worker_conversions_forwarded_total`, `worker_dead_letter_total`, `worker_batch_size`, `worker_insert_duration_seconds`, and `worker_queue_lag{queue}` (throughput + lag).

## Sample query (counts in a time range)

```bash
pnpm --filter @attribution/worker counts app_demo 2026-06-01T00:00:00Z 2026-08-01T00:00:00Z
```

Runs:

```sql
SELECT event_name, count(*)::int AS count
FROM events
WHERE app_id = $1 AND "timestamp" >= $2 AND "timestamp" < $3
GROUP BY event_name
ORDER BY count DESC;
```

## How a sent event becomes queryable

```bash
pnpm run infra:up
pnpm --filter @attribution/worker db:migrate
pnpm --filter @attribution/collector dev     # :4001
pnpm --filter @attribution/worker dev        # :4003

curl -X POST http://localhost:4001/v1/events -H 'content-type: application/json' \
  -H 'x-api-key: dev-key-123' \
  -d '{"schema_version":1,"event_id":"11111111-1111-4111-8111-111111111111","event_name":"page_view","visitor_id":"v1","session_id":"s1","timestamp":"2026-07-01T10:00:00.000Z","sdk_version":"web-1.0.0","page":{"url":"https://ex.com/","path":"/"}}'
```

The collector validates + enriches + enqueues → the worker drains, auto-creates the `events_202607` partition, and inserts the row. Confirm:

```sql
SELECT event_id, app_id, event_name, "timestamp" FROM events
WHERE event_id = '11111111-1111-4111-8111-111111111111';
```
