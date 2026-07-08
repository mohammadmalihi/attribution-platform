import type { FastifyRequest } from 'fastify';
import type { Pool } from 'pg';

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
  return undefined;
};

export const authenticate = async (
  pool: Pool,
  appKey: string | undefined,
): Promise<AuthContext | null> => {
  if (!appKey) {
    return null;
  }
  const result = await pool.query<{ app_id: string }>(
    `SELECT app_id FROM app_keys WHERE app_key = $1 AND revoked_at IS NULL LIMIT 1`,
    [appKey],
  );
  const row = result.rows[0];
  if (!row) {
    return null;
  }
  return { appId: row.app_id, appKey };
};
