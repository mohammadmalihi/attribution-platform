import { config } from './config.js';
import { createPool } from './db.js';
import { createRedis } from './redis.js';
import { createStorageWorker } from './worker.js';
import { buildApp } from './app.js';

const start = async (): Promise<void> => {
  const pool = createPool();
  const redis = createRedis();
  const handle = createStorageWorker({ connection: redis, pool });
  const app = await buildApp({ pool, redis });

  const lagTimer = setInterval(() => void handle.sampleLag(), 5000);

  const shutdown = async (): Promise<void> => {
    clearInterval(lagTimer);
    await app.close();
    await handle.close();
    await redis.quit();
    await pool.end();
    process.exit(0);
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);

  try {
    await app.listen({ port: config.port, host: config.host });
    app.log.info(
      `storage worker consuming ${config.sourceQueues.join(', ')} (prefix ${config.queuePrefix}), forwarding conversions to ${config.attributionQueue}`,
    );
  } catch (error) {
    app.log.error(error);
    process.exit(1);
  }
};

void start();
