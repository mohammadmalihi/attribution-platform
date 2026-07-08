# Phased Build Prompts — Web Attribution & Analytics Platform (Metrix-like)

This file contains 10 self-contained prompts. Each prompt covers one full **phase** of the project.
Copy the text inside a `BEGIN PROMPT … END PROMPT` block and send it to me as a new message to execute that phase.
Phases are sequential; follow the order unless noted.

**Stack decisions for this build:**

- Backend: **Node.js** (TypeScript) for all services.
- Primary database: **PostgreSQL**. Redis for cache, rate limiting, and the job queue (BullMQ).
- Targets: **web apps only** — a single browser **JavaScript SDK**. No mobile SDKs (no Android/iOS, no SKAdNetwork).
- Frontend dashboard: React/Next.js + TypeScript.
- Infra: Docker / docker-compose for local dev; Kubernetes manifests later.

**Shared rules repeated in every prompt:**

- Explanations in English, code and filenames in English.
- **No comments anywhere in code** (no inline, no block, no docstrings).
- Before starting, ask me if anything is ambiguous; otherwise proceed with reasonable assumptions and state them clearly.
- Every phase must produce **real files**, be tested/validated, and end with a file list + how to run.

---

## Phase 0 — Project Foundation & Dev Environment

### BEGIN PROMPT

You are building a web attribution + analytics + automation platform (a Metrix-like product) for **web apps only**. This is phase 0: scaffold the whole project and the local dev environment.

Fixed rules: explain in English, write code in English, **no comments anywhere in code**, produce real files, and end with how to run.

Stack: Node.js + TypeScript for all services, PostgreSQL as the primary database, Redis for cache/queue (BullMQ), React/Next.js for the dashboard, Docker for local dev.

Tasks for this phase:

1. Design a monorepo structure with clear folders: `services/` (backend services), `sdk-web/` (browser SDK), `dashboard/` (frontend), `infra/` (docker + config), `docs/` (internal docs), `packages/` (shared TypeScript libs, e.g. event schema).
2. Choose and set up the monorepo tooling (pnpm workspaces or npm workspaces — pick one and justify briefly). Add shared TypeScript config, ESLint, and Prettier.
3. Create a `docker-compose.yml` for local dev that brings up: PostgreSQL, Redis, and a lightweight DB admin UI. Document env vars in `.env.example`.
4. Build a sample `health` service (Node/TypeScript, Fastify or Express — pick one and justify) that connects to Postgres and Redis and exposes `GET /healthz` returning connection status of both.
5. Add convenience scripts (`make up`, `make down`, `make logs`, or npm scripts) and a root `README.md` describing the high-level architecture, how to start the environment, and the phase roadmap.

Expected output: folder structure, runnable docker-compose, a health service that actually starts, and the README. End with exact run commands and a short "how do I know it works" checklist.

### END PROMPT

---

## Phase 1 — Event Data Model & Contract

### BEGIN PROMPT

Continuing the web attribution platform (phase 1). The monorepo and dev environment from phase 0 are ready. In this phase, define the "shared data language" of the whole system — everything starts with an event.

Fixed rules: explain in English, code in English, **no comments in code**, real files, end with usage notes.

Tasks:

1. Define a formal schema for event types (use JSON Schema with TypeScript types derived from it, or Zod — pick one and justify). Minimum events: `page_view`, `session_start`, `signup`, `custom_event`, `purchase`, `attribution_result`.
2. Define the standard fields on every event: `event_id`, `event_name`, `app_id`, `visitor_id` (anonymous), `user_id` (known/logged-in), `session_id`, `timestamp` (UTC), `sdk_version`, a `page` object (URL, referrer, path, title), a `client` object (user agent, language, screen, timezone, geo), a `marketing` object (UTM params, click_id), and a free-form `properties` object.
3. Define validation rules: required fields, formats, `properties` size limit, and a schema versioning policy for forward compatibility.
4. Clarify identity: difference between `visitor_id` and `user_id`, how each is generated/persisted, identity stitching when an anonymous visitor logs in, and idempotency via a unique `event_id`.
5. Build a small shared TypeScript package in `packages/` that serializes/deserializes and validates these events, with unit tests.

Expected output: schema files, a short "Event Contract" doc in `docs/`, and the validation package with tests. End with a few valid and invalid example events.

### END PROMPT

---

## Phase 2 — Collector / Ingestion API

### BEGIN PROMPT

Continuing the project (phase 2). The event contract and validation package from phase 1 are ready. Now build the data ingestion gateway — the highest-traffic part of the system.

Fixed rules: explain in English, code in English, **no comments in code**, real files, tested.

Tasks:

1. Build a `collector` service (Node.js + TypeScript) exposing ingestion endpoints: `POST /v1/events` (single and batch). Also expose a tiny tracking pixel/beacon endpoint (`GET /v1/pixel`) for cases where JS POST is not possible.
2. Keep the service lightweight: authenticate with an App Key, fast event validation (using the phase 1 package), basic enrichment (server receive time, IP, parsed user agent, geo from IP), then push the event onto the Redis/BullMQ queue and respond immediately with 200/202. No heavy processing here.
3. Resilience: rate limiting with Redis, payload size limits, idempotency on `event_id`, CORS handling for browser clients, and backpressure if the queue is slow.
4. Error handling and observability: structured logging, Prometheus metrics (event count, latency, errors), and a health endpoint.
5. Design the queue topics/queues (naming, separation of event types, retry/retention policy in BullMQ).

Expected output: a runnable collector service, unit tests plus an integration test that follows an event into the queue, and a short API doc. End with a sample `curl` to send an event and how to inspect it in the queue.

### END PROMPT

---

## Phase 3 — Processing Pipeline & Storage

### BEGIN PROMPT

Continuing the project (phase 3). Events flow into the Redis/BullMQ queue from phase 2. Now build the consumer and the storage layer in PostgreSQL.

Fixed rules: explain in English, code in English, **no comments in code**, real files, tested.

Tasks:

1. Design and build the storage schema in PostgreSQL:
   - A partitioned `events` table (partition by time, e.g. monthly/daily) tuned for high insert volume and analytical reads, with appropriate indexes (app_id, event_name, timestamp).
   - Operational tables: `apps`, `app_keys`, settings. Manage schema with a migration tool (e.g. Knex, Prisma Migrate, or node-pg-migrate — pick one and justify).
   - Note clearly where ClickHouse would later replace Postgres for very large analytical volume, but keep Postgres as the store for now.
2. Build a `worker`/`consumer` service that reads from the queue, writes events in batches to Postgres with at-least-once semantics and dedup on `event_id` (e.g. `INSERT ... ON CONFLICT DO NOTHING`).
3. Error handling: dead-letter queue for malformed events, retry with backoff, and consumer metrics (lag, throughput).
4. Write a sample query that returns counts of events in a time range to prove the path end to end.

Expected output: SQL/migrations, a runnable consumer service, and an integration test that follows an event from collector to Postgres. End with how a sent event becomes queryable in Postgres.

### END PROMPT

---

## Phase 4 — Attribution Engine (Web)

### BEGIN PROMPT

Continuing the project (phase 4). This is the most important phase: the web attribution engine. Events are ingested, processed, and stored. Now we determine the source of each conversion.

Fixed rules: explain in English, code in English, **no comments in code**, real files, tested.

Tasks:

1. Build a tracking-link system: create links with campaign/source/medium/content parameters (UTM-compatible), a click endpoint that records click data and issues/sets a first-party identifier, and click storage in Postgres/Redis with TTL.
2. Click data structure: `click_id`, `app_id`, campaign/source/medium/content, landing URL, referrer, IP, user agent, device/browser info, and `timestamp`.
3. Implement the matching engine for **web**:
   - Deterministic matching via first-party cookie / `visitor_id` and `click_id` carried through the URL (UTM + click_id) — the primary, reliable web method.
   - Probabilistic (fingerprint) fallback combining IP + user agent + browser/screen characteristics within a configurable window, for cross-context cases.
   - Manage the attribution window (configurable) and method priority.
4. When a conversion event arrives (e.g. `signup` or `purchase`), the engine attaches it to the best matching click, produces an `attribution_result` event, and stores it (including `organic`/`direct` when there is no match).
5. Default attribution model is Last-Touch; keep the architecture open for first-touch and multi-touch later.

Expected output: an attribution service, the tracking-link system, and tests covering deterministic / probabilistic / organic scenarios. End by actually running a full "click → conversion → attribution result" scenario.

### END PROMPT

---

## Phase 5 — Web JavaScript SDK

### BEGIN PROMPT

Continuing the project (phase 5). The backend is ready through attribution. Now build the browser JavaScript SDK so the real end-to-end loop works. (Web apps only — this is the single client SDK; no mobile.)

Fixed rules: explain in English, code in English, **no comments in code**, real files, tested.

Tasks:

1. Build a browser SDK in TypeScript with a small API: `init(appKey, options)`, `track(eventName, properties)`, `trackPageView()`, `identify(userId, traits)`, and automatic session + page_view handling. Ship it as both an npm package and a `<script>` snippet (loader + async queue, like common analytics tags).
2. On first load: generate/persist a first-party `visitor_id` (cookie + localStorage fallback), automatically capture UTM params and `click_id` from the URL, collect page and client info, and send `page_view`/`session_start`.
3. Quality principles: non-blocking (use `navigator.sendBeacon` / async fetch), an offline/in-memory queue with batched sending and retry with backoff, dedup via `event_id`, and respect for Do-Not-Track / consent flags.
4. Privacy & security: HTTPS only, App Key auth, configurable cookie domain, and a consent gate so tracking can be disabled until the user agrees.
5. Identity stitching: when `identify()` is called, link the anonymous `visitor_id` to the `user_id` so prior events are associated.
6. Build a sample web app (a small static site or Next.js page) that integrates the SDK and sends events to the local backend.

Expected output: the SDK package, the snippet loader, the sample app, and tests. End by showing that loading the sample page produces a `page_view`, and that a tracked-link visit followed by a `signup` shows up as an attribution result in Postgres.

### END PROMPT

---

## Phase 6 — Reporting & Analytics API

### BEGIN PROMPT

Continuing the project (phase 6). Real data is accumulating. Now turn it into reports.

Fixed rules: explain in English, code in English, **no comments in code**, real files, tested.

Tasks:

1. Build a `reporting-api` service (Node.js + TypeScript) that queries Postgres and provides:
   - Conversions/events by source/campaign/medium over a time range.
   - Retention (day 1, 7, 30) by source.
   - Configurable funnel (arbitrary steps, e.g. page_view → signup → purchase).
   - Cohort analysis.
   - Basic LTV / ROAS metrics.
2. Clean API design (REST or GraphQL — pick one and justify) with time filters, group-by dimensions, and pagination.
3. Cache frequent results in Redis and control query cost (consider pre-aggregated rollup tables in Postgres for heavy reports).
4. Authentication and per-app access control (each customer sees only their own data).
5. Tests that verify the correctness of calculations (e.g. retention) against seed data.

Expected output: the reporting service, an API doc, and correctness tests. End with a few real request/response examples against the data produced in earlier phases.

### END PROMPT

---

## Phase 7 — Web Dashboard

### BEGIN PROMPT

Continuing the project (phase 7). Now build the UI so reports and management are available to the customer.

Fixed rules: explain in English, code in English, **no comments in code**, real files.

Tasks:

1. Build a dashboard with React/Next.js + TypeScript that connects to `reporting-api` and the management endpoints.
2. Main pages: login/auth, overview, attribution report (conversions by source), retention/cohort, funnel, app management, tracking-link builder, and App Key management.
3. Interactive charts and tables, time-range filters, and loading/error states.
4. Clean, responsive design; include working language/RTL support so it can render Persian as well as English.
5. Client-side auth and state management.

Expected output: a runnable dashboard app showing the real data from earlier phases. End with how to run it locally and connect to the backend.

### END PROMPT

---

## Phase 8 — Marketing Automation Engine (Web)

### BEGIN PROMPT

Continuing the project (phase 8). The third product pillar: automation. We reuse the event stream to react automatically to user behavior, on web channels.

Fixed rules: explain in English, code in English, **no comments in code**, real files, tested.

Tasks:

1. Segmentation engine: define dynamic user segments by attribute and behavior (e.g. "signed up but no purchase in 7 days"), computed both in real time and in batch.
2. Journey/workflow engine: a state machine of trigger/condition/action with a scheduler (e.g. "2 hours after cart abandon, send a web push; if not opened, send an email tomorrow"). Use BullMQ for delayed jobs.
3. Delivery channels for web: Web Push (Service Worker + VAPID), in-app/on-site messages rendered by the JS SDK, and email/SMS via a pluggable adapter interface.
4. A/B testing and content personalization based on user attributes.
5. Record message delivered/opened/converted as events so they are measurable in analytics.

Expected output: the automation service, web push integration with the JS SDK, and a test of one full journey. End by actually running a sample journey and showing the result.

### END PROMPT

---

## Phase 9 — Anti-Fraud, Scale & Production Readiness

### BEGIN PROMPT

Continuing the project (phase 9, final). All features exist; now make the system reliable, secure, and scalable.

Fixed rules: explain in English, code in English, **no comments in code**, real files, tested.

Tasks:

1. Anti-fraud / quality: bot and crawler filtering, click-to-conversion time analysis, suspicious IP/device detection, rate limiting, purchase receipt validation, and flagging of invalid traffic.
2. Scalability: review Postgres partitioning and indexing, add read replicas if needed, evaluate migrating the events store to ClickHouse for very high volume, and run a load test to estimate capacity.
3. Full observability: Grafana dashboards, alerts, and distributed tracing.
4. Server-to-Server (S2S) ingestion path for server-side conversions from the customer's backend, plus webhooks/postbacks to external systems.
5. Security & privacy hardening: consent management, data deletion/anonymization (GDPR), key rotation, and access-level review.
6. Production deployment: Kubernetes manifests, a CI/CD pipeline, and a deployment guide.

Expected output: the anti-fraud service, a load-test report, deployment configuration, and a setup doc. End with a production-readiness checklist.

### END PROMPT

---

## Suggested Order & Dependencies

| Phase | Title                         | Depends on |
| ----- | ----------------------------- | ---------- |
| 0     | Foundation & dev environment  | —          |
| 1     | Event data model              | 0          |
| 2     | Collector / Ingestion         | 1          |
| 3     | Processing & storage          | 2          |
| 4     | Attribution engine (web)      | 3          |
| 5     | Web JavaScript SDK            | 4          |
| 6     | Reporting API                 | 3          |
| 7     | Web dashboard                 | 6          |
| 8     | Automation (web)              | 5, 6       |
| 9     | Anti-fraud, scale, production | all        |

**Fast MVP path:** 0 → 1 → 2 → 3 → 4 → 5 → 6 → 7. Add phases 8 and 9 afterward.
