import type { FastifyInstance } from 'fastify';
import { config } from '../config.js';
import { authenticate, extractAppKey } from '../auth.js';
import { getClientIp } from '../enrich.js';
import { ingestOne, type IngestResult } from '../ingest.js';
import { batchSize, errorsTotal } from '../metrics.js';
import type { AppDeps } from '../app.js';

interface S2SBody {
  ip?: string;
  events?: unknown[];
  [key: string]: unknown;
}

const extractEvents = (body: S2SBody): unknown[] | null => {
  if (Array.isArray(body.events)) {
    return body.events;
  }
  const rest: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(body)) {
    if (key !== 'ip' && key !== 'events') {
      rest[key] = value;
    }
  }
  return Object.keys(rest).length > 0 ? [rest] : null;
};

export const registerS2SRoute = (app: FastifyInstance, deps: AppDeps): void => {
  app.post(
    '/v1/s2s/events',
    {
      schema: {
        tags: ['events'],
        summary: 'Server-to-server ingestion for backend-originated conversions',
        description:
          'Same event contract as /v1/events, minus browser-only enrichment. Pass the end user IP explicitly via "ip" (defaults to the caller IP, which is usually the customer server, not the end user).',
        security: [{ apiKey: [] }],
        body: {
          type: 'object',
          additionalProperties: true,
          properties: { ip: { type: 'string', example: '203.0.113.7' } },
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

      const body = (request.body ?? {}) as S2SBody;
      const events = extractEvents(body);
      if (!events || events.length === 0) {
        return reply
          .code(400)
          .send({ error: 'request body must be an event or { events: [...] }' });
      }
      if (events.length > config.maxBatchSize) {
        return reply
          .code(413)
          .send({ error: `batch too large, maximum is ${config.maxBatchSize}` });
      }

      batchSize.observe(events.length);

      const meta = {
        ip: body.ip ?? getClientIp(request),
        userAgent: request.headers['user-agent'],
      };

      const results: IngestResult[] = [];
      for (const raw of events) {
        results.push(await ingestOne(deps, raw, auth.appId, meta, 's2s'));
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
