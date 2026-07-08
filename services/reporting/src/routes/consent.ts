import type { FastifyInstance } from 'fastify';
import { authenticate, extractAppKey } from '../auth.js';
import type { AppDeps } from '../app.js';

export const registerConsentRoutes = (app: FastifyInstance, deps: AppDeps): void => {
  app.post(
    '/v1/consent',
    {
      schema: {
        tags: ['privacy'],
        summary: 'Record a visitor consent decision',
        security: [{ apiKey: [] }],
        body: {
          type: 'object',
          required: ['visitor_id', 'granted'],
          properties: {
            visitor_id: { type: 'string' },
            granted: { type: 'boolean' },
          },
        },
      },
    },
    async (request, reply) => {
      const auth = await authenticate(deps.pool, extractAppKey(request));
      if (!auth) {
        return reply.code(401).send({ error: 'invalid or missing app key' });
      }
      const body = (request.body ?? {}) as { visitor_id?: string; granted?: boolean };
      if (!body.visitor_id || typeof body.granted !== 'boolean') {
        return reply.code(400).send({ error: 'visitor_id and granted are required' });
      }
      await deps.pool.query(
        `INSERT INTO consents (app_id, visitor_id, granted, updated_at)
         VALUES ($1,$2,$3,now())
         ON CONFLICT (app_id, visitor_id) DO UPDATE SET granted = EXCLUDED.granted, updated_at = now()`,
        [auth.appId, body.visitor_id, body.granted],
      );
      return reply.code(204).send();
    },
  );

  app.get(
    '/v1/consent/:visitorId',
    {
      schema: {
        tags: ['privacy'],
        summary: 'Get the current consent state for a visitor',
        security: [{ apiKey: [] }],
      },
    },
    async (request, reply) => {
      const auth = await authenticate(deps.pool, extractAppKey(request));
      if (!auth) {
        return reply.code(401).send({ error: 'invalid or missing app key' });
      }
      const { visitorId } = request.params as { visitorId: string };
      const result = await deps.pool.query<{ granted: boolean; updated_at: string }>(
        `SELECT granted, updated_at FROM consents WHERE app_id = $1 AND visitor_id = $2`,
        [auth.appId, visitorId],
      );
      const row = result.rows[0];
      return reply.send({
        visitor_id: visitorId,
        granted: row?.granted ?? null,
        updated_at: row?.updated_at ?? null,
      });
    },
  );
};
