import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Pool } from 'pg';
import { createPool } from '../src/db.js';
import { ensureSchema } from '../src/ensureSchema.js';
import { runRetentionReport } from '../src/reports/retention.js';
import { ensureUpstreamSchema } from './testSchema.js';
import { insertAttributionResult, insertEvent, uniqueAppId } from './fixtures.js';

let pool: Pool;
const appId = uniqueAppId();

const day0 = new Date('2026-05-01T00:00:00.000Z');
const addDays = (base: Date, n: number): Date => new Date(base.getTime() + n * 24 * 3600 * 1000);

beforeAll(async () => {
  pool = createPool();
  await ensureUpstreamSchema(pool);
  await ensureSchema(pool);

  const visitors = ['u1', 'u2', 'u3', 'u4'];
  for (const visitor of visitors) {
    const signupId = await insertEvent(pool, {
      appId,
      eventName: 'signup',
      visitorId: visitor,
      timestamp: day0,
      source: 'google',
      medium: 'cpc',
      campaign: 'x',
    });
    await insertAttributionResult(pool, {
      appId,
      conversionEventId: signupId,
      conversionEventName: 'signup',
      visitorId: visitor,
      source: 'google',
      medium: 'cpc',
      campaign: 'x',
      attributedAt: day0,
    });
  }

  await insertEvent(pool, {
    appId,
    eventName: 'page_view',
    visitorId: 'u1',
    timestamp: addDays(day0, 1),
  });
  await insertEvent(pool, {
    appId,
    eventName: 'page_view',
    visitorId: 'u2',
    timestamp: addDays(day0, 1),
  });
  await insertEvent(pool, {
    appId,
    eventName: 'page_view',
    visitorId: 'u1',
    timestamp: addDays(day0, 7),
  });
  await insertEvent(pool, {
    appId,
    eventName: 'page_view',
    visitorId: 'u1',
    timestamp: addDays(day0, 30),
  });
});

afterAll(async () => {
  await pool.query('DELETE FROM events WHERE app_id = $1', [appId]);
  await pool.query('DELETE FROM attribution_results WHERE app_id = $1', [appId]);
  await pool.end();
});

describe('retention report', () => {
  it('computes day 1/7/30 retention counts and rates for a 4-person cohort', async () => {
    const result = await runRetentionReport(pool, {
      appId,
      range: { from: '2026-04-25T00:00:00.000Z', to: '2026-05-05T00:00:00.000Z' },
      groupBySource: true,
    });
    expect(result.windows).toEqual([1, 7, 30]);
    expect(result.rows).toHaveLength(1);
    const row = result.rows[0];
    expect(row.source).toBe('google');
    expect(row.cohort_size).toBe(4);
    expect(row.retained['1']).toBe(2);
    expect(row.retained['7']).toBe(1);
    expect(row.retained['30']).toBe(1);
    expect(row.retention_rate['1']).toBe(0.5);
    expect(row.retention_rate['7']).toBe(0.25);
  });

  it('ungrouped mode collapses all sources into one row', async () => {
    const result = await runRetentionReport(pool, {
      appId,
      range: { from: '2026-04-25T00:00:00.000Z', to: '2026-05-05T00:00:00.000Z' },
      groupBySource: false,
    });
    expect(result.rows).toHaveLength(1);
    expect(result.rows[0].source).toBeNull();
    expect(result.rows[0].cohort_size).toBe(4);
  });
});
