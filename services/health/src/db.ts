import { Pool } from 'pg';
import { config } from './config.js';

const pool = new Pool({
  connectionString: config.databaseUrl,
  max: 5,
  connectionTimeoutMillis: 3000,
});

export interface DependencyStatus {
  ok: boolean;
  latencyMs?: number;
  error?: string;
}

export const checkPostgres = async (): Promise<DependencyStatus> => {
  const startedAt = Date.now();
  try {
    const result = await pool.query('SELECT 1 AS ok');
    return { ok: result.rows[0].ok === 1, latencyMs: Date.now() - startedAt };
  } catch (error) {
    return { ok: false, latencyMs: Date.now() - startedAt, error: (error as Error).message };
  }
};

export const closePool = async (): Promise<void> => {
  await pool.end();
};
