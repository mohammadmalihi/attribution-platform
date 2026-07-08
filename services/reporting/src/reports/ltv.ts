import type { Pool } from 'pg';
import type { TimeRange } from '../query.js';

export interface LtvParams {
  appId: string;
  range: TimeRange;
  groupBy: 'source' | 'campaign';
}

export interface LtvRow {
  key: string;
  revenue: number;
  customers: number;
  ltv: number;
  spend: number | null;
  roas: number | null;
}

export interface LtvResult {
  group_by: 'source' | 'campaign';
  rows: LtvRow[];
}

export const runLtvReport = async (pool: Pool, params: LtvParams): Promise<LtvResult> => {
  const dimensionExpr =
    params.groupBy === 'campaign'
      ? "COALESCE(e.marketing->>'utm_campaign', ar.campaign, 'unknown')"
      : "COALESCE(e.marketing->>'utm_source', ar.source, 'organic')";

  const revenueResult = await pool.query<{ key: string; revenue: string; customers: string }>(
    `SELECT ${dimensionExpr} AS key,
            COALESCE(sum((e.properties->>'amount')::numeric), 0) AS revenue,
            count(DISTINCT e.visitor_id)::int AS customers
     FROM events e
     LEFT JOIN attribution_results ar ON ar.app_id = e.app_id AND ar.conversion_event_id = e.event_id
     WHERE e.app_id = $1 AND e.event_name = 'purchase' AND e.timestamp >= $2 AND e.timestamp < $3
     GROUP BY key`,
    [params.appId, params.range.from, params.range.to],
  );

  let spendByKey = new Map<string, number>();
  if (params.groupBy === 'campaign') {
    const spendResult = await pool.query<{ campaign: string; spend: string }>(
      `SELECT campaign, sum(spend) AS spend
       FROM campaign_spend
       WHERE app_id = $1 AND day >= $2::date AND day < $3::date
       GROUP BY campaign`,
      [params.appId, params.range.from, params.range.to],
    );
    spendByKey = new Map(spendResult.rows.map((row) => [row.campaign, Number(row.spend)]));
  }

  const rows: LtvRow[] = revenueResult.rows.map((row) => {
    const revenue = Number(row.revenue);
    const customers = Number(row.customers);
    const spend = spendByKey.has(row.key) ? spendByKey.get(row.key)! : null;
    return {
      key: row.key,
      revenue: Number(revenue.toFixed(2)),
      customers,
      ltv: customers > 0 ? Number((revenue / customers).toFixed(2)) : 0,
      spend,
      roas: spend && spend > 0 ? Number((revenue / spend).toFixed(4)) : null,
    };
  });

  return { group_by: params.groupBy, rows };
};
