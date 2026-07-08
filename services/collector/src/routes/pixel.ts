import type { FastifyInstance } from 'fastify';
import { authenticate, extractAppKey } from '../auth.js';
import { getClientIp } from '../enrich.js';
import { ingestOne } from '../ingest.js';
import { errorsTotal } from '../metrics.js';
import { TRANSPARENT_GIF, eventFromPixelQuery, type PixelQuery } from '../pixel.js';
import type { AppDeps } from '../app.js';

const sendPixel = (reply: import('fastify').FastifyReply) =>
  reply
    .header('content-type', 'image/gif')
    .header('cache-control', 'no-store, no-cache, must-revalidate, private')
    .header('pragma', 'no-cache')
    .send(TRANSPARENT_GIF);

export const registerPixelRoute = (app: FastifyInstance, deps: AppDeps): void => {
  app.get(
    '/v1/pixel',
    {
      schema: {
        tags: ['events'],
        summary: 'Tracking pixel / beacon (returns a 1x1 GIF)',
        description:
          'GET beacon for contexts where a JS POST is not possible. Pass the app key as the k query param. Always returns a GIF.',
        querystring: {
          type: 'object',
          properties: {
            k: { type: 'string', description: 'App key' },
            e: { type: 'string', description: 'event_name (default page_view)' },
            vid: { type: 'string', description: 'visitor_id' },
            sid: { type: 'string', description: 'session_id' },
            eid: { type: 'string', description: 'event_id' },
            url: { type: 'string' },
            path: { type: 'string' },
            ref: { type: 'string' },
            title: { type: 'string' },
            utm_source: { type: 'string' },
            utm_medium: { type: 'string' },
            utm_campaign: { type: 'string' },
            click_id: { type: 'string' },
          },
        },
      },
    },
    async (request, reply) => {
      const auth = await authenticate(deps.redis, deps.pool, extractAppKey(request));
      if (!auth) {
        errorsTotal.inc({ type: 'pixel_unauthorized' });
        return sendPixel(reply);
      }

      if (await deps.isOverloaded()) {
        errorsTotal.inc({ type: 'backpressure' });
        return sendPixel(reply);
      }

      const event = eventFromPixelQuery(request.query as PixelQuery, auth.appId);
      const meta = { ip: getClientIp(request), userAgent: request.headers['user-agent'] };

      const result = await ingestOne(deps, event, auth.appId, meta);
      if (result.outcome === 'rejected') {
        errorsTotal.inc({ type: 'pixel_invalid' });
      }

      return sendPixel(reply);
    },
  );
};
