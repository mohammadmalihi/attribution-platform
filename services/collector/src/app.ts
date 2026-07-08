import Fastify, { type FastifyError, type FastifyInstance } from 'fastify';
import cors from '@fastify/cors';
import rateLimit from '@fastify/rate-limit';
import type { Redis } from 'ioredis';
import type { Pool } from 'pg';
import { config } from './config.js';
import { extractAppKey } from './auth.js';
import { createBackpressure } from './backpressure.js';
import { errorsTotal, requestDuration } from './metrics.js';
import type { CollectorQueues } from './queue.js';
import { registerSwagger } from './swagger.js';
import { registerEventsRoute } from './routes/events.js';
import { registerPixelRoute } from './routes/pixel.js';
import { registerS2SRoute } from './routes/s2s.js';
import { registerSystemRoutes } from './routes/system.js';

export interface AppDeps {
  redis: Redis;
  pool: Pool;
  queues: CollectorQueues;
  isOverloaded: () => Promise<boolean>;
}

export interface BuildAppOptions {
  redis: Redis;
  pool: Pool;
  queues: CollectorQueues;
}

export const buildApp = async (options: BuildAppOptions): Promise<FastifyInstance> => {
  const app = Fastify({
    logger: true,
    trustProxy: true,
    bodyLimit: config.bodyLimitBytes,
    ajv: { customOptions: { keywords: ['example'] } },
  });

  const deps: AppDeps = {
    redis: options.redis,
    pool: options.pool,
    queues: options.queues,
    isOverloaded: createBackpressure(options.queues),
  };

  await registerSwagger(app);

  await app.register(cors, {
    origin: true,
    methods: ['GET', 'POST', 'OPTIONS'],
    allowedHeaders: ['content-type', 'x-api-key', 'authorization'],
    credentials: false,
  });

  await app.register(rateLimit, {
    max: config.rateLimitMax,
    timeWindow: config.rateLimitWindow,
    redis: options.redis,
    keyGenerator: (request) => extractAppKey(request) ?? request.ip,
  });

  app.addHook('onResponse', async (request, reply) => {
    requestDuration.observe(
      {
        method: request.method,
        route: request.routeOptions?.url ?? request.url,
        status: String(reply.statusCode),
      },
      reply.elapsedTime / 1000,
    );
  });

  app.setErrorHandler((error: FastifyError, request, reply) => {
    const status = error.statusCode ?? 500;
    if (status >= 500) {
      errorsTotal.inc({ type: 'unhandled' });
      request.log.error(error);
    }
    reply.code(status).send({ error: error.message });
  });

  app.setNotFoundHandler((_request, reply) => {
    reply.code(404).send({ error: 'not found' });
  });

  registerSystemRoutes(app, deps);
  registerEventsRoute(app, deps);
  registerPixelRoute(app, deps);
  registerS2SRoute(app, deps);

  return app;
};
