import type { Pool } from 'pg';
import type { TimeRange } from '../query.js';

export interface LandingEngagementParams {
  appId: string;
  range: TimeRange;
}

export interface LandingEngagementRow {
  source: string;
  campaign: string | null;
  views: number;
  downloads: number;
}

export interface LandingEngagementResult {
  rows: LandingEngagementRow[];
  totals: { views: number; downloads: number };
}

export const runLandingEngagementReport = async (
  pool: Pool,
  params: LandingEngagementParams,
): Promise<LandingEngagementResult> => {
  const result = await pool.query<{
    source: string | null;
    campaign: string | null;
    views: string;
    downloads: string;
  }>(
    `SELECT
       coalesce(marketing->>'utm_source', 'direct') AS source,
       marketing->>'utm_campaign' AS campaign,
       count(*) FILTER (WHERE event_name = 'page_view')::int AS views,
       count(*) FILTER (
         WHERE event_name = 'custom_event' AND properties->>'name' = 'download_clicked'
       )::int AS downloads
     FROM events
     WHERE app_id = $1
       AND "timestamp" >= $2
       AND "timestamp" < $3
       AND page->>'path' = '/landing'
     GROUP BY 1, 2
     ORDER BY views DESC`,
    [params.appId, params.range.from, params.range.to],
  );

  const rows = result.rows.map((row) => ({
    source: row.source ?? 'direct',
    campaign: row.campaign,
    views: Number(row.views),
    downloads: Number(row.downloads),
  }));

  const totals = rows.reduce(
    (acc, row) => ({ views: acc.views + row.views, downloads: acc.downloads + row.downloads }),
    { views: 0, downloads: 0 },
  );

  return { rows, totals };
};
