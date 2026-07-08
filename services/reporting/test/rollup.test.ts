import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Pool } from 'pg';
import { createPool } from '../src/db.js';
import { ensureSchema } from '../src/ensureSchema.js';
import { runConversionsReport } from '../src/reports/conversions.js';
import { ensureUpstreamSchema } from './testSchema.js';
import { daysAgo, insertEvent, uniqueAppId } from './fixtures.js';

let pool: Pool;
const appId = uniqueAppId();

beforeAll(async () => {
  pool = createPool();
  await ensureUpstreamSchema(pool);
  await ensureSchema(pool);

  await insertEvent(pool, {
    appId,
    eventName: 'signup',
    visitorId: 'r1',
    timestamp: daysAgo(20),
    source: 'google',
    medium: 'cpc',
    campaign: 'past',
  });
  await insertEvent(pool, {
    appId,
    eventName: 'signup',
    visitorId: 'r2',
    timestamp: daysAgo(20),
    source: 'google',
    medium: 'cpc',
    campaign: 'past',
  });

  await pool.query(
    `INSERT INTO event_daily_rollup (app_id, day, event_name, source, medium, campaign, event_count, revenue_sum)
     SELECT e.app_id, e.timestamp::date, e.event_name,
            e.marketing->>'utm_source', e.marketing->>'utm_medium', e.marketing->>'utm_campaign',
            count(*), 0
     FROM events e WHERE e.app_id = $1
     GROUP BY 1,2,3,4,5,6
     ON CONFLICT (app_id, day, event_name, source, medium, campaign)
     DO UPDATE SET event_count = EXCLUDED.event_count`,
    [appId],
  );
});

afterAll(async () => {
  await pool.query('DELETE FROM events WHERE app_id = $1', [appId]);
  await pool.query('DELETE FROM event_daily_rollup WHERE app_id = $1', [appId]);
  await pool.end();
});

describe('conversions report via rollup table', () => {
  it('reads from the rollup table when the whole range is in the past', async () => {
    const result = await runConversionsReport(pool, {
      appId,
      range: { from: daysAgo(25).toISOString(), to: daysAgo(15).toISOString() },
      groupBy: ['source'],
      pagination: { page: 1, pageSize: 50, offset: 0 },
    });
    expect(result.rows).toHaveLength(1);
    expect(result.rows[0].source).toBe('google');
    expect(result.rows[0].count).toBe(2);
  });
});
