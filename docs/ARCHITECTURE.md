# Architecture Overview

A web attribution + analytics + automation platform (a Metrix-like product) for **web apps only**. Everything in the system is driven by a single primitive: the **event**.

## High-level data flow

```
Browser (web SDK)
      |
      v
[ collector ]  --validate, enrich, auth-->  Redis / BullMQ queue
      |                                            |
      | 202 Accepted                               v
                                            [ worker / consumer ]
                                                   |
                                                   v
                                             PostgreSQL (events + operational tables)
                                                   |
                          +------------------------+------------------------+
                          v                        v                        v
                  [ attribution ]          [ reporting-api ]          [ automation ]
                          |                        |                        |
                          v                        v                        v
                  attribution_result        dashboard / API           web push, email, in-app
```

## Components

| Component     | Folder                 | Role                                                                |
| ------------- | ---------------------- | ------------------------------------------------------------------- |
| Web SDK       | `sdk-web/`             | Browser JS SDK: identity, page/session tracking, batching, consent. |
| Collector     | `services/collector`   | High-traffic ingestion gateway. Validates, enriches, enqueues.      |
| Worker        | `services/worker`      | Drains the queue, batch-writes to Postgres with dedup.              |
| Attribution   | `services/attribution` | Matches conversions to clicks (deterministic + probabilistic).      |
| Reporting API | `services/reporting`   | Query layer for reports (conversions, retention, funnels, cohorts). |
| Dashboard     | `dashboard/`           | React/Next.js UI for reports and management.                        |
| Automation    | `services/automation`  | Segments, journeys, delivery channels.                              |
| Shared libs   | `packages/`            | Event schema/validation and other shared TypeScript code.           |
| Health        | `services/health`      | Phase 0 reference service; proves Postgres + Redis connectivity.    |

## Infrastructure (local dev)

`infra/docker-compose.yml` brings up:

- **PostgreSQL 16** — primary store (events + operational tables).
- **Redis 7** — cache, rate limiting, and the BullMQ job queue.
- **Adminer** — lightweight DB admin UI at http://localhost:8080.

## Where this scales later

- The `events` table is the candidate to migrate to **ClickHouse** when analytical volume grows; Postgres remains the store for now.
- Kubernetes manifests and CI/CD arrive in Phase 9.

## Conventions

- Node.js + TypeScript for all services; ESM with `NodeNext` module resolution.
- pnpm workspaces; each package extends `tsconfig.base.json`.
- No comments in code anywhere — design intent is documented here in `docs/`.
