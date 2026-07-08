import type { FastifyInstance } from 'fastify';
import { pingRedis } from '../redis.js';
import { registry } from '../metrics.js';
import type { AppDeps } from '../app.js';

export const registerSystemRoutes = (app: FastifyInstance, deps: AppDeps): void => {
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
        service: 'attribution',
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
};
