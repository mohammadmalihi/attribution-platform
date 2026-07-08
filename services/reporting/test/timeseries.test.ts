import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Pool } from 'pg';
import { createPool } from '../src/db.js';
import { runTimeseriesReport } from '../src/reports/timeseries.js';
import { ensureUpstreamSchema } from './testSchema.js';
import { daysAgo, insertEvent, uniqueAppId } from './fixtures.js';

let pool: Pool;
const appId = uniqueAppId();

beforeAll(async () => {
  pool = createPool();
  await ensureUpstreamSchema(pool);

  await insertEvent(pool, {
    appId,
    eventName: 'page_view',
    visitorId: 't1',
    timestamp: daysAgo(2),
  });
  await insertEvent(pool, {
    appId,
    eventName: 'page_view',
    visitorId: 't2',
    timestamp: daysAgo(2),
  });
  await insertEvent(pool, { appId, eventName: 'signup', visitorId: 't1', timestamp: daysAgo(2) });
  await insertEvent(pool, { appId, eventName: 'purchase', visitorId: 't1', timestamp: daysAgo(1) });
});

afterAll(async () => {
  await pool.query('DELETE FROM events WHERE app_id = $1', [appId]);
  await pool.end();
});

describe('timeseries report', () => {
  it('buckets events and conversions per day', async () => {
    const result = await runTimeseriesReport(pool, {
      appId,
      range: { from: daysAgo(5).toISOString(), to: new Date().toISOString() },
      conversionEvents: ['signup', 'purchase'],
    });
    expect(result.points).toHaveLength(2);
    const [dayOne, dayTwo] = result.points;
    expect(dayOne.events).toBe(3);
    expect(dayOne.conversions).toBe(1);
    expect(dayTwo.events).toBe(1);
    expect(dayTwo.conversions).toBe(1);
  });
});
