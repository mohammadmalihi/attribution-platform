import { config } from './config.js';
import { createPool } from './db.js';
import { ensureSchema } from './ensureSchema.js';
import { buildApp } from './app.js';

const start = async (): Promise<void> => {
  const pool = createPool();
  await ensureSchema(pool);

  const app = await buildApp({ pool });

  const shutdown = async (): Promise<void> => {
    await app.close();
    await pool.end();
    process.exit(0);
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);

  try {
    await app.listen({ port: config.port, host: config.host });
  } catch (error) {
    app.log.error(error);
    process.exit(1);
  }
};

void start();
