import { Redis } from 'ioredis';
import { config } from './config.js';

export const createRedis = (url: string = config.redisUrl): Redis =>
  new Redis(url, { maxRetriesPerRequest: null, enableReadyCheck: true });

export const pingRedis = async (redis: Redis): Promise<boolean> => {
  try {
    const pong = await redis.ping();
    return pong === 'PONG';
  } catch {
    return false;
  }
};
