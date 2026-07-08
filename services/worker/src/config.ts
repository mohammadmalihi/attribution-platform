import 'dotenv/config';

const list = (raw: string | undefined, fallback: string): string[] =>
  (raw ?? fallback)
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean);

export const config = {
  host: process.env.HOST ?? '0.0.0.0',
  port: Number(process.env.PORT ?? 4003),
  databaseUrl:
    process.env.DATABASE_URL ?? 'postgres://attribution:attribution@localhost:5432/attribution',
  redisUrl: process.env.REDIS_URL ?? 'redis://localhost:6379',
  queuePrefix: process.env.QUEUE_PREFIX ?? 'attribution',
  sourceQueues: list(process.env.SOURCE_QUEUES, 'events.standard,events.conversion'),
  attributionQueue: process.env.ATTRIBUTION_QUEUE ?? 'attribution.conversions',
  dlqQueue: process.env.DLQ_QUEUE ?? 'events.dead',
  conversionEvents: list(process.env.CONVERSION_EVENTS, 'signup,purchase,custom_event'),
  batchMaxSize: Number(process.env.BATCH_MAX_SIZE ?? 100),
  batchIntervalMs: Number(process.env.BATCH_INTERVAL_MS ?? 200),
  workerConcurrency: Number(process.env.WORKER_CONCURRENCY ?? 50),
};

export type Config = typeof config;
