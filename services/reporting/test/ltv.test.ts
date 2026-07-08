import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Pool } from 'pg';
import { createPool } from '../src/db.js';
import { ensureSchema } from '../src/ensureSchema.js';
import { runLtvReport } from '../src/reports/ltv.js';
import { ensureUpstreamSchema } from './testSchema.js';
import { daysAgo, insertAttributionResult, insertEvent, uniqueAppId } from './fixtures.js';

let pool: Pool;
const appId = uniqueAppId();

beforeAll(async () => {
  pool = createPool();
  await ensureUpstreamSchema(pool);
  await ensureSchema(pool);

  for (const [visitor, amount] of [
    ['p1', 50],
    ['p2', 30],
  ] as const) {
    const purchaseId = await insertEvent(pool, {
      appId,
      eventName: 'purchase',
      visitorId: visitor,
      timestamp: daysAgo(3),
      source: 'google',
      medium: 'cpc',
      campaign: 'summer',
      properties: { amount, currency: 'USD' },
    });
    await insertAttributionResult(pool, {
      appId,
      conversionEventId: purchaseId,
      conversionEventName: 'purchase',
      visitorId: visitor,
      source: 'google',
      medium: 'cpc',
      campaign: 'summer',
      attributedAt: daysAgo(3),
    });
  }

  const purchaseId = await insertEvent(pool, {
    appId,
    eventName: 'purchase',
    visitorId: 'p3',
    timestamp: daysAgo(2),
    source: 'newsletter',
    medium: 'email',
    campaign: 'digest',
    properties: { amount: 20, currency: 'USD' },
  });
  await insertAttributionResult(pool, {
    appId,
    conversionEventId: purchaseId,
    conversionEventName: 'purchase',
    visitorId: 'p3',
    source: 'newsletter',
    medium: 'email',
    campaign: 'digest',
    attributedAt: daysAgo(2),
  });

  await pool.query(
    `INSERT INTO campaign_spend (app_id, campaign, day, spend) VALUES ($1, 'summer', $2::date, 40)
     ON CONFLICT (app_id, campaign, day) DO UPDATE SET spend = EXCLUDED.spend`,
    [appId, daysAgo(3).toISOString().slice(0, 10)],
  );
});

afterAll(async () => {
  await pool.query('DELETE FROM events WHERE app_id = $1', [appId]);
  await pool.query('DELETE FROM attribution_results WHERE app_id = $1', [appId]);
  await pool.query('DELETE FROM campaign_spend WHERE app_id = $1', [appId]);
  await pool.end();
});

describe('ltv report', () => {
  it('computes revenue, customers, and ltv per campaign', async () => {
    const result = await runLtvReport(pool, {
      appId,
      range: { from: daysAgo(7).toISOString(), to: new Date().toISOString() },
      groupBy: 'campaign',
    });
    const byCampaign = new Map(result.rows.map((row) => [row.key, row]));
    const summer = byCampaign.get('summer')!;
    expect(summer.revenue).toBe(80);
    expect(summer.customers).toBe(2);
    expect(summer.ltv).toBe(40);

    const digest = byCampaign.get('digest')!;
    expect(digest.revenue).toBe(20);
    expect(digest.customers).toBe(1);
    expect(digest.spend).toBeNull();
    expect(digest.roas).toBeNull();
  });

  it('computes roas when campaign_spend data is available', async () => {
    const result = await runLtvReport(pool, {
      appId,
      range: { from: daysAgo(7).toISOString(), to: new Date().toISOString() },
      groupBy: 'campaign',
    });
    const summer = result.rows.find((row) => row.key === 'summer')!;
    expect(summer.spend).toBe(40);
    expect(summer.roas).toBe(2);
  });
});
