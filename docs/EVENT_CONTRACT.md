# Event Contract

The event is the shared data language of the whole platform. The SDK produces events, the collector validates and enqueues them, the worker stores them, and the attribution / reporting / automation services read them. This document defines that contract. The executable source of truth is the [`@attribution/event-schema`](../packages/event-schema) package; this doc explains the intent.

## Why Zod (not JSON Schema)

We define the schema once, in **Zod**, and derive the TypeScript types from it with `z.infer`.

- **Single source of truth.** Runtime validation and static types come from the same definition, so they cannot drift. JSON Schema would require a separate type-generation step plus a separate validator (e.g. ajv) and a way to keep them in sync.
- **Discriminated unions.** `z.discriminatedUnion('event_name', [...])` gives fast, precise validation and exhaustive type narrowing per event type.
- **Conditional rules.** Cross-field rules (e.g. "a matched attribution result must carry a `click_id`") are expressed directly with `superRefine`.
- **Runs everywhere.** The same package validates in the browser SDK, in the Node collector, and in the worker.

Trade-off: a Zod schema is not directly consumable by non-TypeScript clients. If we ever need a language-neutral artifact, Zod can emit JSON Schema via `zod-to-json-schema`; we will add that only when a non-TS consumer appears.

## Event types

| `event_name`         | Produced by        | Purpose                                                                            |
| -------------------- | ------------------ | ---------------------------------------------------------------------------------- |
| `page_view`          | SDK                | A page/route was viewed.                                                           |
| `session_start`      | SDK                | A new session began.                                                               |
| `signup`             | SDK / S2S          | A user registered (a conversion).                                                  |
| `custom_event`       | SDK / S2S          | Any app-defined event; requires `properties.name`.                                 |
| `purchase`           | SDK / S2S          | A purchase (a conversion); requires `properties.amount` and `properties.currency`. |
| `attribution_result` | Attribution engine | The outcome of matching a conversion to a click; carries an `attribution` object.  |

## Standard fields (every event)

| Field            | Type                           | Required | Notes                                                       |
| ---------------- | ------------------------------ | :------: | ----------------------------------------------------------- |
| `schema_version` | integer ≥ 1                    |    ✓     | Contract version (`CURRENT_SCHEMA_VERSION = 1`).            |
| `event_id`       | UUID                           |    ✓     | Idempotency key. Unique per event.                          |
| `event_name`     | enum (table above)             |    ✓     | Discriminator.                                              |
| `app_id`         | string (non-empty)             |    ✓     | Which app/customer the event belongs to.                    |
| `visitor_id`     | string (non-empty)             |    ✓     | Anonymous first-party identifier.                           |
| `user_id`        | string (non-empty)             |    —     | Present once the visitor is known/logged-in.                |
| `session_id`     | string (non-empty)             |    ✓     | Current session.                                            |
| `timestamp`      | ISO-8601 UTC (`...Z`)          |    ✓     | Event time, UTC only.                                       |
| `sdk_version`    | string `^[a-z0-9.\-+_]{1,32}$` |    ✓     | Producer version.                                           |
| `page`           | object                         |    —     | `url` (URL), `path`, `referrer?`, `title?`.                 |
| `client`         | object                         |    —     | `user_agent?`, `language?`, `screen?`, `timezone?`, `geo?`. |
| `marketing`      | object                         |    —     | `utm_source/medium/campaign/term/content?`, `click_id?`.    |
| `properties`     | object                         |    —     | Free-form; defaults to `{}`. Size-limited (below).          |

`page`, `client`, and `marketing` are optional because server-generated events (such as `attribution_result`) have no browser context.

### Per-event extra rules

- **`custom_event`** — `properties.name` (non-empty string) is required; other keys are free-form.
- **`purchase`** — `properties.amount` (number ≥ 0) and `properties.currency` (3-char ISO 4217) are required; `transaction_id?`, `quantity?` recognised.
- **`attribution_result`** — requires an `attribution` object:
  - `result`: `matched` | `organic` | `direct`
  - `method`: `deterministic` | `probabilistic` | `none`
  - `model`: `last_touch` (default) | `first_touch` | `linear` | `position_based`
  - `conversion_event_id` (UUID), `conversion_event_name`, `attributed_at` (UTC) — required
  - `click_id?`, `source?`, `medium?`, `campaign?`, `content?`
  - Conditional: when `result = matched`, `click_id` is required and `method` cannot be `none`.

## Validation rules

- **Required fields** as marked above; missing or empty values are rejected.
- **Formats**: `event_id` and `attribution.conversion_event_id` must be UUIDs; `timestamp`/`attributed_at` must be UTC ISO-8601 (offset timestamps like `+02:00` are rejected — normalize to `Z`); `page.url` must be a valid URL; `geo.country` is a 2-letter code; `currency` is exactly 3 chars.
- **Properties size limit**: the serialized `properties` object must be **≤ 32 KiB** (`MAX_PROPERTIES_BYTES`), measured as UTF-8 bytes. Oversized payloads are rejected at the edge so a single event cannot bloat the pipeline.
- **Unknown keys**: known objects use `passthrough()`, so forward-compatible additions are preserved rather than stripped (see versioning).

## Schema versioning policy

- Every event carries `schema_version`. The current version is **1**.
- **Additive, backward-compatible changes** (new optional fields, new `properties` keys, a new event type) **do not** bump the major version. Producers may emit them at any time; older consumers keep working because unknown keys are preserved by `passthrough()` and simply ignored.
- **Breaking changes** (removing/renaming a field, tightening a type, changing semantics) **bump `schema_version`**. Consumers branch on `schema_version` and may run a small upcaster to translate old events forward.
- Validators accept any positive `schema_version`; they never reject an event solely for being newer. This keeps a rolling deploy (new SDK / old backend, or vice-versa) safe.

## Identity model

### `visitor_id` vs `user_id`

- **`visitor_id`** — anonymous, device/browser-scoped, first-party. Generated client-side on first load (a UUID), persisted in a first-party cookie with a `localStorage` fallback. It exists for every event, logged-in or not, and is the backbone of deterministic web attribution.
- **`user_id`** — the customer's own stable identifier for a known person, set only after authentication via `identify()`. It is absent on anonymous events and may map to multiple `visitor_id`s (different browsers/devices).

### Identity stitching

When an anonymous visitor logs in, the SDK calls `identify(user_id)`. From that point events carry both `visitor_id` and `user_id`. Downstream, the `(visitor_id ↔ user_id)` link lets the system associate the visitor's **prior anonymous events** (same `visitor_id`) with the now-known user, so a conversion can be credited to the original anonymous click. The `visitor_id` is not regenerated on login.

### Idempotency

Every event has a unique `event_id` (UUID) generated at creation time. Because the SDK retries on flaky networks and the queue is at-least-once, the same event may arrive more than once. `event_id` is the idempotency key: storage dedups on it (`INSERT ... ON CONFLICT (event_id) DO NOTHING` in Phase 3), so retries are safe and never double-count.

## Package API

```ts
import {
  validateEvent, // (input) => AttributionEvent        throws EventValidationError
  safeValidateEvent, // (input) => { success, event } | { success, error }
  isValidEvent, // (input) => boolean type-guard
  serializeEvent, // (input) => string                  validates, then JSON.stringify
  deserializeEvent, // (raw)   => AttributionEvent         JSON.parse, then validate
  newEventId, // () => uuid
  eventEnvelopeDefaults, // () => { schema_version, event_id, timestamp }
  CURRENT_SCHEMA_VERSION,
  MAX_PROPERTIES_BYTES,
} from '@attribution/event-schema';
```

Errors: `EventValidationError` (carries a structured `issues[]` of `{ path, message, code }`) and `EventDeserializationError` (malformed JSON).
