import Fastify from 'fastify';
import { config } from './config.js';
import { checkPostgres, closePool } from './db.js';
import { checkRedis, closeRedis } from './redis.js';

export const buildServer = () => {
  const app = Fastify({ logger: true });

  app.get('/healthz', async (_request, reply) => {
    const [postgres, redis] = await Promise.all([checkPostgres(), checkRedis()]);
    const healthy = postgres.ok && redis.ok;
    return reply.code(healthy ? 200 : 503).send({
      status: healthy ? 'ok' : 'degraded',
      service: 'health',
      timestamp: new Date().toISOString(),
      dependencies: { postgres, redis },
    });
  });

  return app;
};

const start = async (): Promise<void> => {
  const app = buildServer();

  const shutdown = async (): Promise<void> => {
    await app.close();
    await Promise.all([closePool(), closeRedis()]);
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
