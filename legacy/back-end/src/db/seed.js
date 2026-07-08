import bcrypt from "bcryptjs";
import { pool } from "./pool.js";

const sources = ["Google Ads", "Organic", "Meta", "Email", "Direct"];

const apps = [
  { name: "Storefront Web", platform: "Web", status: "active", createdAt: "2026-01-12" },
  { name: "Marketing Site", platform: "Web", status: "active", createdAt: "2026-02-03" },
  { name: "Help Center", platform: "Web", status: "paused", createdAt: "2026-03-19" },
];

const adSpend = [
  { source: "Google Ads", spend: 21000 },
  { source: "Organic", spend: 0 },
  { source: "Meta", spend: 12500 },
  { source: "Email", spend: 3200 },
  { source: "Direct", spend: 0 },
];

const retention = [
  { source: "Google Ads", day1: 62, day7: 38, day30: 21 },
  { source: "Organic", day1: 71, day7: 49, day30: 32 },
  { source: "Meta", day1: 55, day7: 30, day30: 16 },
  { source: "Email", day1: 68, day7: 44, day30: 27 },
  { source: "Direct", day1: 59, day7: 35, day30: 19 },
];

const links = [
  { campaign: "summer_sale", source: "google", medium: "cpc", content: "hero_banner", clicks: 840 },
  { campaign: "newsletter_june", source: "email", medium: "email", content: "footer_cta", clicks: 311 },
  { campaign: "retargeting", source: "meta", medium: "paid_social", content: "carousel", clicks: 520 },
  { campaign: "launch", source: "google", medium: "cpc", content: "search_ad", clicks: 190 },
  { campaign: "blog_referral", source: "partner", medium: "referral", content: "inline_link", clicks: 430 },
];

function buildLinkUrl(link) {
  const params = new URLSearchParams({
    utm_source: link.source,
    utm_medium: link.medium,
    utm_campaign: link.campaign,
    utm_content: link.content,
  });
  return `https://app.example.com/?${params.toString()}`;
}

async function seed() {
  await pool.query(
    "TRUNCATE clicks, events, tracking_links, app_keys, ad_spend, retention_rollup, apps, users RESTART IDENTITY CASCADE",
  );

  const passwordHash = await bcrypt.hash("demo", 10);
  await pool.query(
    "INSERT INTO users (name, email, password_hash, role) VALUES ($1, $2, $3, $4)",
    ["Demo Analyst", "demo@attribution.dev", passwordHash, "Owner"],
  );

  const appIds = [];
  for (const app of apps) {
    const result = await pool.query(
      "INSERT INTO apps (name, platform, status, created_at) VALUES ($1, $2, $3, $4) RETURNING id",
      [app.name, app.platform, app.status, app.createdAt],
    );
    appIds.push(result.rows[0].id);
  }

  const keyHash = await bcrypt.hash("demo-secret-key", 10);
  const keys = [
    { label: "Production Web", preview: "ak_live_••••8f2a", scope: "write", createdAt: "2026-01-12", lastUsed: "2026-06-19" },
    { label: "Reporting Read-only", preview: "ak_read_••••12c7", scope: "read", createdAt: "2026-02-20", lastUsed: "2026-06-18" },
    { label: "Staging", preview: "ak_test_••••9be1", scope: "admin", createdAt: "2026-04-01", lastUsed: null },
  ];
  for (const key of keys) {
    await pool.query(
      "INSERT INTO app_keys (app_id, label, key_hash, key_preview, scope, created_at, last_used) VALUES ($1, $2, $3, $4, $5, $6, $7)",
      [appIds[0], key.label, keyHash, key.preview, key.scope, key.createdAt, key.lastUsed],
    );
  }

  for (const row of adSpend) {
    await pool.query("INSERT INTO ad_spend (source, spend) VALUES ($1, $2)", [row.source, row.spend]);
  }

  for (const row of retention) {
    await pool.query(
      "INSERT INTO retention_rollup (source, day1, day7, day30) VALUES ($1, $2, $3, $4)",
      [row.source, row.day1, row.day7, row.day30],
    );
  }

  for (const link of links) {
    const result = await pool.query(
      "INSERT INTO tracking_links (app_id, campaign, source, medium, content, url) VALUES ($1, $2, $3, $4, $5, $6) RETURNING id",
      [appIds[0], link.campaign, link.source, link.medium, link.content, buildLinkUrl(link)],
    );
    const linkId = result.rows[0].id;
    await pool.query(
      `INSERT INTO clicks (link_id, occurred_at)
       SELECT $1, now() - make_interval(days => floor(random() * 90)::int) - make_interval(secs => floor(random() * 86400)::int)
       FROM generate_series(1, $2)`,
      [linkId, link.clicks],
    );
  }

  await pool.query(
    `INSERT INTO events (app_id, event_name, source, visitor_id, revenue, occurred_at)
     SELECT
       ($1::uuid[])[1 + floor(random() * array_length($1, 1))::int],
       ev.name,
       s.source,
       'vis_' || floor(random() * 200000)::int,
       CASE WHEN ev.name = 'purchase' THEN round((random() * 180 + 20)::numeric, 2) ELSE 0 END,
       now() - make_interval(days => d.day) - make_interval(secs => floor(random() * 86400)::int)
     FROM generate_series(0, 89) AS d(day)
     CROSS JOIN (VALUES ('Google Ads'), ('Organic'), ('Meta'), ('Email'), ('Direct')) AS s(source)
     CROSS JOIN (VALUES ('page_view', 24), ('session_start', 17), ('signup', 5), ('purchase', 2)) AS ev(name, weight)
     CROSS JOIN LATERAL generate_series(1, ev.weight + floor(random() * ev.weight)::int) AS g(n)`,
    [appIds],
  );

  const counts = await pool.query("SELECT count(*)::int AS events FROM events");
  console.log(`Seed complete. Events inserted: ${counts.rows[0].events}`);
}

seed()
  .catch((error) => {
    console.error("Seed failed:", error.message);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
