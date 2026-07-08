import type { Pool } from 'pg';
import type { TimeRange } from '../query.js';

export interface FunnelParams {
  appId: string;
  range: TimeRange;
  steps: string[];
}

export interface FunnelStepResult {
  event_name: string;
  count: number;
  conversion_rate_from_start: number;
  conversion_rate_from_previous: number;
}

export interface FunnelResult {
  steps: FunnelStepResult[];
}

interface VisitorProgress {
  visitor_id: string;
  ts: string;
}

export const runFunnelReport = async (pool: Pool, params: FunnelParams): Promise<FunnelResult> => {
  if (params.steps.length === 0) {
    return { steps: [] };
  }

  const first = await pool.query<VisitorProgress>(
    `SELECT visitor_id, min(timestamp) AS ts
     FROM events
     WHERE app_id = $1 AND event_name = $2 AND timestamp >= $3 AND timestamp < $4
     GROUP BY visitor_id`,
    [params.appId, params.steps[0], params.range.from, params.range.to],
  );

  let current = first.rows;
  const counts: number[] = [current.length];

  for (let index = 1; index < params.steps.length; index += 1) {
    if (current.length === 0) {
      counts.push(0);
      continue;
    }
    const visitorIds = current.map((row) => row.visitor_id);
    const priorTimestamps = current.map((row) => row.ts);

    const next = await pool.query<VisitorProgress>(
      `SELECT e.visitor_id, min(e.timestamp) AS ts
       FROM events e
       JOIN unnest($4::text[], $5::timestamptz[]) AS prior(visitor_id, ts)
         ON prior.visitor_id = e.visitor_id
       WHERE e.app_id = $1
         AND e.event_name = $2
         AND e.timestamp < $3
         AND e.timestamp > prior.ts
       GROUP BY e.visitor_id`,
      [params.appId, params.steps[index], params.range.to, visitorIds, priorTimestamps],
    );

    current = next.rows;
    counts.push(current.length);
  }

  const startCount = counts[0] || 0;
  const steps: FunnelStepResult[] = params.steps.map((eventName, index) => {
    const count = counts[index] ?? 0;
    const previousCount = index === 0 ? count : (counts[index - 1] ?? 0);
    return {
      event_name: eventName,
      count,
      conversion_rate_from_start: startCount > 0 ? Number((count / startCount).toFixed(4)) : 0,
      conversion_rate_from_previous:
        index === 0 ? 1 : previousCount > 0 ? Number((count / previousCount).toFixed(4)) : 0,
    };
  });

  return { steps };
};
