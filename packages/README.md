# packages/

Shared TypeScript libraries consumed by the services, the web SDK, and the dashboard.

This folder is intentionally a workspace root (`packages/*` in `pnpm-workspace.yaml`). It is empty in Phase 0. The first shared package lands in **Phase 1 — Event Data Model & Contract**: an `@attribution/event-schema` package that serializes, deserializes, and validates the canonical event contract.

Each package here should:

- be named under the `@attribution/*` scope,
- extend the root `tsconfig.base.json`,
- expose a `build` and `typecheck` script so the root `pnpm -r` commands pick it up.
