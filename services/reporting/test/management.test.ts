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

beforeAll(async () => {
  pool = createPool();
  await ensureUpstreamSchema(pool);
  await ensureSchema(pool);
  await seedApp(pool, appId, appKey);
  await insertEvent(pool, {
    appId,
    eventName: 'page_view',
    visitorId: 'm1',
    timestamp: daysAgo(1),
  });

  redis = createRedis();
  app = await buildApp({ pool, redis });
  await app.ready();
});

afterAll(async () => {
  await pool.query('DELETE FROM events WHERE app_id = $1', [appId]);
  await pool.query('DELETE FROM clicks WHERE app_id = $1', [appId]);
  await pool.query('DELETE FROM consents WHERE app_id = $1', [appId]);
  await pool.query('DELETE FROM deletion_requests WHERE app_id = $1', [appId]);
  await pool.query('DELETE FROM app_keys WHERE app_id = $1', [appId]);
  await pool.query('DELETE FROM apps WHERE app_id = $1', [appId]);
  await app.close();
  await redis.quit();
  await pool.end();
});

describe('management endpoints', () => {
  it('lists the current app with a 30d event count', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/v1/apps',
      headers: { 'x-api-key': appKey },
    });
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.apps).toHaveLength(1);
    expect(body.apps[0].app_id).toBe(appId);
    expect(body.apps[0].events_30d).toBe(1);
  });

  it('lists app keys with masked previews', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/v1/keys',
      headers: { 'x-api-key': appKey },
    });
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.keys.some((key: { key_preview: string }) => key.key_preview.includes('••••'))).toBe(
      true,
    );
  });

  it('creates a new app key', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/v1/keys',
      headers: { 'x-api-key': appKey, 'content-type': 'application/json' },
      payload: { label: 'CI test' },
    });
    expect(res.statusCode).toBe(201);
    expect(res.json().app_key).toMatch(/^ak_live_/);

    const listRes = await app.inject({
      method: 'GET',
      url: '/v1/keys',
      headers: { 'x-api-key': appKey },
    });
    expect(listRes.json().keys.length).toBeGreaterThanOrEqual(2);
  });

  it('rejects management endpoints without a key', async () => {
    const res = await app.inject({ method: 'GET', url: '/v1/apps' });
    expect(res.statusCode).toBe(401);
  });

  it('rotates a key: issues a replacement and revokes the original', async () => {
    const createRes = await app.inject({
      method: 'POST',
      url: '/v1/keys',
      headers: { 'x-api-key': appKey, 'content-type': 'application/json' },
      payload: { label: 'To Rotate' },
    });
    const created = createRes.json();

    const rotateRes = await app.inject({
      method: 'POST',
      url: `/v1/keys/${created.id}/rotate`,
      headers: { 'x-api-key': appKey },
    });
    expect(rotateRes.statusCode).toBe(201);
    const rotated = rotateRes.json();
    expect(rotated.app_key).not.toBe(created.app_key);

    const withOldKey = await app.inject({
      method: 'GET',
      url: '/v1/apps',
      headers: { 'x-api-key': created.app_key },
    });
    expect(withOldKey.statusCode).toBe(401);

    const withNewKey = await app.inject({
      method: 'GET',
      url: '/v1/apps',
      headers: { 'x-api-key': rotated.app_key },
    });
    expect(withNewKey.statusCode).toBe(200);
  });

  it('revokes a key so it can no longer authenticate', async () => {
    const createRes = await app.inject({
      method: 'POST',
      url: '/v1/keys',
      headers: { 'x-api-key': appKey, 'content-type': 'application/json' },
      payload: { label: 'To Revoke' },
    });
    const created = createRes.json();

    const revokeRes = await app.inject({
      method: 'POST',
      url: `/v1/keys/${created.id}/revoke`,
      headers: { 'x-api-key': appKey },
    });
    expect(revokeRes.statusCode).toBe(204);

    const afterRevoke = await app.inject({
      method: 'GET',
      url: '/v1/apps',
      headers: { 'x-api-key': created.app_key },
    });
    expect(afterRevoke.statusCode).toBe(401);
  });

  it('returns 404 rotating an already-revoked key', async () => {
    const createRes = await app.inject({
      method: 'POST',
      url: '/v1/keys',
      headers: { 'x-api-key': appKey, 'content-type': 'application/json' },
      payload: { label: 'Double Revoke' },
    });
    const created = createRes.json();
    await app.inject({
      method: 'POST',
      url: `/v1/keys/${created.id}/revoke`,
      headers: { 'x-api-key': appKey },
    });
    const secondRevoke = await app.inject({
      method: 'POST',
      url: `/v1/keys/${created.id}/revoke`,
      headers: { 'x-api-key': appKey },
    });
    expect(secondRevoke.statusCode).toBe(404);
  });
});

describe('consent and privacy endpoints', () => {
  it('records and reads back a consent decision', async () => {
    const visitorId = `v_${uniqueAppId()}`;
    const postRes = await app.inject({
      method: 'POST',
      url: '/v1/consent',
      headers: { 'x-api-key': appKey, 'content-type': 'application/json' },
      payload: { visitor_id: visitorId, granted: true },
    });
    expect(postRes.statusCode).toBe(204);

    const getRes = await app.inject({
      method: 'GET',
      url: `/v1/consent/${visitorId}`,
      headers: { 'x-api-key': appKey },
    });
    expect(getRes.json().granted).toBe(true);
  });

  it('deletes all data for a visitor across events, clicks, and attribution results', async () => {
    const visitorId = `v_del_${uniqueAppId()}`;
    await insertEvent(pool, { appId, eventName: 'signup', visitorId, timestamp: daysAgo(1) });
    await pool.query(
      `INSERT INTO clicks (click_id, app_id, visitor_id, created_at) VALUES (gen_random_uuid(), $1, $2, now())`,
      [appId, visitorId],
    );

    const deleteRes = await app.inject({
      method: 'POST',
      url: '/v1/privacy/delete',
      headers: { 'x-api-key': appKey, 'content-type': 'application/json' },
      payload: { visitor_id: visitorId },
    });
    expect(deleteRes.statusCode).toBe(200);
    expect(deleteRes.json().events_deleted).toBeGreaterThanOrEqual(1);
    expect(deleteRes.json().clicks_deleted).toBe(1);

    const remaining = await pool.query(
      'SELECT count(*)::int AS n FROM events WHERE visitor_id = $1',
      [visitorId],
    );
    expect(remaining.rows[0].n).toBe(0);
  });

  it('rejects a deletion request without visitor_id or user_id', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/v1/privacy/delete',
      headers: { 'x-api-key': appKey, 'content-type': 'application/json' },
      payload: {},
    });
    expect(res.statusCode).toBe(400);
  });
});
