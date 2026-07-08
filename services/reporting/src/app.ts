import Fastify, { type FastifyError, type FastifyInstance } from 'fastify';
import cors from '@fastify/cors';
import type { Pool } from 'pg';
import type { Redis } from 'ioredis';
import { registerSwagger } from './swagger.js';
import { registerReportsRoutes } from './routes/reports.js';
import { registerSystemRoutes } from './routes/system.js';
import { registerAppsRoutes } from './routes/apps.js';
import { registerKeysRoutes } from './routes/keys.js';
import { registerConsentRoutes } from './routes/consent.js';
import { registerPrivacyRoutes } from './routes/privacy.js';

export interface AppDeps {
  pool: Pool;
  redis: Redis;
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
  registerAppsRoutes(app, deps);
  registerKeysRoutes(app, deps);
  registerConsentRoutes(app, deps);
  registerPrivacyRoutes(app, deps);
  await registerReportsRoutes(app, deps);

  return app;
};
