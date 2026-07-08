import { Pool } from 'pg';
import { config } from './config.js';

export const createPool = (connectionString: string = config.databaseUrl): Pool =>
  new Pool({ connectionString, max: 10, connectionTimeoutMillis: 5000 });
