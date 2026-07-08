import { createPool, ensureSchema } from './db.js';

const main = async (): Promise<void> => {
  const pool = createPool();
  await ensureSchema(pool);
  await pool.end();
  process.stdout.write('attribution schema applied\n');
};

void main();
