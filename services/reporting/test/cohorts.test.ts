import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Pool } from 'pg';
import { createPool } from '../src/db.js';
import { runCohortReport } from '../src/reports/cohorts.js';
import { ensureUpstreamSchema } from './testSchema.js';
import { insertEvent, uniqueAppId } from './fixtures.js';

let pool: Pool;
const appId = uniqueAppId();

const weekStart = new Date('2026-05-04T00:00:00.000Z');
const addDays = (base: Date, n: number): Date => new Date(base.getTime() + n * 24 * 3600 * 1000);

beforeAll(async () => {
  pool = createPool();
  await ensureUpstreamSchema(pool);

  for (const visitor of ['c1', 'c2', 'c3']) {
    await insertEvent(pool, {
      appId,
      eventName: 'page_view',
      visitorId: visitor,
      timestamp: weekStart,
    });
  }
  await insertEvent(pool, {
    appId,
    eventName: 'page_view',
    visitorId: 'c1',
    timestamp: addDays(weekStart, 8),
  });
  await insertEvent(pool, {
    appId,
    eventName: 'page_view',
    visitorId: 'c2',
    timestamp: addDays(weekStart, 8),
  });
  await insertEvent(pool, {
    appId,
    eventName: 'page_view',
    visitorId: 'c1',
    timestamp: addDays(weekStart, 15),
  });
});

afterAll(async () => {
  await pool.query('DELETE FROM events WHERE app_id = $1', [appId]);
  await pool.end();
});

describe('cohort report', () => {
  it('groups visitors by their first-seen week and tracks return activity per period', async () => {
    const result = await runCohortReport(pool, {
      appId,
      range: { from: '2026-05-01T00:00:00.000Z', to: '2026-05-10T00:00:00.000Z' },
      periods: 3,
    });
    expect(result.rows).toHaveLength(1);
    const cohort = result.rows[0];
    expect(cohort.cohort_size).toBe(3);
    expect(cohort.periods[0].count).toBe(3);
    expect(cohort.periods[1].count).toBe(2);
    expect(cohort.periods[2].count).toBe(1);
    expect(cohort.periods[1].retention_rate).toBeCloseTo(2 / 3, 4);
  });
});
