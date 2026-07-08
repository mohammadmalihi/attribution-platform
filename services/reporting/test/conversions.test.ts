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
    visitorId: 'v1',
    timestamp: daysAgo(2),
    source: 'google',
    medium: 'cpc',
    campaign: 'summer',
  });
  await insertEvent(pool, {
    appId,
    eventName: 'signup',
    visitorId: 'v2',
    timestamp: daysAgo(2),
    source: 'google',
    medium: 'cpc',
    campaign: 'summer',
  });
  await insertEvent(pool, {
    appId,
    eventName: 'signup',
    visitorId: 'v3',
    timestamp: daysAgo(1),
    source: 'newsletter',
    medium: 'email',
    campaign: 'digest',
  });
  await insertEvent(pool, {
    appId,
    eventName: 'purchase',
    visitorId: 'v1',
    timestamp: daysAgo(1),
    source: 'google',
    medium: 'cpc',
    campaign: 'summer',
    properties: { amount: 10, currency: 'USD' },
  });
});

afterAll(async () => {
  await pool.query('DELETE FROM events WHERE app_id = $1', [appId]);
  await pool.end();
});

describe('conversions report', () => {
  it('counts events grouped by source', async () => {
    const result = await runConversionsReport(pool, {
      appId,
      range: { from: daysAgo(7).toISOString(), to: new Date().toISOString() },
      groupBy: ['source'],
      pagination: { page: 1, pageSize: 50, offset: 0 },
    });
    const bySource = new Map(result.rows.map((row) => [row.source, row.count]));
    expect(bySource.get('google')).toBe(3);
    expect(bySource.get('newsletter')).toBe(1);
    expect(result.total).toBe(2);
  });

  it('filters by event_names', async () => {
    const result = await runConversionsReport(pool, {
      appId,
      range: { from: daysAgo(7).toISOString(), to: new Date().toISOString() },
      groupBy: ['source'],
      eventNames: ['purchase'],
      pagination: { page: 1, pageSize: 50, offset: 0 },
    });
    expect(result.rows).toHaveLength(1);
    expect(result.rows[0].source).toBe('google');
    expect(result.rows[0].count).toBe(1);
  });

  it('groups by multiple dimensions', async () => {
    const result = await runConversionsReport(pool, {
      appId,
      range: { from: daysAgo(7).toISOString(), to: new Date().toISOString() },
      groupBy: ['source', 'event_name'],
      pagination: { page: 1, pageSize: 50, offset: 0 },
    });
    const purchaseRow = result.rows.find((row) => row.event_name === 'purchase');
    expect(purchaseRow?.source).toBe('google');
    expect(purchaseRow?.count).toBe(1);
  });

  it('paginates results', async () => {
    const page1 = await runConversionsReport(pool, {
      appId,
      range: { from: daysAgo(7).toISOString(), to: new Date().toISOString() },
      groupBy: ['source'],
      pagination: { page: 1, pageSize: 1, offset: 0 },
    });
    expect(page1.rows).toHaveLength(1);
    expect(page1.total).toBe(2);
  });
});
