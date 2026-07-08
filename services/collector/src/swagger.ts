import type { FastifyInstance } from 'fastify';
import swagger from '@fastify/swagger';
import swaggerUi from '@fastify/swagger-ui';

export const registerSwagger = async (app: FastifyInstance): Promise<void> => {
  await app.register(swagger, {
    openapi: {
      info: {
        title: 'Attribution Collector API',
        description:
          'Event ingestion gateway. Authenticate with the App Key (Authorize button, header x-api-key). Default dev key: dev-key-123.',
        version: '0.1.0',
      },
      tags: [
        { name: 'events', description: 'Event ingestion' },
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
