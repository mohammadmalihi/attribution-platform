import type { Pool } from 'pg';
import type { TimeRange } from '../query.js';

export const RETENTION_WINDOWS = [1, 7, 30] as const;

export interface RetentionParams {
  appId: string;
  range: TimeRange;
  groupBySource: boolean;
}

export interface RetentionRow {
  source: string | null;
  cohort_size: number;
  retained: Record<string, number>;
  retention_rate: Record<string, number>;
}

export interface RetentionResult {
  windows: number[];
  rows: RetentionRow[];
}

export const runRetentionReport = async (
  pool: Pool,
  params: RetentionParams,
): Promise<RetentionResult> => {
  const sourceExpr = params.groupBySource ? "COALESCE(ar.source, 'organic')" : "'all'";

  const retainedExprs = RETENTION_WINDOWS.map(
    (window) =>
      `count(*) FILTER (WHERE EXISTS (
         SELECT 1 FROM events a
         WHERE a.app_id = signups.app_id
           AND a.visitor_id = signups.visitor_id
           AND a.timestamp::date = signups.signup_day + ${window}
       ))::int AS retained_${window}`,
  ).join(',\n');

  const result = await pool.query<{
    source: string;
    cohort_size: string;
    [key: string]: unknown;
  }>(
    `WITH signups AS (
       SELECT e.app_id, e.visitor_id, e.timestamp::date AS signup_day,
              ${sourceExpr} AS source
       FROM events e
       LEFT JOIN attribution_results ar ON ar.app_id = e.app_id AND ar.conversion_event_id = e.event_id
       WHERE e.app_id = $1 AND e.event_name = 'signup' AND e.timestamp >= $2 AND e.timestamp < $3
     )
     SELECT source, count(*)::int AS cohort_size,
            ${retainedExprs}
     FROM signups
     GROUP BY source
     ORDER BY cohort_size DESC`,
    [params.appId, params.range.from, params.range.to],
  );

  const rows: RetentionRow[] = result.rows.map((row) => {
    const cohortSize = Number(row.cohort_size);
    const retained: Record<string, number> = {};
    const retentionRate: Record<string, number> = {};
    for (const window of RETENTION_WINDOWS) {
      const count = Number(row[`retained_${window}`] ?? 0);
      retained[String(window)] = count;
      retentionRate[String(window)] = cohortSize > 0 ? Number((count / cohortSize).toFixed(4)) : 0;
    }
    return {
      source: params.groupBySource ? row.source : null,
      cohort_size: cohortSize,
      retained,
      retention_rate: retentionRate,
    };
  });

  return { windows: [...RETENTION_WINDOWS], rows };
};
