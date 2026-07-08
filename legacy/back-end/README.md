# Attribution Backend

Reporting and management API for the Attribution & Analytics dashboard. Node.js (plain JavaScript, ESM) + Express + PostgreSQL.

## Stack

- Node.js (>= 18), Express
- PostgreSQL (via `pg`)
- JWT auth (`jsonwebtoken`) + password hashing (`bcryptjs`)
- `helmet`, `cors`, `morgan`

## Quick start

1. Bring up PostgreSQL (Docker):

   ```bash
   cd back-end
   docker compose up -d postgres
   ```

   Or point `DATABASE_URL` at any existing PostgreSQL instance.

2. Configure environment:

   ```bash
   cp .env.example .env
   ```

3. Install, create schema, seed data, run:

   ```bash
   npm install
   npm run db:reset
   npm run dev
   ```

The API listens on `http://localhost:4000`. The dashboard dev server proxies `/api` to this port.

Demo login: `demo@attribution.dev` / `demo`.

## Scripts

| Script              | Description                                  |
| ------------------- | -------------------------------------------- |
| `npm run dev`       | Start with file watching                     |
| `npm start`         | Start the server                             |
| `npm run db:migrate`| Create the schema (drops existing tables)    |
| `npm run db:seed`   | Load demo data                               |
| `npm run db:reset`  | Migrate then seed                            |

## API

All routes are under `/api`. Report and management routes require `Authorization: Bearer <token>`.

| Method | Path                          | Auth | Description                          |
| ------ | ----------------------------- | ---- | ------------------------------------ |
| GET    | `/health`                     | no   | Service + database status            |
| POST   | `/auth/login`                 | no   | Returns `{ token, user }`            |
| GET    | `/auth/me`                    | yes  | Current user                         |
| GET    | `/metrics?range=7d\|30d\|90d` | yes  | Metric cards                         |
| GET    | `/metrics/timeseries?range=`  | yes  | Conversions/events over time         |
| GET    | `/attribution/sources?range=` | yes  | Conversions/revenue/share by source  |
| GET    | `/retention`                  | yes  | Retention by source (day 1/7/30)     |
| GET    | `/funnel`                     | yes  | Funnel step counts                   |
| GET    | `/apps`                       | yes  | List apps                            |
| POST   | `/apps`                       | yes  | Create app                           |
| GET    | `/links`                      | yes  | List tracking links                  |
| POST   | `/links`                      | yes  | Create tracking link                 |
| GET    | `/keys`                       | yes  | List API keys                        |
| POST   | `/keys`                       | yes  | Create API key (returns raw key once)|

### Example

```bash
curl -s http://localhost:4000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"demo@attribution.dev","password":"demo"}'

curl -s "http://localhost:4000/api/metrics?range=30d" \
  -H "Authorization: Bearer <token>"
```

## Structure

```
src/
  config/       env
  db/           pool, schema.sql, migrate, seed
  middleware/   authenticate, errorHandler, notFound
  utils/        ApiError, asyncHandler, token, range
  services/     auth, reports, apps, links, keys (SQL lives here)
  controllers/  request/response handlers
  routes/       route definitions + router index
  app.js        Express app wiring
  server.js     entrypoint
```

## Connecting the dashboard

The frontend currently reads from mock data in `front-end/src/services/mockData.ts`. To use this API, replace the method bodies in `front-end/src/services/reportingApi.ts` with `fetch` calls to `/api/...` (sending the bearer token), and switch `AuthContext.login` to call `POST /api/auth/login`. Endpoint shapes already match the frontend types.
