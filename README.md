# Attribution Platform

A web attribution + analytics + automation platform (a Metrix-like product) for **web apps only**: a browser JavaScript SDK feeds events into an ingestion pipeline, events are stored in PostgreSQL, an attribution engine ties conversions back to their marketing source, and a dashboard plus a reporting API turn it all into insight. Marketing automation (segments, journeys, web push) reuses the same event stream.

> Phase 0 status: the monorepo, the local dev environment, and a reference **health service** that proves PostgreSQL + Redis connectivity are in place.

## Tech stack

- **Backend:** Node.js + TypeScript (ESM, `NodeNext`).
- **Primary database:** PostgreSQL 16.
- **Cache / queue:** Redis 7 + BullMQ.
- **Frontend dashboard:** React / Next.js + TypeScript (added in Phase 7).
- **Web SDK:** browser TypeScript SDK (added in Phase 5).
- **Local dev:** Docker Compose.
- **Monorepo:** pnpm workspaces.

### Why these choices

- **pnpm workspaces** — content-addressed store (fast installs, low disk), strict non-flat `node_modules` that prevents phantom dependencies, and first-class workspace filtering (`pnpm --filter`) that keeps per-service commands clean as the number of services grows.
- **Fastify** (health service and future services) — schema-first, one of the fastest Node HTTP frameworks, with strong TypeScript types and a plugin system that suits a high-traffic collector better than Express.

## Repository layout

```
attribution-project/
├─ services/            backend services
│  └─ health/           Phase 0 reference service (GET /healthz)
├─ sdk-web/             browser JavaScript SDK            (Phase 5)
├─ dashboard/           React/Next.js dashboard           (Phase 7)
├─ packages/            shared TypeScript libs (event schema, ...)  (Phase 1+)
├─ infra/               docker-compose + infra config
│  └─ docker-compose.yml
├─ docs/                internal docs (ARCHITECTURE.md, ...)
├─ legacy/              earlier non-phased prototype (kept for reference)
├─ pnpm-workspace.yaml
├─ tsconfig.base.json
├─ eslint.config.js
├─ .prettierrc.json
├─ .env.example
├─ Makefile
└─ package.json
```

## Prerequisites

- **Node.js >= 20** (tested on Node 24).
- **pnpm 9** — `npm install -g pnpm@9` (or `corepack enable` if you can write to the Node install dir).
- **Docker** + Docker Compose.

## Getting started

```bash
pnpm install

cp .env.example .env
cp services/health/.env.example services/health/.env

pnpm run infra:up

pnpm run dev:health
```

Then check the health endpoint:

```bash
curl http://localhost:4000/healthz
```

Expected response when both dependencies are up:

```json
{
  "status": "ok",
  "service": "health",
  "timestamp": "2026-06-30T00:00:00.000Z",
  "dependencies": {
    "postgres": { "ok": true, "latencyMs": 3 },
    "redis": { "ok": true, "latencyMs": 1 }
  }
}
```

If a dependency is down the endpoint returns HTTP **503** with `"status": "degraded"` and that dependency's `ok: false` plus an `error` string.

## Convenience commands

The same actions are available as npm scripts (cross-platform) and `make` targets (if you have `make`).

| Action                 | npm script             | make target   |
| ---------------------- | ---------------------- | ------------- |
| Start infra            | `pnpm run infra:up`    | `make up`     |
| Stop infra             | `pnpm run infra:down`  | `make down`   |
| Tail infra logs        | `pnpm run infra:logs`  | `make logs`   |
| Stop infra + wipe data | `pnpm run infra:reset` | `make reset`  |
| Run health service     | `pnpm run dev:health`  | `make dev`    |
| Build all packages     | `pnpm run build`       | `make build`  |
| Lint                   | `pnpm run lint`        | `make lint`   |
| Format                 | `pnpm run format`      | `make format` |

## Services & UIs (local)

| Service  | URL / port                                     |
| -------- | ---------------------------------------------- |
| Health   | http://localhost:4000/healthz                  |
| Postgres | `localhost:5432` (`attribution`/`attribution`) |
| Redis    | `localhost:6379`                               |
| Adminer  | http://localhost:8080 (server: `postgres`)     |

## Phase roadmap

| Phase | Title                          | Depends on |
| ----- | ------------------------------ | ---------- |
| 0     | Foundation & dev environment   | —          |
| 1     | Event data model & contract    | 0          |
| 2     | Collector / ingestion API      | 1          |
| 3     | Processing pipeline & storage  | 2          |
| 4     | Attribution engine (web)       | 3          |
| 5     | Web JavaScript SDK             | 4          |
| 6     | Reporting & analytics API      | 3          |
| 7     | Web dashboard                  | 6          |
| 8     | Marketing automation (web)     | 5, 6       |
| 9     | Anti-fraud, scale & production | all        |

**Fast MVP path:** 0 → 1 → 2 → 3 → 4 → 5 → 6 → 7.

## How do I know Phase 0 works?

1. `pnpm install` completes with no errors.
2. `pnpm run infra:up` shows `postgres`, `redis`, and `adminer` as healthy (`docker compose -f infra/docker-compose.yml ps`).
3. `pnpm run dev:health` starts and logs `Server listening at http://0.0.0.0:4000`.
4. `curl http://localhost:4000/healthz` returns HTTP 200 with `postgres.ok` and `redis.ok` both `true`.
5. Stop Redis (`docker stop attribution-redis`) and curl again → HTTP 503, `redis.ok: false`. Restart it to recover.
