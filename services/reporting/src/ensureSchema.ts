import type { Pool } from 'pg';
import { SCHEMA_SQL } from './schema.js';

export const ensureSchema = async (pool: Pool): Promise<void> => {
  await pool.query(SCHEMA_SQL);
};
