import type { FastifyInstance } from 'fastify';
import swagger from '@fastify/swagger';
import swaggerUi from '@fastify/swagger-ui';

export const registerSwagger = async (app: FastifyInstance): Promise<void> => {
  await app.register(swagger, {
    openapi: {
      info: {
        title: 'Attribution Engine API',
        description:
          'Tracking links, click recording, and conversion attribution. Authenticate with the App Key (Authorize button, header x-api-key). Default dev key: dev-key-123.',
        version: '0.1.0',
      },
      tags: [
        { name: 'tracking-links', description: 'Create links and record clicks' },
        { name: 'attribution', description: 'Attribute conversions' },
        { name: 'webhooks', description: 'Postback registration and delivery' },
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
