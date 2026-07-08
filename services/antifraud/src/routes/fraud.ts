import type { FastifyInstance } from 'fastify';
import { authenticate, extractAppKey } from '../auth.js';
import { scoreClick, scoreConversion } from '../scoring.js';
import { listFraudFlags } from '../flagStore.js';
import { flagsTotal, scanDuration } from '../metrics.js';
import type { AppDeps } from '../app.js';

export const registerFraudRoutes = async (app: FastifyInstance, deps: AppDeps): Promise<void> => {
  await app.register(async (scoped) => {
    scoped.addHook('preHandler', async (request, reply) => {
      const auth = await authenticate(deps.pool, extractAppKey(request));
      if (!auth) {
        return reply.code(401).send({ error: 'invalid or missing app key' });
      }
      (request as typeof request & { appId: string }).appId = auth.appId;
    });

    scoped.post(
      '/v1/fraud/check-click',
      {
        schema: {
          tags: ['fraud'],
          summary: 'Score a click for bot traffic and velocity abuse',
          security: [{ apiKey: [] }],
          body: {
            type: 'object',
            required: ['click_id'],
            properties: { click_id: { type: 'string' } },
          },
        },
      },
      async (request, reply) => {
        const appId = (request as typeof request & { appId: string }).appId;
        const body = request.body as { click_id: string };
        const startedAt = Date.now();
        const flag = await scoreClick(deps.pool, appId, body.click_id);
        scanDuration.observe({ entity_type: 'click' }, (Date.now() - startedAt) / 1000);
        if (!flag) {
          return reply.code(404).send({ error: 'click not found' });
        }
        flagsTotal.inc({ entity_type: 'click', outcome: flag.isFraud ? 'flagged' : 'clean' });
        return reply.send(flag);
      },
    );

    scoped.post(
      '/v1/fraud/check-conversion',
      {
        schema: {
          tags: ['fraud'],
          summary: 'Score a conversion for timing anomalies and receipt validity',
          security: [{ apiKey: [] }],
          body: {
            type: 'object',
            required: ['conversion_event_id'],
            properties: { conversion_event_id: { type: 'string' } },
          },
        },
      },
      async (request, reply) => {
        const appId = (request as typeof request & { appId: string }).appId;
        const body = request.body as { conversion_event_id: string };
        const startedAt = Date.now();
        const flag = await scoreConversion(deps.pool, appId, body.conversion_event_id);
        scanDuration.observe({ entity_type: 'conversion' }, (Date.now() - startedAt) / 1000);
        if (!flag) {
          return reply.code(404).send({ error: 'conversion not found' });
        }
        flagsTotal.inc({ entity_type: 'conversion', outcome: flag.isFraud ? 'flagged' : 'clean' });
        return reply.send(flag);
      },
    );

    scoped.get(
      '/v1/fraud/flags',
      {
        schema: {
          tags: ['fraud'],
          summary: 'List fraud flags for the current app',
          security: [{ apiKey: [] }],
          querystring: {
            type: 'object',
            properties: { entity_type: { type: 'string', enum: ['click', 'conversion'] } },
          },
        },
      },
      async (request, reply) => {
        const appId = (request as typeof request & { appId: string }).appId;
        const query = request.query as { entity_type?: string };
        const flags = await listFraudFlags(deps.pool, appId, query.entity_type);
        return reply.send({ flags });
      },
    );
  });
};
