import type { Redis } from 'ioredis';

export const reserveEventId = async (
  redis: Redis,
  appId: string,
  eventId: string,
  ttlSeconds: number,
): Promise<boolean> => {
  const key = `idemp:${appId}:${eventId}`;
  const result = await redis.set(key, '1', 'EX', ttlSeconds, 'NX');
  return result === 'OK';
};
