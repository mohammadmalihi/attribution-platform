import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Pool } from 'pg';
import { createPool } from '../src/db.js';
import { runFunnelReport } from '../src/reports/funnel.js';
import { ensureUpstreamSchema } from './testSchema.js';
import { insertEvent, uniqueAppId } from './fixtures.js';

let pool: Pool;
const appId = uniqueAppId();

const base = new Date('2026-05-10T00:00:00.000Z');
const at = (hours: number): Date => new Date(base.getTime() + hours * 3600 * 1000);

beforeAll(async () => {
  pool = createPool();
  await ensureUpstreamSchema(pool);

  for (const visitor of ['f1', 'f2', 'f3', 'f4', 'f5']) {
    await insertEvent(pool, {
      appId,
      eventName: 'page_view',
      visitorId: visitor,
      timestamp: at(0),
    });
  }
  for (const visitor of ['f1', 'f2', 'f3']) {
    await insertEvent(pool, { appId, eventName: 'signup', visitorId: visitor, timestamp: at(1) });
  }
  for (const visitor of ['f1', 'f2']) {
    await insertEvent(pool, { appId, eventName: 'purchase', visitorId: visitor, timestamp: at(2) });
  }
  await insertEvent(pool, {
    appId,
    eventName: 'purchase',
    visitorId: 'f4',
    timestamp: at(0.5),
  });

  await insertEvent(pool, { appId, eventName: 'purchase', visitorId: 'f6', timestamp: at(0.1) });
  await insertEvent(pool, { appId, eventName: 'signup', visitorId: 'f6', timestamp: at(5) });
});

afterAll(async () => {
  await pool.query('DELETE FROM events WHERE app_id = $1', [appId]);
  await pool.end();
});

describe('funnel report', () => {
  it('counts sequential completions per step and computes conversion rates', async () => {
    const result = await runFunnelReport(pool, {
      appId,
      range: { from: '2026-05-01T00:00:00.000Z', to: '2026-05-20T00:00:00.000Z' },
      steps: ['page_view', 'signup', 'purchase'],
    });
    expect(result.steps.map((step) => step.count)).toEqual([5, 3, 2]);
    expect(result.steps[0].conversion_rate_from_start).toBe(1);
    expect(result.steps[1].conversion_rate_from_start).toBe(0.6);
    expect(result.steps[2].conversion_rate_from_start).toBe(0.4);
    expect(result.steps[2].conversion_rate_from_previous).toBeCloseTo(2 / 3, 4);
  });

  it('ignores a purchase that happened before the visitor signed up', async () => {
    const result = await runFunnelReport(pool, {
      appId,
      range: { from: '2026-05-01T00:00:00.000Z', to: '2026-05-20T00:00:00.000Z' },
      steps: ['signup', 'purchase'],
    });
    expect(result.steps[0].count).toBe(4);
    expect(result.steps[1].count).toBe(2);
  });
});
