import { config } from './config.js';
import { createPool, ensureSchema } from './db.js';
import { createRedis } from './redis.js';
import { createClickStore } from './clickStore.js';
import { buildApp } from './app.js';
import { createConversionWorker } from './worker.js';
import { createWebhookQueue, createWebhookWorker } from './webhookDelivery.js';

const start = async (): Promise<void> => {
  const pool = createPool();
  await ensureSchema(pool);

  const redis = createRedis();
  const workerConnection = createRedis();
  const webhookConnection = createRedis();
  const store = createClickStore(pool, redis);
  const webhookQueue = createWebhookQueue(redis);
  const webhookWorker = createWebhookWorker(webhookConnection);

  const app = await buildApp({ pool, redis, store, webhookQueue });
  const worker = createConversionWorker({ pool, store, webhookQueue }, workerConnection);

  const shutdown = async (): Promise<void> => {
    await app.close();
    await worker.close();
    await webhookWorker.close();
    await webhookQueue.close();
    await Promise.all([redis.quit(), workerConnection.quit(), webhookConnection.quit()]);
    await pool.end();
    process.exit(0);
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);

  try {
    await app.listen({ port: config.port, host: config.host });
    app.log.info(
      `attribution worker consuming queue ${config.queuePrefix}:${config.conversionQueue}`,
    );
  } catch (error) {
    app.log.error(error);
    process.exit(1);
  }
};

void start();
