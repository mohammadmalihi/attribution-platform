import type { FastifyInstance } from 'fastify';
import { registry } from '../metrics.js';
import type { AppDeps } from '../app.js';

export const registerSystemRoutes = (app: FastifyInstance, deps: AppDeps): void => {
  app.get(
    '/healthz',
    { schema: { tags: ['system'], summary: 'Health check' } },
    async (_request, reply) => {
      const pgOk = await deps.pool
        .query('SELECT 1')
        .then(() => true)
        .catch(() => false);
      return reply.code(pgOk ? 200 : 503).send({
        status: pgOk ? 'ok' : 'degraded',
        service: 'antifraud',
        timestamp: new Date().toISOString(),
        dependencies: { postgres: { ok: pgOk } },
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
