import type { FastifyInstance } from 'fastify';
import { authenticate, extractAppKey } from '../auth.js';
import { config } from '../config.js';
import { createTrackingLink, listTrackingLinks } from '../links.js';
import { linksTotal } from '../metrics.js';
import type { AppDeps } from '../app.js';

interface CreateLinkBody {
  destination_url?: string;
  name?: string;
  source?: string;
  medium?: string;
  campaign?: string;
  content?: string;
}

const isValidUrl = (value: string): boolean => {
  try {
    new URL(value);
    return true;
  } catch {
    return false;
  }
};

export const registerLinksRoute = (app: FastifyInstance, deps: AppDeps): void => {
  app.get(
    '/v1/links',
    {
      schema: {
        tags: ['tracking-links'],
        summary: 'List tracking links for the authenticated app',
        security: [{ apiKey: [] }],
      },
    },
    async (request, reply) => {
      const auth = await authenticate(deps.pool, extractAppKey(request));
      if (!auth) {
        return reply.code(401).send({ error: 'invalid or missing app key' });
      }
      const links = await listTrackingLinks(deps.pool, auth.appId);
      return reply.send({
        links: links.map((link) => ({
          link_id: link.link_id,
          url: `${config.publicBaseUrl}/v1/click/${link.link_id}`,
          destination_url: link.destination_url,
          source: link.source,
          medium: link.medium,
          campaign: link.campaign,
          content: link.content,
          click_count: link.click_count,
          created_at: link.created_at,
        })),
      });
    },
  );

  app.post(
    '/v1/links',
    {
      schema: {
        tags: ['tracking-links'],
        summary: 'Create a tracking link',
        security: [{ apiKey: [] }],
        body: {
          type: 'object',
          required: ['destination_url'],
          properties: {
            destination_url: { type: 'string', example: 'https://shop.example.com/pricing' },
            name: { type: 'string' },
            source: { type: 'string', example: 'google' },
            medium: { type: 'string', example: 'cpc' },
            campaign: { type: 'string', example: 'summer_sale' },
            content: { type: 'string' },
          },
        },
      },
    },
    async (request, reply) => {
      const auth = await authenticate(deps.pool, extractAppKey(request));
      if (!auth) {
        return reply.code(401).send({ error: 'invalid or missing app key' });
      }

      const body = (request.body ?? {}) as CreateLinkBody;
      if (!body.destination_url || !isValidUrl(body.destination_url)) {
        return reply.code(400).send({ error: 'destination_url must be a valid URL' });
      }

      const link = await createTrackingLink(deps.pool, {
        appId: auth.appId,
        name: body.name,
        destinationUrl: body.destination_url,
        source: body.source,
        medium: body.medium,
        campaign: body.campaign,
        content: body.content,
      });

      linksTotal.inc();

      return reply.code(201).send({
        link_id: link.link_id,
        url: `${config.publicBaseUrl}/v1/click/${link.link_id}`,
        destination_url: link.destination_url,
        source: link.source,
        medium: link.medium,
        campaign: link.campaign,
        content: link.content,
      });
    },
  );
};
