import { Pool } from 'pg';
import { config } from './config.js';
import { SCHEMA_SQL } from './schema.js';

export const createPool = (connectionString: string = config.databaseUrl): Pool =>
  new Pool({ connectionString, max: 10, connectionTimeoutMillis: 5000 });

export const ensureSchema = async (pool: Pool): Promise<void> => {
  await pool.query(SCHEMA_SQL);
};
