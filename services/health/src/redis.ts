import { Redis } from 'ioredis';
import { config } from './config.js';
import type { DependencyStatus } from './db.js';

const client = new Redis(config.redisUrl, {
  maxRetriesPerRequest: 1,
  enableOfflineQueue: false,
  retryStrategy: (times) => Math.min(times * 200, 2000),
  lazyConnect: true,
});

client.on('error', () => undefined);

const ensureConnected = async (): Promise<void> => {
  if (client.status === 'ready') {
    return;
  }
  if (client.status === 'wait' || client.status === 'end') {
    await client.connect();
  }
};

export const checkRedis = async (): Promise<DependencyStatus> => {
  const startedAt = Date.now();
  try {
    await ensureConnected();
    const pong = await client.ping();
    return { ok: pong === 'PONG', latencyMs: Date.now() - startedAt };
  } catch (error) {
    return { ok: false, latencyMs: Date.now() - startedAt, error: (error as Error).message };
  }
};

export const closeRedis = async (): Promise<void> => {
  client.disconnect();
};
