import type { FastifyInstance } from 'fastify';
import { authenticate, extractAppKey } from '../auth.js';
import { createWebhook, deleteWebhook, listWebhooks } from '../webhooks.js';
import type { AppDeps } from '../app.js';

export const registerWebhooksRoute = (app: FastifyInstance, deps: AppDeps): void => {
  app.post(
    '/v1/webhooks',
    {
      schema: {
        tags: ['webhooks'],
        summary: 'Register a webhook for attribution_result postbacks',
        security: [{ apiKey: [] }],
        body: {
          type: 'object',
          required: ['url'],
          properties: {
            url: { type: 'string', example: 'https://example.com/postback' },
            event_types: {
              type: 'array',
              items: { type: 'string' },
              example: ['attribution_result'],
            },
          },
        },
      },
    },
    async (request, reply) => {
      const auth = await authenticate(deps.pool, extractAppKey(request));
      if (!auth) {
        return reply.code(401).send({ error: 'invalid or missing app key' });
      }
      const body = (request.body ?? {}) as { url?: string; event_types?: string[] };
      if (!body.url) {
        return reply.code(400).send({ error: 'url is required' });
      }
      const webhook = await createWebhook(deps.pool, auth.appId, body.url, body.event_types);
      return reply.code(201).send({
        id: webhook.id,
        url: webhook.url,
        secret: webhook.secret,
        event_types: webhook.eventTypes,
        active: webhook.active,
      });
    },
  );

  app.get(
    '/v1/webhooks',
    {
      schema: {
        tags: ['webhooks'],
        summary: 'List webhooks for the current app',
        security: [{ apiKey: [] }],
      },
    },
    async (request, reply) => {
      const auth = await authenticate(deps.pool, extractAppKey(request));
      if (!auth) {
        return reply.code(401).send({ error: 'invalid or missing app key' });
      }
      const webhooks = await listWebhooks(deps.pool, auth.appId);
      return reply.send({
        webhooks: webhooks.map((webhook) => ({
          id: webhook.id,
          url: webhook.url,
          event_types: webhook.eventTypes,
          active: webhook.active,
          created_at: webhook.createdAt,
        })),
      });
    },
  );

  app.delete(
    '/v1/webhooks/:id',
    { schema: { tags: ['webhooks'], summary: 'Delete a webhook', security: [{ apiKey: [] }] } },
    async (request, reply) => {
      const auth = await authenticate(deps.pool, extractAppKey(request));
      if (!auth) {
        return reply.code(401).send({ error: 'invalid or missing app key' });
      }
      const { id } = request.params as { id: string };
      const removed = await deleteWebhook(deps.pool, auth.appId, id);
      if (!removed) {
        return reply.code(404).send({ error: 'webhook not found' });
      }
      return reply.code(204).send();
    },
  );
};
