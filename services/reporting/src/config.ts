import 'dotenv/config';

export const config = {
  host: process.env.HOST ?? '0.0.0.0',
  port: Number(process.env.PORT ?? 4004),
  databaseUrl:
    process.env.DATABASE_URL ?? 'postgres://attribution:attribution@localhost:5432/attribution',
  redisUrl: process.env.REDIS_URL ?? 'redis://localhost:6379',
  reportCacheTtlSeconds: Number(process.env.REPORT_CACHE_TTL_SECONDS ?? 60),
  defaultPageSize: Number(process.env.DEFAULT_PAGE_SIZE ?? 50),
  maxPageSize: Number(process.env.MAX_PAGE_SIZE ?? 500),
};

export type Config = typeof config;
