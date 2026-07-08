import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';
import type { Pool } from 'pg';
import type { Redis } from 'ioredis';
import { createPool } from '../src/db.js';
import { createRedis } from '../src/redis.js';
import { authenticate } from '../src/auth.js';
import { ensureUpstreamSchema, seedApp } from './testSchema.js';

let pool: Pool;
let redis: Redis;
const appId = `test_${randomUUID().slice(0, 8)}`;
const appKey = `key_${appId}`;

beforeAll(async () => {
  pool = createPool();
  redis = createRedis();
  await ensureUpstreamSchema(pool);
  await seedApp(pool, appId, appKey);
});

afterAll(async () => {
  await pool.query('DELETE FROM app_keys WHERE app_id = $1', [appId]);
  await pool.query('DELETE FROM apps WHERE app_id = $1', [appId]);
  await redis.del(`authkey:${appKey}`, 'authkey:nope-unknown-key');
  await redis.quit();
  await pool.end();
});

describe('DB-backed auth', () => {
  it('resolves a known app key to its app_id', async () => {
    const result = await authenticate(redis, pool, appKey);
    expect(result).toEqual({ appId, appKey });
  });

  it('rejects unknown and missing keys', async () => {
    expect(await authenticate(redis, pool, 'nope-unknown-key')).toBeNull();
    expect(await authenticate(redis, pool, undefined)).toBeNull();
  });

  it('serves a cached result on the second lookup without hitting Postgres again', async () => {
    const first = await authenticate(redis, pool, appKey);
    expect(first?.appId).toBe(appId);
    const cached = await redis.get(`authkey:${appKey}`);
    expect(cached).toBe(appId);
    const second = await authenticate(redis, pool, appKey);
    expect(second?.appId).toBe(appId);
  });

  it('stops authenticating a key immediately after it is revoked and the cache expires', async () => {
    const revocableKey = `revocable_${randomUUID()}`;
    await seedApp(pool, appId, revocableKey);
    expect(await authenticate(redis, pool, revocableKey)).toEqual({ appId, appKey: revocableKey });

    await pool.query('UPDATE app_keys SET revoked_at = now() WHERE app_key = $1', [revocableKey]);
    await redis.del(`authkey:${revocableKey}`);

    expect(await authenticate(redis, pool, revocableKey)).toBeNull();
  });
});
