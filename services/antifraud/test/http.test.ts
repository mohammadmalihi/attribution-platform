import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import type { Pool } from 'pg';
import { createPool } from '../src/db.js';
import { ensureSchema } from '../src/ensureSchema.js';
import { buildApp } from '../src/app.js';
import { ensureUpstreamSchema, seedApp } from './testSchema.js';

let pool: Pool;
let app: FastifyInstance;
const appId = `test_${randomUUID().slice(0, 8)}`;
const appKey = `key_${appId}`;

beforeAll(async () => {
  pool = createPool();
  await ensureUpstreamSchema(pool);
  await ensureSchema(pool);
  await seedApp(pool, appId, appKey);

  await pool.query(
    `INSERT INTO clicks (click_id, app_id, ip, user_agent, fingerprint, created_at)
     VALUES ($1,$2,'10.9.9.9','curl/8.0','fp_http',now())`,
    [randomUUID(), appId],
  );

  app = await buildApp({ pool });
  await app.ready();
});

afterAll(async () => {
  await pool.query('DELETE FROM clicks WHERE app_id = $1', [appId]);
  await pool.query('DELETE FROM fraud_flags WHERE app_id = $1', [appId]);
  await pool.query('DELETE FROM app_keys WHERE app_id = $1', [appId]);
  await pool.query('DELETE FROM apps WHERE app_id = $1', [appId]);
  await app.close();
  await pool.end();
});

describe('antifraud API', () => {
  it('rejects requests without a valid app key', async () => {
    const res = await app.inject({ method: 'GET', url: '/v1/fraud/flags' });
    expect(res.statusCode).toBe(401);
  });

  it('scores a click and lists it in flags afterward', async () => {
    const clickRow = await pool.query<{ click_id: string }>(
      'SELECT click_id FROM clicks WHERE app_id = $1 LIMIT 1',
      [appId],
    );
    const clickId = clickRow.rows[0]!.click_id;

    const checkRes = await app.inject({
      method: 'POST',
      url: '/v1/fraud/check-click',
      headers: { 'x-api-key': appKey, 'content-type': 'application/json' },
      payload: { click_id: clickId },
    });
    expect(checkRes.statusCode).toBe(200);
    expect(checkRes.json().isFraud).toBe(true);

    const listRes = await app.inject({
      method: 'GET',
      url: '/v1/fraud/flags?entity_type=click',
      headers: { 'x-api-key': appKey },
    });
    expect(listRes.statusCode).toBe(200);
    expect(
      listRes.json().flags.some((flag: { entityId: string }) => flag.entityId === clickId),
    ).toBe(true);
  });

  it('returns 404 for an unknown click', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/v1/fraud/check-click',
      headers: { 'x-api-key': appKey, 'content-type': 'application/json' },
      payload: { click_id: randomUUID() },
    });
    expect(res.statusCode).toBe(404);
  });

  it('serves swagger docs without auth', async () => {
    const res = await app.inject({ method: 'GET', url: '/docs/json' });
    expect(res.statusCode).toBe(200);
  });
});
