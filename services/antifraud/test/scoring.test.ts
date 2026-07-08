import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';
import type { Pool } from 'pg';
import { createPool } from '../src/db.js';
import { ensureSchema } from '../src/ensureSchema.js';
import { scoreClick, scoreConversion } from '../src/scoring.js';
import { ensurePartition, ensureUpstreamSchema } from './testSchema.js';

let pool: Pool;
const appId = `test_${randomUUID().slice(0, 8)}`;

const insertClick = async (fields: {
  clickId: string;
  ip: string;
  userAgent: string;
  fingerprint: string;
  createdAt: Date;
}): Promise<void> => {
  await pool.query(
    `INSERT INTO clicks (click_id, app_id, ip, user_agent, fingerprint, created_at)
     VALUES ($1,$2,$3,$4,$5,$6)`,
    [
      fields.clickId,
      appId,
      fields.ip,
      fields.userAgent,
      fields.fingerprint,
      fields.createdAt.toISOString(),
    ],
  );
};

const insertEvent = async (fields: {
  eventId: string;
  eventName: string;
  timestamp: Date;
  properties?: Record<string, unknown>;
}): Promise<void> => {
  await ensurePartition(pool, fields.timestamp);
  await pool.query(
    `INSERT INTO events (event_id, app_id, event_name, visitor_id, session_id, "timestamp", sdk_version, schema_version, properties, payload)
     VALUES ($1,$2,$3,'v1','s1',$4,'test-1.0.0',1,$5,$6)
     ON CONFLICT (event_id, "timestamp") DO NOTHING`,
    [
      fields.eventId,
      appId,
      fields.eventName,
      fields.timestamp.toISOString(),
      JSON.stringify(fields.properties ?? {}),
      JSON.stringify({}),
    ],
  );
};

const insertAttributionResult = async (fields: {
  conversionEventId: string;
  clickId: string;
  attributedAt: Date;
}): Promise<void> => {
  await pool.query(
    `INSERT INTO attribution_results
       (id, app_id, conversion_event_id, conversion_event_name, click_id, result, method, model, attributed_at)
     VALUES ($1,$2,$3,'signup',$4,'matched','deterministic','last_touch',$5)`,
    [
      randomUUID(),
      appId,
      fields.conversionEventId,
      fields.clickId,
      fields.attributedAt.toISOString(),
    ],
  );
};

beforeAll(async () => {
  pool = createPool();
  await ensureUpstreamSchema(pool);
  await ensureSchema(pool);
});

afterAll(async () => {
  await pool.query('DELETE FROM clicks WHERE app_id = $1', [appId]);
  await pool.query('DELETE FROM events WHERE app_id = $1', [appId]);
  await pool.query('DELETE FROM attribution_results WHERE app_id = $1', [appId]);
  await pool.query('DELETE FROM fraud_flags WHERE app_id = $1', [appId]);
  await pool.end();
});

describe('scoreClick', () => {
  it('flags a click from a bot user agent', async () => {
    const clickId = randomUUID();
    await insertClick({
      clickId,
      ip: '10.0.0.1',
      userAgent: 'curl/8.0.1',
      fingerprint: 'fp1',
      createdAt: new Date(),
    });
    const flag = await scoreClick(pool, appId, clickId);
    expect(flag?.reasons).toContain('bot_user_agent');
    expect(flag?.isFraud).toBe(true);
  });

  it('does not flag a normal, low-velocity browser click', async () => {
    const clickId = randomUUID();
    await insertClick({
      clickId,
      ip: '10.0.0.2',
      userAgent: 'Mozilla/5.0 (Windows NT 10.0) Chrome/120 Safari/537.36',
      fingerprint: 'fp2',
      createdAt: new Date(),
    });
    const flag = await scoreClick(pool, appId, clickId);
    expect(flag?.isFraud).toBe(false);
    expect(flag?.reasons).toEqual([]);
  });

  it('flags IP velocity abuse when many clicks share an IP in the window', async () => {
    const ip = '10.0.0.3';
    for (let i = 0; i < 22; i += 1) {
      await insertClick({
        clickId: randomUUID(),
        ip,
        userAgent: 'Mozilla/5.0 (Windows NT 10.0) Chrome/120 Safari/537.36',
        fingerprint: `fp_velocity_${i}`,
        createdAt: new Date(),
      });
    }
    const lastClickId = randomUUID();
    await insertClick({
      clickId: lastClickId,
      ip,
      userAgent: 'Mozilla/5.0 (Windows NT 10.0) Chrome/120 Safari/537.36',
      fingerprint: 'fp_velocity_final',
      createdAt: new Date(),
    });
    const flag = await scoreClick(pool, appId, lastClickId);
    expect(flag?.reasons).toContain('ip_velocity_exceeded');
  });

  it('returns null for an unknown click', async () => {
    const flag = await scoreClick(pool, appId, randomUUID());
    expect(flag).toBeNull();
  });
});

describe('scoreConversion', () => {
  it('flags a conversion that happens implausibly fast after its click', async () => {
    const clickId = randomUUID();
    const clickAt = new Date('2026-07-01T00:00:00.000Z');
    await insertClick({
      clickId,
      ip: '10.0.1.1',
      userAgent: 'Mozilla/5.0 (Windows NT 10.0) Chrome/120 Safari/537.36',
      fingerprint: 'fp_conv_1',
      createdAt: clickAt,
    });
    const conversionEventId = randomUUID();
    const conversionAt = new Date('2026-07-01T00:00:00.500Z');
    await insertEvent({ eventId: conversionEventId, eventName: 'signup', timestamp: conversionAt });
    await insertAttributionResult({ conversionEventId, clickId, attributedAt: conversionAt });

    const flag = await scoreConversion(pool, appId, conversionEventId);
    expect(flag?.reasons).toContain('too_fast_conversion');
    expect(flag?.isFraud).toBe(true);
  });

  it('flags a purchase with an invalid receipt', async () => {
    const eventId = randomUUID();
    await insertEvent({
      eventId,
      eventName: 'purchase',
      timestamp: new Date(),
      properties: { amount: -5, currency: 'US' },
    });
    const flag = await scoreConversion(pool, appId, eventId);
    expect(flag?.reasons).toContain('non_positive_amount');
    expect(flag?.reasons).toContain('invalid_currency');
  });

  it('flags a duplicate transaction id across two purchases', async () => {
    const transactionId = `txn_${randomUUID()}`;
    const firstEventId = randomUUID();
    const secondEventId = randomUUID();
    await insertEvent({
      eventId: firstEventId,
      eventName: 'purchase',
      timestamp: new Date(),
      properties: { amount: 10, currency: 'USD', transaction_id: transactionId },
    });
    await insertEvent({
      eventId: secondEventId,
      eventName: 'purchase',
      timestamp: new Date(),
      properties: { amount: 10, currency: 'USD', transaction_id: transactionId },
    });

    const flag = await scoreConversion(pool, appId, secondEventId);
    expect(flag?.reasons).toContain('duplicate_transaction');
  });

  it('does not flag a legitimate signup with plausible timing', async () => {
    const clickId = randomUUID();
    const clickAt = new Date('2026-07-02T00:00:00.000Z');
    await insertClick({
      clickId,
      ip: '10.0.1.2',
      userAgent: 'Mozilla/5.0 (Windows NT 10.0) Chrome/120 Safari/537.36',
      fingerprint: 'fp_conv_clean',
      createdAt: clickAt,
    });
    const conversionEventId = randomUUID();
    const conversionAt = new Date('2026-07-02T00:10:00.000Z');
    await insertEvent({ eventId: conversionEventId, eventName: 'signup', timestamp: conversionAt });
    await insertAttributionResult({ conversionEventId, clickId, attributedAt: conversionAt });

    const flag = await scoreConversion(pool, appId, conversionEventId);
    expect(flag?.isFraud).toBe(false);
  });

  it('returns null for an unknown conversion', async () => {
    const flag = await scoreConversion(pool, appId, randomUUID());
    expect(flag).toBeNull();
  });
});
