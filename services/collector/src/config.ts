import 'dotenv/config';

export const config = {
  host: process.env.HOST ?? '0.0.0.0',
  port: Number(process.env.PORT ?? 4001),
  redisUrl: process.env.REDIS_URL ?? 'redis://localhost:6379',
  databaseUrl:
    process.env.DATABASE_URL ?? 'postgres://attribution:attribution@localhost:5432/attribution',
  authCacheTtlSeconds: Number(process.env.AUTH_CACHE_TTL_SECONDS ?? 60),
  bodyLimitBytes: Number(process.env.BODY_LIMIT_BYTES ?? 256 * 1024),
  maxBatchSize: Number(process.env.MAX_BATCH_SIZE ?? 50),
  rateLimitMax: Number(process.env.RATE_LIMIT_MAX ?? 1000),
  rateLimitWindow: process.env.RATE_LIMIT_WINDOW ?? '1 minute',
  idempotencyTtlSeconds: Number(process.env.IDEMPOTENCY_TTL_SECONDS ?? 86400),
  maxQueueDepth: Number(process.env.MAX_QUEUE_DEPTH ?? 100000),
  queuePrefix: process.env.QUEUE_PREFIX ?? 'attribution',
  collectorVersion: process.env.COLLECTOR_VERSION ?? 'collector-0.1.0',
};

export type Config = typeof config;
