import { query } from "../db/pool.js";

const funnelOrder = ["page_view", "session_start", "signup", "purchase"];

function percentDelta(current, previous) {
  if (!previous) {
    return 0;
  }
  return Math.round(((current - previous) / previous) * 1000) / 10;
}

export async function getMetricCards(days) {
  const result = await query(
    `WITH cur AS (
       SELECT
         count(*) FILTER (WHERE event_name IN ('signup', 'purchase')) AS conversions,
         count(*) AS events,
         coalesce(sum(revenue), 0) AS revenue
       FROM events
       WHERE occurred_at >= now() - make_interval(days => $1)
     ),
     prev AS (
       SELECT
         count(*) FILTER (WHERE event_name IN ('signup', 'purchase')) AS conversions,
         count(*) AS events,
         coalesce(sum(revenue), 0) AS revenue
       FROM events
       WHERE occurred_at >= now() - make_interval(days => $1 * 2)
         AND occurred_at < now() - make_interval(days => $1)
     ),
     spend AS (SELECT coalesce(sum(spend), 0) AS spend FROM ad_spend)
     SELECT
       cur.conversions, cur.events, cur.revenue,
       prev.conversions AS p_conversions, prev.events AS p_events, prev.revenue AS p_revenue,
       spend.spend
     FROM cur, prev, spend`,
    [days],
  );

  const row = result.rows[0];
  const conversions = Number(row.conversions);
  const events = Number(row.events);
  const revenue = Number(row.revenue);
  const spend = Number(row.spend);
  const roas = spend > 0 ? Math.round((revenue / spend) * 100) / 100 : 0;
  const prevRoas =
    spend > 0 ? Math.round((Number(row.p_revenue) / spend) * 100) / 100 : 0;

  return [
    {
      key: "conversions",
      labelKey: "metric.conversions",
      value: conversions,
      delta: percentDelta(conversions, Number(row.p_conversions)),
      format: "number",
    },
    {
      key: "events",
      labelKey: "metric.events",
      value: events,
      delta: percentDelta(events, Number(row.p_events)),
      format: "number",
    },
    {
      key: "revenue",
      labelKey: "metric.revenue",
      value: revenue,
      delta: percentDelta(revenue, Number(row.p_revenue)),
      format: "currency",
    },
    {
      key: "roas",
      labelKey: "metric.roas",
      value: roas,
      delta: percentDelta(roas, prevRoas),
      format: "number",
    },
  ];
}

export async function getConversionSeries(days) {
  const result = await query(
    `SELECT
       to_char(date_trunc('day', occurred_at), 'Mon DD') AS date,
       count(*) FILTER (WHERE event_name IN ('signup', 'purchase')) AS conversions,
       count(*) AS events
     FROM events
     WHERE occurred_at >= now() - make_interval(days => $1)
     GROUP BY date_trunc('day', occurred_at)
     ORDER BY date_trunc('day', occurred_at)`,
    [days],
  );

  return result.rows.map((row) => ({
    date: row.date,
    conversions: Number(row.conversions),
    events: Number(row.events),
  }));
}

export async function getSourceBreakdown(days) {
  const result = await query(
    `WITH conv AS (
       SELECT
         source,
         count(*) FILTER (WHERE event_name IN ('signup', 'purchase')) AS conversions,
         coalesce(sum(revenue), 0) AS revenue
       FROM events
       WHERE occurred_at >= now() - make_interval(days => $1)
       GROUP BY source
     )
     SELECT
       source,
       conversions,
       revenue,
       round(conversions::numeric / NULLIF(sum(conversions) OVER (), 0) * 100, 1) AS share
     FROM conv
     ORDER BY conversions DESC`,
    [days],
  );

  return result.rows.map((row) => ({
    source: row.source,
    conversions: Number(row.conversions),
    revenue: Number(row.revenue),
    share: Number(row.share),
  }));
}

export async function getRetention() {
  const result = await query(
    "SELECT source, day1, day7, day30 FROM retention_rollup ORDER BY source",
  );
  return result.rows.map((row) => ({
    source: row.source,
    day1: Number(row.day1),
    day7: Number(row.day7),
    day30: Number(row.day30),
  }));
}

export async function getFunnel() {
  const result = await query(
    `SELECT event_name AS step, count(*) AS users
     FROM events
     WHERE event_name = ANY($1)
     GROUP BY event_name`,
    [funnelOrder],
  );

  const byStep = new Map(result.rows.map((row) => [row.step, Number(row.users)]));
  return funnelOrder.map((step) => ({ step, users: byStep.get(step) ?? 0 }));
}
