import type { Pool } from 'pg';
import type { TimeRange } from '../query.js';

export interface CohortParams {
  appId: string;
  range: TimeRange;
  periods: number;
}

export interface CohortRow {
  cohort_start: string;
  cohort_size: number;
  periods: { offset: number; count: number; retention_rate: number }[];
}

export interface CohortResult {
  unit: 'week';
  rows: CohortRow[];
}

export const runCohortReport = async (pool: Pool, params: CohortParams): Promise<CohortResult> => {
  const periodExprs = Array.from({ length: params.periods }, (_, offset) => {
    const startDays = offset * 7;
    const endDays = startDays + 7;
    return `count(DISTINCT a.visitor_id) FILTER (
      WHERE a.activity_week >= f.cohort_week + interval '${startDays} days'
        AND a.activity_week < f.cohort_week + interval '${endDays} days'
    )::int AS period_${offset}`;
  }).join(',\n');

  const result = await pool.query<{
    cohort_week: string;
    cohort_size: string;
    [key: string]: unknown;
  }>(
    `WITH first_seen AS (
       SELECT visitor_id, date_trunc('week', min(timestamp)) AS cohort_week
       FROM events
       WHERE app_id = $1 AND timestamp >= $2 AND timestamp < $3
       GROUP BY visitor_id
     ),
     activity AS (
       SELECT visitor_id, date_trunc('week', timestamp) AS activity_week
       FROM events
       WHERE app_id = $1
       GROUP BY visitor_id, date_trunc('week', timestamp)
     )
     SELECT f.cohort_week, count(DISTINCT f.visitor_id)::int AS cohort_size,
            ${periodExprs}
     FROM first_seen f
     JOIN activity a ON a.visitor_id = f.visitor_id
     GROUP BY f.cohort_week
     ORDER BY f.cohort_week`,
    [params.appId, params.range.from, params.range.to],
  );

  const rows: CohortRow[] = result.rows.map((row) => {
    const cohortSize = Number(row.cohort_size);
    const periods = Array.from({ length: params.periods }, (_, offset) => {
      const count = Number(row[`period_${offset}`] ?? 0);
      return {
        offset,
        count,
        retention_rate: cohortSize > 0 ? Number((count / cohortSize).toFixed(4)) : 0,
      };
    });
    return { cohort_start: row.cohort_week, cohort_size: cohortSize, periods };
  });

  return { unit: 'week', rows };
};
