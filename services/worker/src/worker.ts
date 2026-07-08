import { Queue, Worker, type Job } from 'bullmq';
import type { Pool } from 'pg';
import type { Redis } from 'ioredis';
import { safeValidateEvent } from '@attribution/event-schema';
import { config } from './config.js';
import { createRedis } from './redis.js';
import { createBatcher, type Batcher } from './batcher.js';
import type { StoredEvent } from './insert.js';
import { deadLetterTotal, eventsProcessed, forwardedTotal, queueLag } from './metrics.js';

export interface StorageWorkerOptions {
  connection: Redis;
  pool: Pool;
  prefix?: string;
  sourceQueues?: string[];
  attributionQueueName?: string;
  dlqName?: string;
  conversionEvents?: string[];
  batchMaxSize?: number;
  batchIntervalMs?: number;
  concurrency?: number;
  createConnection?: () => Redis;
}

export interface StorageWorkerHandle {
  workers: Worker[];
  attributionQueue: Queue;
  dlq: Queue;
  batcher: Batcher;
  sampleLag: () => Promise<void>;
  close: () => Promise<void>;
}

export const createStorageWorker = (options: StorageWorkerOptions): StorageWorkerHandle => {
  const prefix = options.prefix ?? config.queuePrefix;
  const sourceQueues = options.sourceQueues ?? config.sourceQueues;
  const conversionEvents = new Set(options.conversionEvents ?? config.conversionEvents);
  const concurrency = options.concurrency ?? config.workerConcurrency;
  const makeConnection = options.createConnection ?? (() => createRedis());

  const attributionQueue = new Queue(options.attributionQueueName ?? config.attributionQueue, {
    connection: options.connection,
    prefix,
  });
  const dlq = new Queue(options.dlqName ?? config.dlqQueue, {
    connection: options.connection,
    prefix,
  });
  const lagQueues = sourceQueues.map(
    (name) => new Queue(name, { connection: options.connection, prefix }),
  );

  const batcher = createBatcher(options.pool, {
    maxSize: options.batchMaxSize ?? config.batchMaxSize,
    intervalMs: options.batchIntervalMs ?? config.batchIntervalMs,
  });

  const processor = async (job: Job): Promise<unknown> => {
    const raw = job.data as StoredEvent & { event_name?: string };
    const validation = safeValidateEvent(raw);
    if (!validation.success) {
      await dlq.add('malformed', { data: raw, issues: validation.error.issues });
      deadLetterTotal.inc();
      eventsProcessed.inc({ outcome: 'dead_letter' });
      return { dead: true };
    }

    await batcher.add(raw);
    eventsProcessed.inc({ outcome: 'stored' });

    if (raw.event_name && conversionEvents.has(raw.event_name)) {
      await attributionQueue.add(raw.event_name, raw, { jobId: raw.event_id });
      forwardedTotal.inc();
    }

    return { stored: true };
  };

  const workerConnections: Redis[] = [];
  const workers = sourceQueues.map((name) => {
    const connection = makeConnection();
    workerConnections.push(connection);
    return new Worker(name, processor, { connection, prefix, concurrency });
  });

  const sampleLag = async (): Promise<void> => {
    for (const queue of lagQueues) {
      const waiting = await queue.getWaitingCount().catch(() => 0);
      queueLag.set({ queue: queue.name }, waiting);
    }
  };

  const close = async (): Promise<void> => {
    await Promise.all(workers.map((worker) => worker.close()));
    await batcher.flush();
    await Promise.all([
      attributionQueue.close(),
      dlq.close(),
      ...lagQueues.map((queue) => queue.close()),
    ]);
    await Promise.all(workerConnections.map((connection) => connection.quit()));
  };

  return { workers, attributionQueue, dlq, batcher, sampleLag, close };
};
