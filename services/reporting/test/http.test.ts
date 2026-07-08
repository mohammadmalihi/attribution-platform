import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import type { Pool } from 'pg';
import type { Redis } from 'ioredis';
import { createPool } from '../src/db.js';
import { createRedis } from '../src/redis.js';
import { ensureSchema } from '../src/ensureSchema.js';
import { buildApp } from '../src/app.js';
import { ensureUpstreamSchema, seedApp } from './testSchema.js';
import { daysAgo, insertEvent, uniqueAppId } from './fixtures.js';

let pool: Pool;
let redis: Redis;
let app: FastifyInstance;
const appId = uniqueAppId();
const appKey = `key_${appId}`;
const otherAppId = uniqueAppId();
const otherAppKey = `key_${otherAppId}`;

beforeAll(async () => {
  pool = createPool();
  await ensureUpstreamSchema(pool);
  await ensureSchema(pool);
  await seedApp(pool, appId, appKey);
  await seedApp(pool, otherAppId, otherAppKey);

  await insertEvent(pool, {
    appId,
    eventName: 'signup',
    visitorId: 'h1',
    timestamp: daysAgo(1),
    source: 'google',
    medium: 'cpc',
    campaign: 'x',
  });
  await insertEvent(pool, {
    appId: otherAppId,
    eventName: 'signup',
    visitorId: 'oh1',
    timestamp: daysAgo(1),
    source: 'facebook',
    medium: 'cpc',
    campaign: 'y',
  });

  redis = createRedis();
  app = await buildApp({ pool, redis });
  await app.ready();
});

afterAll(async () => {
  await pool.query('DELETE FROM events WHERE app_id = ANY($1::text[])', [[appId, otherAppId]]);
  await pool.query('DELETE FROM app_keys WHERE app_key = ANY($1::text[])', [[appKey, otherAppKey]]);
  await pool.query('DELETE FROM apps WHERE app_id = ANY($1::text[])', [[appId, otherAppId]]);
  await app.close();
  await redis.quit();
  await pool.end();
});

describe('reporting API over HTTP', () => {
  it('rejects requests without a valid app key', async () => {
    const res = await app.inject({ method: 'GET', url: '/v1/reports/conversions' });
    expect(res.statusCode).toBe(401);
  });

  it('returns only the requesting app data, not other apps', async () => {
    const res = await app.inject({
      method: 'GET',
      url: `/v1/reports/conversions?from=${daysAgo(7).toISOString()}&group_by=source`,
      headers: { 'x-api-key': appKey },
    });
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.rows.some((row: { source: string }) => row.source === 'google')).toBe(true);
    expect(body.rows.some((row: { source: string }) => row.source === 'facebook')).toBe(false);
  });

  it('serves the funnel report over POST', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/v1/reports/funnel',
      headers: { 'x-api-key': appKey, 'content-type': 'application/json' },
      payload: { steps: ['signup'], from: daysAgo(7).toISOString() },
    });
    expect(res.statusCode).toBe(200);
    expect(res.json().steps[0].count).toBe(1);
  });

  it('serves swagger docs', async () => {
    const res = await app.inject({ method: 'GET', url: '/docs/json' });
    expect(res.statusCode).toBe(200);
    const spec = res.json();
    expect(Object.keys(spec.paths)).toEqual(
      expect.arrayContaining([
        '/v1/reports/conversions',
        '/v1/reports/retention',
        '/v1/reports/funnel',
      ]),
    );
  });
});
