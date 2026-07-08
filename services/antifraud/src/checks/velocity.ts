import type { Pool } from 'pg';

export interface VelocityResult {
  count: number;
  exceeded: boolean;
}

export const checkIpVelocity = async (
  pool: Pool,
  appId: string,
  ip: string,
  windowSeconds: number,
  maxCount: number,
  asOf: Date = new Date(),
): Promise<VelocityResult> => {
  const since = new Date(asOf.getTime() - windowSeconds * 1000);
  const result = await pool.query<{ count: string }>(
    `SELECT count(*)::int AS count FROM clicks
     WHERE app_id = $1 AND ip = $2 AND created_at >= $3 AND created_at <= $4`,
    [appId, ip, since.toISOString(), asOf.toISOString()],
  );
  const count = Number(result.rows[0]?.count ?? 0);
  return { count, exceeded: count > maxCount };
};

export const checkFingerprintVelocity = async (
  pool: Pool,
  appId: string,
  fingerprint: string,
  windowSeconds: number,
  maxCount: number,
  asOf: Date = new Date(),
): Promise<VelocityResult> => {
  const since = new Date(asOf.getTime() - windowSeconds * 1000);
  const result = await pool.query<{ count: string }>(
    `SELECT count(*)::int AS count FROM clicks
     WHERE app_id = $1 AND fingerprint = $2 AND created_at >= $3 AND created_at <= $4`,
    [appId, fingerprint, since.toISOString(), asOf.toISOString()],
  );
  const count = Number(result.rows[0]?.count ?? 0);
  return { count, exceeded: count > maxCount };
};
