import 'dotenv/config';

export const config = {
  host: process.env.HOST ?? '0.0.0.0',
  port: Number(process.env.PORT ?? 4000),
  databaseUrl:
    process.env.DATABASE_URL ?? 'postgres://attribution:attribution@localhost:5432/attribution',
  redisUrl: process.env.REDIS_URL ?? 'redis://localhost:6379',
};
