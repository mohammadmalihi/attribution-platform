import type { FastifyInstance } from 'fastify';
import swagger from '@fastify/swagger';
import swaggerUi from '@fastify/swagger-ui';

export const registerSwagger = async (app: FastifyInstance): Promise<void> => {
  await app.register(swagger, {
    openapi: {
      info: {
        title: 'Attribution Anti-Fraud API',
        description:
          'Bot filtering, click/conversion velocity, timing, and receipt checks. Authenticate with the App Key (Authorize button, header x-api-key).',
        version: '0.1.0',
      },
      tags: [
        { name: 'fraud', description: 'Fraud scoring and flags' },
        { name: 'system', description: 'Health and metrics' },
      ],
      components: {
        securitySchemes: {
          apiKey: { type: 'apiKey', name: 'x-api-key', in: 'header' },
        },
      },
    },
  });

  await app.register(swaggerUi, {
    routePrefix: '/docs',
    uiConfig: { docExpansion: 'list', tryItOutEnabled: true },
  });
};
