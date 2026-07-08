import { randomUUID } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import { authenticate, extractAppKey } from '../auth.js';
import type { AppDeps } from '../app.js';

export const registerPrivacyRoutes = (app: FastifyInstance, deps: AppDeps): void => {
  app.post(
    '/v1/privacy/delete',
    {
      schema: {
        tags: ['privacy'],
        summary: 'Erase all stored data for a visitor and/or user (GDPR right to erasure)',
        security: [{ apiKey: [] }],
        body: {
          type: 'object',
          properties: {
            visitor_id: { type: 'string' },
            user_id: { type: 'string' },
          },
        },
      },
    },
    async (request, reply) => {
      const auth = await authenticate(deps.pool, extractAppKey(request));
      if (!auth) {
        return reply.code(401).send({ error: 'invalid or missing app key' });
      }
      const body = (request.body ?? {}) as { visitor_id?: string; user_id?: string };
      if (!body.visitor_id && !body.user_id) {
        return reply.code(400).send({ error: 'visitor_id or user_id is required' });
      }

      const eventsResult = await deps.pool.query(
        `DELETE FROM events WHERE app_id = $1 AND (($2::text IS NOT NULL AND visitor_id = $2) OR ($3::text IS NOT NULL AND user_id = $3))`,
        [auth.appId, body.visitor_id ?? null, body.user_id ?? null],
      );
      const clicksResult = await deps.pool.query(
        `DELETE FROM clicks WHERE app_id = $1 AND $2::text IS NOT NULL AND visitor_id = $2`,
        [auth.appId, body.visitor_id ?? null],
      );
      const attributionResult = await deps.pool.query(
        `DELETE FROM attribution_results WHERE app_id = $1 AND (($2::text IS NOT NULL AND visitor_id = $2) OR ($3::text IS NOT NULL AND user_id = $3))`,
        [auth.appId, body.visitor_id ?? null, body.user_id ?? null],
      );
      await deps.pool.query(
        `DELETE FROM consents WHERE app_id = $1 AND $2::text IS NOT NULL AND visitor_id = $2`,
        [auth.appId, body.visitor_id ?? null],
      );

      const summary = {
        events_deleted: eventsResult.rowCount ?? 0,
        clicks_deleted: clicksResult.rowCount ?? 0,
        attribution_results_deleted: attributionResult.rowCount ?? 0,
      };

      await deps.pool.query(
        `INSERT INTO deletion_requests (id, app_id, visitor_id, user_id, events_deleted, clicks_deleted, attribution_results_deleted)
         VALUES ($1,$2,$3,$4,$5,$6,$7)`,
        [
          randomUUID(),
          auth.appId,
          body.visitor_id ?? null,
          body.user_id ?? null,
          summary.events_deleted,
          summary.clicks_deleted,
          summary.attribution_results_deleted,
        ],
      );

      return reply.send(summary);
    },
  );
};
