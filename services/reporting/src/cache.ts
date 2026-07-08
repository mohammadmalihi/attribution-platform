import type { Redis } from 'ioredis';
import { config } from './config.js';
import { reportDuration, reportRequests } from './metrics.js';

const stableStringify = (value: unknown): string => {
  if (value === null || typeof value !== 'object') {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map(stableStringify).join(',')}]`;
  }
  const keys = Object.keys(value as Record<string, unknown>).sort();
  return `{${keys
    .map(
      (key) => `${JSON.stringify(key)}:${stableStringify((value as Record<string, unknown>)[key])}`,
    )
    .join(',')}}`;
};

export const cacheKey = (name: string, appId: string, params: unknown): string =>
  `report:${name}:${appId}:${stableStringify(params)}`;

export const withCache = async <T>(
  redis: Redis,
  key: string,
  ttlSeconds: number,
  compute: () => Promise<T>,
  reportName = 'unknown',
): Promise<T> => {
  const cached = await redis.get(key).catch(() => null);
  if (cached) {
    reportRequests.inc({ report: reportName, cache: 'hit' });
    return JSON.parse(cached) as T;
  }
  const startedAt = Date.now();
  const value = await compute();
  reportDuration.observe({ report: reportName }, (Date.now() - startedAt) / 1000);
  reportRequests.inc({ report: reportName, cache: 'miss' });
  await redis.set(key, JSON.stringify(value), 'EX', ttlSeconds).catch(() => undefined);
  return value;
};

export const cacheTtl = (): number => config.reportCacheTtlSeconds;
