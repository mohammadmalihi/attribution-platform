import { config } from './config.js';
import { createRedis } from './redis.js';
import { createPool } from './db.js';
import { createQueues, closeQueues } from './queue.js';
import { buildApp } from './app.js';

const start = async (): Promise<void> => {
  const redis = createRedis();
  const pool = createPool();
  const queues = createQueues(redis);
  const app = await buildApp({ redis, pool, queues });

  const shutdown = async (): Promise<void> => {
    await app.close();
    await closeQueues(queues);
    await redis.quit();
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
