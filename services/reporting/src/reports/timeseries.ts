import type { Pool } from 'pg';
import type { TimeRange } from '../query.js';

export interface TimeseriesParams {
  appId: string;
  range: TimeRange;
  conversionEvents: string[];
}

export interface TimeseriesPoint {
  date: string;
  events: number;
  conversions: number;
}

export interface TimeseriesResult {
  points: TimeseriesPoint[];
}

export const runTimeseriesReport = async (
  pool: Pool,
  params: TimeseriesParams,
): Promise<TimeseriesResult> => {
  const result = await pool.query<{ day: string; events: string; conversions: string }>(
    `SELECT date_trunc('day', "timestamp") AS day,
            count(*)::int AS events,
            count(*) FILTER (WHERE event_name = ANY($4::text[]))::int AS conversions
     FROM events
     WHERE app_id = $1 AND "timestamp" >= $2 AND "timestamp" < $3
     GROUP BY day
     ORDER BY day`,
    [params.appId, params.range.from, params.range.to, params.conversionEvents],
  );

  return {
    points: result.rows.map((row) => ({
      date: row.day,
      events: Number(row.events),
      conversions: Number(row.conversions),
    })),
  };
};
