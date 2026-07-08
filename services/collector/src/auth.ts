import type { FastifyRequest } from 'fastify';
import type { Redis } from 'ioredis';
import type { Pool } from 'pg';
import { config } from './config.js';

export interface AuthContext {
  appId: string;
  appKey: string;
}

export const extractAppKey = (request: FastifyRequest): string | undefined => {
  const header = request.headers['x-api-key'];
  if (typeof header === 'string' && header.length > 0) {
    return header;
  }
  const authorization = request.headers['authorization'];
  if (typeof authorization === 'string' && authorization.startsWith('Bearer ')) {
    return authorization.slice('Bearer '.length).trim();
  }
  const query = request.query as Record<string, unknown> | undefined;
  const queryKey = query?.['k'];
  if (typeof queryKey === 'string' && queryKey.length > 0) {
    return queryKey;
  }
  return undefined;
};

const cacheKey = (appKey: string): string => `authkey:${appKey}`;
const INVALID_SENTINEL = '__invalid__';

export const authenticate = async (
  redis: Redis,
  pool: Pool,
  appKey: string | undefined,
): Promise<AuthContext | null> => {
  if (!appKey) {
    return null;
  }

  const cached = await redis.get(cacheKey(appKey)).catch(() => null);
  if (cached === INVALID_SENTINEL) {
    return null;
  }
  if (cached) {
    return { appId: cached, appKey };
  }

  const result = await pool.query<{ app_id: string }>(
    `SELECT app_id FROM app_keys WHERE app_key = $1 AND revoked_at IS NULL LIMIT 1`,
    [appKey],
  );
  const row = result.rows[0];

  await redis
    .set(cacheKey(appKey), row ? row.app_id : INVALID_SENTINEL, 'EX', config.authCacheTtlSeconds)
    .catch(() => undefined);

  if (!row) {
    return null;
  }
  return { appId: row.app_id, appKey };
};
