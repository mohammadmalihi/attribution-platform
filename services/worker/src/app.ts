import Fastify, { type FastifyInstance } from 'fastify';
import type { Pool } from 'pg';
import type { Redis } from 'ioredis';
import { pingRedis } from './redis.js';
import { registry } from './metrics.js';
import { registerSwagger } from './swagger.js';

export interface AppDeps {
  pool: Pool;
  redis: Redis;
}

export const buildApp = async (deps: AppDeps): Promise<FastifyInstance> => {
  const app = Fastify({ logger: true, ajv: { customOptions: { keywords: ['example'] } } });

  await registerSwagger(app);

  app.get(
    '/healthz',
    { schema: { tags: ['system'], summary: 'Health check' } },
    async (_request, reply) => {
      const [redisOk, pgOk] = await Promise.all([
        pingRedis(deps.redis),
        deps.pool
          .query('SELECT 1')
          .then(() => true)
          .catch(() => false),
      ]);
      const healthy = redisOk && pgOk;
      return reply.code(healthy ? 200 : 503).send({
        status: healthy ? 'ok' : 'degraded',
        service: 'worker',
        timestamp: new Date().toISOString(),
        dependencies: { redis: { ok: redisOk }, postgres: { ok: pgOk } },
      });
    },
  );

  app.get(
    '/metrics',
    { schema: { tags: ['system'], summary: 'Prometheus metrics' } },
    async (_request, reply) => {
      reply.header('content-type', registry.contentType);
      return reply.send(await registry.metrics());
    },
  );

  return app;
};
