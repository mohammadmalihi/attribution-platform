import { Redis } from 'ioredis';
import { config } from './config.js';

export const createRedis = (url: string = config.redisUrl): Redis =>
  new Redis(url, { maxRetriesPerRequest: null });

export const pingRedis = async (redis: Redis): Promise<boolean> => {
  try {
    return (await redis.ping()) === 'PONG';
  } catch {
    return false;
  }
};
