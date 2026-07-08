# Web Dashboard

`front-end/` (`@attribution/dashboard`) is the customer-facing dashboard: reports and management on top of `reporting-api` and `attribution`.

> This was an existing React/Vite/TypeScript codebase (built ahead of this phase) with the full page set, layout, theming, and i18n already in place, running entirely on mock data. Phase 7's work was **wiring it to the real backend**: real auth, real API calls, two new backend endpoints, and fixing a few gaps (disabled routes, an unwired create-key form).

## Stack

React 18 + TypeScript + Vite (not Next.js — an existing app in this stack was reused rather than rebuilt; the App Router wasn't needed since this is a client-only SPA against a REST backend). Charting: **Recharts** (already in place). Client state: React Context (`AuthContext`, `ThemeContext`, `I18nContext`) + a small `useAsyncData` hook per page — no external state library needed at this scale.

## Pages

| Page               | Route          | Backed by                                                             |
| ------------------ | -------------- | --------------------------------------------------------------------- |
| Login              | `/login`       | App Key validated against `reporting-api`                             |
| Overview           | `/`            | conversions/events/revenue/ROAS cards, daily trend, top sources       |
| Attribution        | `/attribution` | conversions-by-source chart + table                                   |
| Retention & Cohort | `/retention`   | day 1/7/30 retention table                                            |
| Funnel             | `/funnel`      | configurable funnel (`page_view → session_start → signup → purchase`) |
| Apps               | `/apps`        | the current app + its 30-day event count                              |
| Tracking Links     | `/links`       | link builder + list with live click counts                            |
| API Keys           | `/keys`        | list + create app keys                                                |

All protected routes require an authenticated session (`ProtectedRoute` + `AuthContext`); unauthenticated users are redirected to `/login`.

## Auth model

The platform has no user accounts — only **App Keys**. Login was rebuilt around that: the single "App Key" field is verified by calling `GET /v1/apps` with it; on success the resolved app name is shown in the topbar and the key is stored in `localStorage` (masked before being kept in the visible `User` object) and attached as `x-api-key` on every subsequent request.

## Backend additions made for this phase

The dashboard needed a few endpoints that didn't exist yet:

- **CORS** enabled on `reporting-api` and `attribution` (`@fastify/cors`, matching the collector's existing config) — required for cross-origin `fetch` from the Vite dev server.
- **`GET /v1/links`** (attribution) — lists tracking links for the authenticated app with a live click count (`LEFT JOIN clicks ... GROUP BY`).
- **`GET /v1/apps`** (reporting-api) — the current app's record plus a live 30-day event count.
- **`GET /v1/keys`** / **`POST /v1/keys`** (reporting-api) — list and create app keys (masked previews only; the full key is returned once, on creation).
- **`GET /v1/reports/timeseries`** (reporting-api) — daily events/conversions bucketed by day, for the Overview trend chart (Phase 6's five reports didn't include a raw time series).

## Data mapping

`src/services/reportingApi.ts` is the only file that talks to the network; every page still calls the same functions it always did (`getMetricCards`, `getSourceBreakdown`, etc.) so no page needed a rewrite beyond passing the selected date-range preset through. Each function now:

- resolves the `7d`/`30d`/`90d` preset to an ISO `{from,to}` range (`src/utils/dateRange.ts`),
- calls the real report endpoint(s),
- and maps the response into the dashboard's existing types (e.g. `retention_rate['7']` (0–1) → `day7` (0–100) for the `ProgressBar`).

Metric card deltas are computed for real: each metric is also fetched for the immediately preceding period of equal length, and the percentage change is shown.

## RTL / i18n

Already built in: `I18nContext` sets `document.documentElement.dir/lang` from the selected language, and the full `en`/`fa` dictionary covers every string on every page (verified live — toggling to Persian flips the whole UI to RTL with translated labels, nav, and table headers).

## Fixes made along the way

- `/retention`, `/funnel`, and `/keys` routes were commented out in `AppRoutes.tsx` — enabled.
- The tracking-link's mock in-memory store was replaced with real POST/GET calls.
- The "Create key" button had no handler — added a small inline create form.
- The workspace's stale npm lockfile/build artifacts were removed and the app folded into the pnpm workspace as `@attribution/dashboard`.

## Run it locally

```bash
pnpm run infra:up
pnpm --filter @attribution/worker db:migrate
pnpm --filter @attribution/collector dev       # :4001
pnpm --filter @attribution/worker dev          # :4003
pnpm --filter @attribution/attribution dev     # :4002
pnpm --filter @attribution/reporting dev       # :4004
cp front-end/.env.example front-end/.env
pnpm --filter @attribution/dashboard dev       # :5173
```

Or all at once: `pnpm run dev:all` (starts health/collector/worker/attribution/reporting/dashboard together).

Open http://localhost:5173, sign in with `dev-key-123`.

## Verified live (real browser, real backend)

- Login with `dev-key-123` → redirected to Overview with real metric cards (conversions/events/revenue/ROAS), a real trend chart, and a real top-sources donut, all reflecting actual Postgres data.
- Attribution, Retention, and Funnel pages all rendered real per-source/per-step numbers from `reporting-api`.
- Apps page showed the real `app_demo` record with its live 30-day event count.
- Created a real tracking link through the Link Builder — it round-tripped through `attribution` and appeared in the list.
- Created a real App Key through the API Keys page — it round-tripped through `reporting-api`, appeared masked in the list alongside the seeded `dev-key-123`.
- Toggled language to Persian — the entire UI (nav, headers, table columns, buttons) switched to Persian and the document flipped to `dir="rtl"`.
