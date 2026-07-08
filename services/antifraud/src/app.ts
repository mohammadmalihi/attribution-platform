import Fastify, { type FastifyError, type FastifyInstance } from 'fastify';
import cors from '@fastify/cors';
import type { Pool } from 'pg';
import { registerSwagger } from './swagger.js';
import { registerFraudRoutes } from './routes/fraud.js';
import { registerSystemRoutes } from './routes/system.js';

export interface AppDeps {
  pool: Pool;
}

export const buildApp = async (deps: AppDeps): Promise<FastifyInstance> => {
  const app = Fastify({
    logger: true,
    trustProxy: true,
    ajv: { customOptions: { keywords: ['example'] } },
  });

  await registerSwagger(app);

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
  await registerFraudRoutes(app, deps);

  return app;
};
