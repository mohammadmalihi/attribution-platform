import type { FastifyInstance } from 'fastify';
import { config } from '../config.js';
import { authenticate, extractAppKey } from '../auth.js';
import { getClientIp } from '../enrich.js';
import { ingestOne, type IngestResult } from '../ingest.js';
import { batchSize, errorsTotal } from '../metrics.js';
import type { AppDeps } from '../app.js';

const extractEvents = (body: unknown): unknown[] | null => {
  if (Array.isArray(body)) {
    return body;
  }
  if (body && typeof body === 'object') {
    const maybe = (body as Record<string, unknown>).events;
    if (Array.isArray(maybe)) {
      return maybe;
    }
    return [body];
  }
  return null;
};

export const registerEventsRoute = (app: FastifyInstance, deps: AppDeps): void => {
  const eventExample = {
    schema_version: 1,
    event_id: '11111111-1111-4111-8111-111111111111',
    event_name: 'signup',
    visitor_id: 'v_demo',
    session_id: 's_demo',
    user_id: 'u_demo',
    timestamp: '2026-07-01T10:00:00.000Z',
    sdk_version: 'web-1.0.0',
    page: { url: 'https://ex.com/signup', path: '/signup' },
    properties: { method: 'email' },
  };

  app.post(
    '/v1/events',
    {
      schema: {
        tags: ['events'],
        summary: 'Ingest one or many events',
        description:
          'Accepts a single event object, an array of events, or { "events": [...] }. Validated, enriched, and enqueued.',
        security: [{ apiKey: [] }],
        body: {
          description: 'A single event, an array of events, or { events: [...] }',
          oneOf: [
            { type: 'object', additionalProperties: true },
            { type: 'array', items: { type: 'object', additionalProperties: true } },
          ],
          example: eventExample,
        },
      },
    },
    async (request, reply) => {
      const auth = await authenticate(deps.redis, deps.pool, extractAppKey(request));
      if (!auth) {
        return reply.code(401).send({ error: 'invalid or missing app key' });
      }

      if (await deps.isOverloaded()) {
        errorsTotal.inc({ type: 'backpressure' });
        return reply.code(503).header('retry-after', '5').send({ error: 'collector overloaded' });
      }

      const events = extractEvents(request.body);
      if (!events || events.length === 0) {
        return reply.code(400).send({ error: 'request body must be an event or a list of events' });
      }
      if (events.length > config.maxBatchSize) {
        return reply
          .code(413)
          .send({ error: `batch too large, maximum is ${config.maxBatchSize}` });
      }

      batchSize.observe(events.length);

      const meta = {
        ip: getClientIp(request),
        userAgent: request.headers['user-agent'],
      };

      const results: IngestResult[] = [];
      for (const raw of events) {
        results.push(await ingestOne(deps, raw, auth.appId, meta));
      }

      const summary = {
        accepted: results.filter((r) => r.outcome === 'accepted').length,
        duplicate: results.filter((r) => r.outcome === 'duplicate').length,
        rejected: results.filter((r) => r.outcome === 'rejected').length,
      };

      const single = events.length === 1;
      if (single && summary.rejected === 1) {
        return reply.code(400).send({ ...summary, results });
      }

      return reply.code(202).send({ ...summary, results });
    },
  );
};
