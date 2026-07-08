# Web JavaScript SDK

`@attribution/web-sdk` is the single client for web apps. It ships as an npm package (ESM + CJS, for bundler-based apps) and as a minified IIFE bundle behind an async loader snippet (for plain `<script>` integration, like common analytics tags).

## API

```ts
import attribution from '@attribution/web-sdk';

attribution.init('APP_KEY', { apiUrl: 'https://collector.example.com' });
attribution.track('add_to_cart', { sku: 'ABC-1' });
attribution.trackPageView();
attribution.identify('user_42', { plan: 'pro' });
attribution.setConsent(true);
attribution.flush();
attribution.reset();
```

| Method                          | Purpose                                                                                                                                                                                                                                                                                 |
| ------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `init(appKey, options)`         | Configures the SDK, resolves the visitor/session, captures UTM/`click_id` from the URL, and (by default) sends `session_start` + `page_view`.                                                                                                                                           |
| `track(eventName, properties?)` | Sends any event. `page_view`, `session_start`, `signup`, `purchase` are sent as-is; any other name is sent as `custom_event` with `properties.name` set to that name, matching the [event contract](./EVENT_CONTRACT.md).                                                               |
| `trackPageView(properties?)`    | Shortcut for `track('page_view', properties)`.                                                                                                                                                                                                                                          |
| `identify(userId, traits?)`     | Persists the `user_id` so it's attached to every subsequent event from this browser, and (if `traits` given) records an `identify` custom event. Identity stitching itself is implicit: `visitor_id` never changes, so prior anonymous events already share it with the now-known user. |
| `setConsent(granted)`           | Grants or denies tracking when `requireConsent: true`.                                                                                                                                                                                                                                  |
| `flush()`                       | Forces an immediate send of the pending queue.                                                                                                                                                                                                                                          |
| `reset()`                       | Clears the stored user id and issues a fresh visitor id (e.g. on logout).                                                                                                                                                                                                               |

### `init` options

| Option                          | Default       | Notes                                                  |
| ------------------------------- | ------------- | ------------------------------------------------------ |
| `apiUrl`                        | — (required)  | Collector base URL.                                    |
| `cookieDomain`                  | current host  | For sharing the visitor id across subdomains.          |
| `visitorCookieMaxAgeSeconds`    | 400 days      | Cap enforced by most browsers on `Set-Cookie` max-age. |
| `sessionTimeoutMs`              | 30 min        | Inactivity window before a new session starts.         |
| `autoPageView` / `autoSession`  | `true`        | Automatic `page_view`/`session_start` on `init`.       |
| `requireConsent`                | `false`       | Gate tracking behind `setConsent(true)`.               |
| `respectDoNotTrack`             | `true`        | Browser DNT always wins, even over granted consent.    |
| `batchSize` / `flushIntervalMs` | `10` / `3000` | Batch trigger: whichever comes first.                  |
| `maxRetries` / `baseBackoffMs`  | `5` / `1000`  | Exponential backoff on network/5xx failures.           |

## Identity, UTM capture, and privacy

- **`visitor_id`** — a UUID generated on first load, stored in a first-party cookie with a `localStorage` fallback (survives cookie clearing within the same browser profile), reused across sessions.
- **UTM + `click_id`** — captured once from `location.href` on `init`, then persisted to `sessionStorage` so it's still attached to events on later pages in the same session even after the query string is gone.
- **Non-blocking delivery** — events go through an in-memory queue, batched and sent via `fetch` (with `keepalive` for small batches); on `pagehide`/tab-hide the remaining queue is flushed once via `navigator.sendBeacon` (App Key passed as `?k=` since beacon requests can't set headers) so nothing is lost on navigation.
- **Dedup** — every event carries a UUID `event_id`; the queue itself also drops a second `enqueue()` call for an id already pending, and the collector/worker dedup again server-side.
- **Consent / DNT** — with `respectDoNotTrack: true` (default), the browser's DNT flag blocks all tracking regardless of consent. With `requireConsent: true`, nothing is sent until `setConsent(true)` is called.
- **Security** — App Key auth on every request; the SDK does not hardcode a transport scheme, but the collector should be served over HTTPS in production (browsers already refuse `sendBeacon`/cookies with `secure` attributes over plain HTTP).

## Script-tag integration (loader snippet)

```html
<script>
  (function (w, d) {
    var existing = w.attribution && w.attribution.q ? w.attribution.q : [];
    var stub = function () {
      stub.q.push(arguments);
    };
    stub.q = existing;
    var methods = ['init', 'track', 'trackPageView', 'identify', 'setConsent', 'reset', 'flush'];
    for (var i = 0; i < methods.length; i += 1) {
      (function (name) {
        stub[name] = function () {
          stub.q.push([name].concat(Array.prototype.slice.call(arguments)));
        };
      })(methods[i]);
    }
    w.attribution = stub;
    var script = d.createElement('script');
    script.async = true;
    script.src = 'https://cdn.example.com/attribution-sdk.global.js';
    d.head.appendChild(script);
  })(window, document);

  attribution.init('APP_KEY', { apiUrl: 'https://collector.example.com' });
</script>
```

Calls made before the async bundle loads are queued (`stub.q`) and replayed in order once it arrives — the same pattern used by Segment/GA. `buildLoaderSnippet(scriptSrc)` in `src/loaderSnippet.ts` generates this exact snippet programmatically for a given bundle URL.

## npm integration

```bash
pnpm add @attribution/web-sdk
```

```ts
import { init, track, identify } from '@attribution/web-sdk';
init('APP_KEY', { apiUrl: 'https://collector.example.com' });
```

## Build & test

```bash
pnpm --filter @attribution/web-sdk build     # dist/index.{js,cjs,d.ts} + dist/attribution-sdk.global.js
pnpm --filter @attribution/web-sdk test      # 25 tests (jsdom)
```

## Sample app

`sdk-web/sample/` is a static two-page site: `index.html` (auto `page_view` on load) and `landing.html` (tracking-link destination with a Sign up button).

```bash
pnpm run infra:up
pnpm --filter @attribution/worker db:migrate
pnpm --filter @attribution/collector dev      # :4001
pnpm --filter @attribution/worker dev         # :4003
pnpm --filter @attribution/attribution dev    # :4002
pnpm --filter @attribution/web-sdk build
pnpm --filter @attribution/web-sdk sample     # :5501
```

### Verified end-to-end (real browser)

1. Opened `http://localhost:5501/` → SDK loaded via the snippet, generated a `visitor_id`, and sent `page_view` — confirmed accepted in the collector queue.
2. Created a tracking link: `POST http://localhost:4002/v1/links` with `source=google, medium=cpc, campaign=sdk_demo`, destination `http://localhost:5501/landing`.
3. Navigated to the link's `/v1/click/:id` URL → 302-redirected to `/landing?click_id=...&utm_source=google&utm_medium=cpc&utm_campaign=sdk_demo`; the SDK captured `click_id` and UTM automatically.
4. Clicked **Sign up** → `identify()` + `track('signup', ...)` fired, reaching the collector (`202 Accepted`, routed to `events.conversion`).
5. Confirmed in Postgres:

```sql
SELECT conversion_event_name, result, method, source, medium, campaign, click_id
FROM attribution_results WHERE click_id = '<the click_id from step 3>';

 conversion_event_name | result  |    method     | source | medium | campaign |  click_id
------------------------+---------+---------------+--------+--------+----------+------------
 signup                 | matched | deterministic | google | cpc    | sdk_demo | <click_id>
```

The full loop — SDK page load → tracked-link click → signup → attribution result — works end to end.
