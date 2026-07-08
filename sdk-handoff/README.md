# Attribution Web SDK — for the app team

Two ready-to-use files are in this folder. Pick whichever matches how the app is built.

Before either option: create a dedicated app key for this app from the dashboard's **Apps** page (do not reuse `dev-key-123`, that's the demo key). You'll get an `ak_live_...` key — put it where `APP_KEY` appears below.

---

## Option A — App has a build tool (React, Vue, Next.js, etc.)

Use `attribution-web-sdk-0.1.0.tgz`.

```bash
npm install ./attribution-web-sdk-0.1.0.tgz
```

Then, once at app startup:

```js
import attribution from "@attribution/web-sdk";

attribution.init("APP_KEY", {
  apiUrl: "http://localhost:4001", // the collector service URL
});
```

That's it — it auto-sends `page_view` and `session_start`, and auto-captures `utm_*`/`click_id` from the URL.

To track a custom action (e.g. a download button):

```js
attribution.track("download_clicked", { source: "app" });
```

To identify a logged-in user:

```js
attribution.identify(userId, { plan: "pro" });
```

---

## Option B — Plain HTML / no build tool

Use `attribution-sdk.global.js`. Host this file on your own server/CDN, then paste this snippet before `</body>`:

```html
<script>
(function (w, d) {
  var existing = w.attribution && w.attribution.q ? w.attribution.q : [];
  var stub = function () { stub.q.push(arguments); };
  stub.q = existing;
  var methods = ["init","track","trackPageView","identify","setConsent","reset","flush"];
  for (var i = 0; i < methods.length; i++) {
    (function (name) {
      stub[name] = function () { stub.q.push([name].concat(Array.prototype.slice.call(arguments))); };
    })(methods[i]);
  }
  w.attribution = stub;
  var script = d.createElement("script");
  script.async = true;
  script.src = "/attribution-sdk.global.js"; // path where you host the file
  d.head.appendChild(script);
})(window, document);

attribution.init("APP_KEY", { apiUrl: "http://localhost:4001" });
</script>
```

Same `attribution.track(...)` / `attribution.identify(...)` calls work identically after this.

---

## Notes

- `apiUrl` points at the **collector** service (ingestion), not the dashboard.
- In production, replace `http://localhost:4001` with your real collector URL (e.g. `https://collector.yourdomain.com`).
- Every event automatically carries whatever `utm_source`/`utm_medium`/`utm_campaign`/`click_id` was in the page URL when the SDK first loaded, so traffic from your tracking links attributes correctly without any extra work on the app side.
