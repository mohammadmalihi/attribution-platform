import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import type { Pool } from 'pg';
import type { Redis } from 'ioredis';
import type { Queue } from 'bullmq';
import { eventEnvelopeDefaults } from '@attribution/event-schema';
import { createPool, ensureSchema } from '../src/db.js';
import { createRedis } from '../src/redis.js';
import { createClickStore } from '../src/clickStore.js';
import { buildApp } from '../src/app.js';
import { createWebhookQueue, signPayload } from '../src/webhookDelivery.js';

let pool: Pool;
let redis: Redis;
let app: FastifyInstance;
let webhookQueue: Queue;
const authHeaders = { 'x-api-key': 'dev-key-123', 'content-type': 'application/json' };

beforeAll(async () => {
  pool = createPool();
  await ensureSchema(pool);
  redis = createRedis();
  webhookQueue = createWebhookQueue(redis);
  app = await buildApp({ pool, redis, store: createClickStore(pool, redis), webhookQueue });
  await app.ready();
});

afterAll(async () => {
  await webhookQueue.obliterate({ force: true });
  await webhookQueue.close();
  await pool.query("DELETE FROM webhooks WHERE app_id = 'app_demo'");
  await pool.query("DELETE FROM tracking_links WHERE app_id = 'app_demo'");
  await pool.query("DELETE FROM clicks WHERE app_id = 'app_demo'");
  await pool.query("DELETE FROM attribution_results WHERE app_id = 'app_demo'");
  await app.close();
  await redis.quit();
  await pool.end();
});

describe('webhook management', () => {
  it('creates, lists, and deletes a webhook', async () => {
    const createRes = await app.inject({
      method: 'POST',
      url: '/v1/webhooks',
      headers: authHeaders,
      payload: { url: 'https://example.com/postback' },
    });
    expect(createRes.statusCode).toBe(201);
    const created = createRes.json();
    expect(created.secret).toBeTruthy();

    const listRes = await app.inject({ method: 'GET', url: '/v1/webhooks', headers: authHeaders });
    expect(listRes.json().webhooks.some((w: { id: string }) => w.id === created.id)).toBe(true);

    const deleteRes = await app.inject({
      method: 'DELETE',
      url: `/v1/webhooks/${created.id}`,
      headers: { 'x-api-key': 'dev-key-123' },
    });
    expect(deleteRes.statusCode).toBe(204);

    const afterDelete = await app.inject({
      method: 'GET',
      url: '/v1/webhooks',
      headers: authHeaders,
    });
    expect(afterDelete.json().webhooks.some((w: { id: string }) => w.id === created.id)).toBe(
      false,
    );
  });

  it('rejects webhook creation without an app key', async () => {
    const res = await app.inject({ method: 'POST', url: '/v1/webhooks', payload: { url: 'x' } });
    expect(res.statusCode).toBe(401);
  });
});

describe('webhook signature', () => {
  it('produces a stable HMAC-SHA256 hex signature', () => {
    const signature = signPayload('secret', '{"a":1}');
    expect(signature).toMatch(/^[0-9a-f]{64}$/);
    expect(signPayload('secret', '{"a":1}')).toBe(signature);
    expect(signPayload('other', '{"a":1}')).not.toBe(signature);
  });
});

describe('webhook delivery enqueue', () => {
  it('enqueues a delivery job when a registered conversion triggers an attribution result', async () => {
    const createRes = await app.inject({
      method: 'POST',
      url: '/v1/webhooks',
      headers: authHeaders,
      payload: { url: 'https://example.com/postback' },
    });
    const webhookId = createRes.json().id;

    const conversion = {
      ...eventEnvelopeDefaults(),
      event_name: 'signup',
      visitor_id: `v_wh_${randomUUID()}`,
      session_id: 's_wh',
      sdk_version: 'web-1.0.0',
      properties: {},
    };

    const res = await app.inject({
      method: 'POST',
      url: '/v1/attribute',
      headers: authHeaders,
      payload: conversion,
    });
    expect(res.statusCode).toBe(200);
    const resultEventId = res.json().attribution_result.event_id;

    const job = await webhookQueue.getJob(`${webhookId}__${resultEventId}`);
    expect(job).toBeTruthy();
    expect(job!.data.url).toBe('https://example.com/postback');
  });
});
