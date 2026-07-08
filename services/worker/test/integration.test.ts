import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { Queue } from 'bullmq';
import type { Pool } from 'pg';
import type { Redis } from 'ioredis';
import { runner as migrationRunner } from 'node-pg-migrate';
import { createPool } from '../src/db.js';
import { createRedis } from '../src/redis.js';
import { createStorageWorker, type StorageWorkerHandle } from '../src/worker.js';
import { config } from '../src/config.js';

const PREFIX = `test-worker-${Math.random().toString(36).slice(2, 8)}`;

let pool: Pool;
let redis: Redis;
let handle: StorageWorkerHandle;
let stdQueue: Queue;
let convQueue: Queue;
const eventIds: string[] = [];

const enriched = (over: Record<string, unknown> = {}) => {
  const id = randomUUID();
  eventIds.push(id);
  return {
    schema_version: 1,
    event_id: id,
    event_name: 'page_view',
    app_id: 'app_demo',
    visitor_id: 'v1',
    session_id: 's1',
    timestamp: new Date().toISOString(),
    received_at: new Date().toISOString(),
    sdk_version: 'web-1.0.0',
    page: { url: 'https://ex.com/', path: '/' },
    client: { user_agent: 'UA' },
    enrichment: { ip: '1.2.3.4' },
    properties: {},
    ...over,
  };
};

const waitForRow = async (eventId: string, timeoutMs = 6000) => {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const res = await pool.query(
      'SELECT event_name, app_id, enrichment FROM events WHERE event_id = $1 LIMIT 1',
      [eventId],
    );
    if (res.rowCount && res.rowCount > 0) {
      return res.rows[0];
    }
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  return null;
};

beforeAll(async () => {
  pool = createPool();
  await migrationRunner({
    databaseUrl: config.databaseUrl,
    dir: path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../migrations'),
    direction: 'up',
    migrationsTable: 'pgmigrations',
    count: Infinity,
  });

  redis = createRedis();
  handle = createStorageWorker({
    connection: redis,
    pool,
    prefix: PREFIX,
    batchMaxSize: 5,
    batchIntervalMs: 50,
    createConnection: () => createRedis(),
  });
  stdQueue = new Queue('events.standard', { connection: redis, prefix: PREFIX });
  convQueue = new Queue('events.conversion', { connection: redis, prefix: PREFIX });
});

afterAll(async () => {
  if (eventIds.length > 0) {
    await pool.query('DELETE FROM events WHERE event_id = ANY($1::uuid[])', [eventIds]);
  }
  await Promise.all([
    stdQueue.obliterate({ force: true }),
    convQueue.obliterate({ force: true }),
    handle.attributionQueue.obliterate({ force: true }),
    handle.dlq.obliterate({ force: true }),
  ]);
  await handle.close();
  await stdQueue.close();
  await convQueue.close();
  await redis.quit();
  await pool.end();
});

describe('collector queue to Postgres', () => {
  it('stores a page_view from the standard queue', async () => {
    const event = enriched();
    await stdQueue.add(event.event_name, event, { jobId: event.event_id });
    const row = await waitForRow(event.event_id);
    expect(row).not.toBeNull();
    expect(row.event_name).toBe('page_view');
    expect(row.app_id).toBe('app_demo');
    expect(row.enrichment.ip).toBe('1.2.3.4');
  });

  it('deduplicates the same event_id via ON CONFLICT DO NOTHING', async () => {
    const event = enriched();
    await stdQueue.add(event.event_name, event, { jobId: event.event_id });
    await stdQueue.add(event.event_name, event, { jobId: `${event.event_id}-again` });
    await waitForRow(event.event_id);
    await new Promise((resolve) => setTimeout(resolve, 300));
    const res = await pool.query('SELECT count(*)::int AS n FROM events WHERE event_id = $1', [
      event.event_id,
    ]);
    expect(res.rows[0].n).toBe(1);
  });

  it('routes a malformed event to the dead-letter queue', async () => {
    const before = await handle.dlq.getJobCounts('waiting', 'completed', 'active');
    await stdQueue.add('bad', { event_id: 'not-a-uuid', event_name: 'page_view' });
    const deadline = Date.now() + 4000;
    let after = before;
    while (Date.now() < deadline) {
      after = await handle.dlq.getJobCounts('waiting', 'completed', 'active');
      if (
        (after.waiting ?? 0) + (after.completed ?? 0) >
        (before.waiting ?? 0) + (before.completed ?? 0)
      ) {
        break;
      }
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
    expect((after.waiting ?? 0) + (after.completed ?? 0)).toBeGreaterThan(
      (before.waiting ?? 0) + (before.completed ?? 0),
    );
  });

  it('stores a conversion and forwards it to the attribution queue', async () => {
    const event = enriched({ event_name: 'signup', properties: { method: 'email' } });
    await convQueue.add(event.event_name, event, { jobId: event.event_id });
    const row = await waitForRow(event.event_id);
    expect(row).not.toBeNull();
    expect(row.event_name).toBe('signup');

    const deadline = Date.now() + 4000;
    let forwarded = null;
    while (Date.now() < deadline && !forwarded) {
      forwarded = await handle.attributionQueue.getJob(event.event_id);
      if (!forwarded) {
        await new Promise((resolve) => setTimeout(resolve, 100));
      }
    }
    expect(forwarded).toBeTruthy();
  });
});
