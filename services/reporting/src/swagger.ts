import type { FastifyInstance } from 'fastify';
import swagger from '@fastify/swagger';
import swaggerUi from '@fastify/swagger-ui';

export const registerSwagger = async (app: FastifyInstance): Promise<void> => {
  await app.register(swagger, {
    openapi: {
      info: {
        title: 'Attribution Reporting API',
        description:
          'Conversions, retention, funnel, cohort, and LTV/ROAS reports. Authenticate with the App Key (Authorize button, header x-api-key). Default dev key: dev-key-123.',
        version: '0.1.0',
      },
      tags: [
        { name: 'reports', description: 'Analytics reports' },
        { name: 'management', description: 'Apps and app keys' },
        { name: 'privacy', description: 'Consent and GDPR data erasure' },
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
