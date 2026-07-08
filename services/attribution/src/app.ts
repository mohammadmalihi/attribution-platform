import Fastify, { type FastifyError, type FastifyInstance } from 'fastify';
import cookie from '@fastify/cookie';
import cors from '@fastify/cors';
import multipart from '@fastify/multipart';
import type { Pool } from 'pg';
import type { Redis } from 'ioredis';
import type { Queue } from 'bullmq';
import type { ClickStore } from './clickStore.js';
import { config } from './config.js';
import { requestDuration } from './metrics.js';
import { registerSwagger } from './swagger.js';
import { registerLinksRoute } from './routes/links.js';
import { registerClickRoute } from './routes/click.js';
import { registerAttributeRoute } from './routes/attribute.js';
import { registerWebhooksRoute } from './routes/webhooks.js';
import { registerBuildsRoute } from './routes/builds.js';
import { registerSystemRoutes } from './routes/system.js';

export interface AppDeps {
  pool: Pool;
  redis: Redis;
  store: ClickStore;
  webhookQueue?: Queue;
}

export const buildApp = async (deps: AppDeps): Promise<FastifyInstance> => {
  const app = Fastify({
    logger: true,
    trustProxy: true,
    ajv: { customOptions: { keywords: ['example'] } },
  });

  await registerSwagger(app);

  app.addContentTypeParser('application/json', { parseAs: 'string' }, (_request, body, done) => {
    if (typeof body !== 'string' || body.length === 0) {
      done(null, {});
      return;
    }
    try {
      done(null, JSON.parse(body));
    } catch (error) {
      done(error as Error, undefined);
    }
  });

  await app.register(cors, {
    origin: true,
    methods: ['GET', 'POST', 'OPTIONS'],
    allowedHeaders: ['content-type', 'x-api-key', 'authorization'],
    credentials: false,
  });

  await app.register(cookie);

  await app.register(multipart, {
    limits: { fileSize: config.maxUploadBytes },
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
      request.log.error(error);
    }
    reply.code(status).send({ error: error.message });
  });

  app.setNotFoundHandler((_request, reply) => {
    reply.code(404).send({ error: 'not found' });
  });

  registerSystemRoutes(app, deps);
  registerLinksRoute(app, deps);
  registerClickRoute(app, deps);
  registerAttributeRoute(app, deps);
  registerWebhooksRoute(app, deps);
  registerBuildsRoute(app, deps);

  return app;
};
