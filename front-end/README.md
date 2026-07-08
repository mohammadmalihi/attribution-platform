# Attribution Dashboard

Web dashboard for the Attribution & Analytics platform (Phase 7). Built with React, TypeScript and Vite. Every UI piece is a self-contained component with its own styles.

## Stack

- React 18 + TypeScript
- Vite (dev server, build)
- React Router (routing + auth guard)
- Recharts (charts)
- Context-based theme (light/dark) and i18n (English / Persian with RTL)

## Run

```bash
cd front-end
npm install
npm run dev
```

Open http://localhost:5173 and sign in with:

- Email: `demo@attribution.dev`
- Password: `demo`

## Scripts

| Script            | Description                       |
| ----------------- | --------------------------------- |
| `npm run dev`     | Start the Vite dev server         |
| `npm run build`   | Type-check and build for prod     |
| `npm run preview` | Preview the production build      |
| `npm run lint`    | Lint the source                   |

## Project structure

```
src/
  components/
    common/        Reusable primitives (Button, Card, Input, Select, Badge, Spinner, ProgressBar, StateView, Icon)
    layout/        Sidebar, Topbar, DashboardLayout
    charts/        TrendChart, CategoryBarChart, ShareDonut, FunnelChart
    tables/        Generic typed DataTable
    dashboard/     PageHeader, MetricCard, MetricGrid, DateRangeFilter, CopyButton, SplitGrid
  context/         ThemeProvider, AuthProvider
  i18n/            I18nProvider + dictionaries (en / fa)
  hooks/           useTheme, useAuth, useI18n, useAsyncData
  pages/           Login, Overview, Attribution, Retention, Funnel, Apps, TrackingLinks, ApiKeys, NotFound
  routes/          AppRoutes, ProtectedRoute
  services/        reportingApi + mockData
  config/          navigation
  types/           shared types
  utils/           formatters
  styles/          theme tokens + global styles
```

## Connecting to the backend

Data currently comes from `src/services/mockData.ts` through `src/services/reportingApi.ts`. To use the real `reporting-api`, replace the method bodies in `reportingApi.ts` with `fetch` calls. The Vite dev server proxies `/api` to `http://localhost:4000` (see `vite.config.ts`).
