import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import type { Redis } from 'ioredis';
import type { Pool } from 'pg';
import { eventEnvelopeDefaults } from '@attribution/event-schema';
import { createRedis } from '../src/redis.js';
import { createPool } from '../src/db.js';
import { createQueues, closeQueues, type CollectorQueues } from '../src/queue.js';
import { buildApp } from '../src/app.js';
import { ensureUpstreamSchema, seedApp } from './testSchema.js';

const PREFIX = `test-collector-${Math.random().toString(36).slice(2, 8)}`;
const CHROME_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';

let redis: Redis;
let pool: Pool;
let queues: CollectorQueues;
let app: FastifyInstance;

const signup = () => ({
  ...eventEnvelopeDefaults(),
  event_name: 'signup',
  app_id: 'app_demo',
  visitor_id: 'v1',
  session_id: 's1',
  user_id: 'u1',
  sdk_version: 'web-1.0.0',
  page: { url: 'https://ex.com/signup', path: '/signup' },
  properties: { method: 'email' },
});

const post = (payload: unknown) =>
  app.inject({
    method: 'POST',
    url: '/v1/events',
    headers: {
      'x-api-key': 'dev-key-123',
      'content-type': 'application/json',
      'user-agent': CHROME_UA,
    },
    payload: payload as object,
  });

beforeAll(async () => {
  redis = createRedis();
  await redis.ping();
  pool = createPool();
  await ensureUpstreamSchema(pool);
  await seedApp(pool, 'app_demo', 'dev-key-123');
  queues = createQueues(redis, PREFIX);
  app = await buildApp({ redis, pool, queues });
  await app.ready();
});

afterAll(async () => {
  if (queues) {
    await Promise.all(Object.values(queues).map((queue) => queue.obliterate({ force: true })));
    await closeQueues(queues);
  }
  if (app) {
    await app.close();
  }
  if (redis) {
    await redis.quit();
  }
  if (pool) {
    await pool.end();
  }
});

describe('collector to queue integration', () => {
  it('accepts a valid signup and places the enriched event on the conversion queue', async () => {
    const event = signup();
    const res = await post(event);
    expect(res.statusCode).toBe(202);
    expect(res.json().accepted).toBe(1);

    const job = await queues.conversion.getJob(event.event_id);
    expect(job).toBeTruthy();
    const data = job!.data as Record<string, unknown>;
    expect(data.event_name).toBe('signup');
    expect(data.received_at).toBeTruthy();
    expect((data.enrichment as { ip: string }).ip).toBeTruthy();
  });

  it('deduplicates a repeated event_id', async () => {
    const event = signup();
    const first = await post(event);
    expect(first.json().accepted).toBe(1);
    const second = await post(event);
    expect(second.json().duplicate).toBe(1);
    expect(second.json().accepted).toBe(0);
  });

  it('rejects a request without an app key', async () => {
    const res = await app.inject({ method: 'POST', url: '/v1/events', payload: signup() });
    expect(res.statusCode).toBe(401);
  });

  it('rejects an invalid single event with 400', async () => {
    const res = await post({ ...signup(), event_id: 'not-a-uuid' });
    expect(res.statusCode).toBe(400);
    expect(res.json().rejected).toBe(1);
  });

  it('serves the tracking pixel as a gif and enqueues the page_view', async () => {
    const eid = crypto.randomUUID();
    const res = await app.inject({
      method: 'GET',
      url: `/v1/pixel?k=dev-key-123&vid=vp&sid=sp&eid=${eid}&url=https%3A%2F%2Fex.com%2Fp`,
    });
    expect(res.statusCode).toBe(200);
    expect(res.headers['content-type']).toBe('image/gif');
    const job = await queues.standard.getJob(eid);
    expect(job).toBeTruthy();
    expect((job!.data as Record<string, unknown>).event_name).toBe('page_view');
  });

  it('rejects a signup from a bot user agent', async () => {
    const event = signup();
    const res = await app.inject({
      method: 'POST',
      url: '/v1/events',
      headers: {
        'x-api-key': 'dev-key-123',
        'content-type': 'application/json',
        'user-agent': 'curl/8.0.1',
      },
      payload: event,
    });
    expect(res.statusCode).toBe(400);
    expect(res.json().results[0].error).toBe('bot_traffic');
    const job = await queues.conversion.getJob(event.event_id);
    expect(job).toBeUndefined();
  });

  it('still records a page_view from a bot user agent, tagged as a bot', async () => {
    const event = {
      ...eventEnvelopeDefaults(),
      event_name: 'page_view',
      app_id: 'app_demo',
      visitor_id: 'v_bot',
      session_id: 's_bot',
      sdk_version: 'web-1.0.0',
      page: { url: 'https://ex.com/', path: '/' },
      properties: {},
    };
    const res = await app.inject({
      method: 'POST',
      url: '/v1/events',
      headers: {
        'x-api-key': 'dev-key-123',
        'content-type': 'application/json',
        'user-agent': 'Googlebot/2.1',
      },
      payload: event,
    });
    expect(res.statusCode).toBe(202);
    const job = await queues.standard.getJob(event.event_id);
    expect(job).toBeTruthy();
    expect((job!.data as { enrichment: { is_bot: boolean } }).enrichment.is_bot).toBe(true);
  });

  it('accepts an S2S conversion with an explicit end-user ip and tags its source', async () => {
    const event = {
      ...eventEnvelopeDefaults(),
      event_name: 'purchase',
      app_id: 'app_demo',
      visitor_id: 'v_s2s',
      session_id: 's_s2s',
      sdk_version: 'server-1.0.0',
      properties: { amount: 25, currency: 'USD' },
    };
    const res = await app.inject({
      method: 'POST',
      url: '/v1/s2s/events',
      headers: { 'x-api-key': 'dev-key-123', 'content-type': 'application/json' },
      payload: { ip: '203.0.113.7', ...event },
    });
    expect(res.statusCode).toBe(202);
    expect(res.json().accepted).toBe(1);
    const job = await queues.conversion.getJob(event.event_id);
    expect(job).toBeTruthy();
    const data = job!.data as { enrichment: { ip: string; source: string } };
    expect(data.enrichment.ip).toBe('203.0.113.7');
    expect(data.enrichment.source).toBe('s2s');
  });

  it('rejects an S2S request without an app key', async () => {
    const res = await app.inject({ method: 'POST', url: '/v1/s2s/events', payload: signup() });
    expect(res.statusCode).toBe(401);
  });
});
