import type { FastifyInstance } from 'fastify';
import { safeValidateEvent } from '@attribution/event-schema';
import { authenticate, extractAppKey } from '../auth.js';
import { config } from '../config.js';
import { getClientIp } from '../fingerprint.js';
import { processConversion, type ConversionInput } from '../processConversion.js';
import type { AppDeps } from '../app.js';

export const registerAttributeRoute = (app: FastifyInstance, deps: AppDeps): void => {
  const conversionExample = {
    schema_version: 1,
    event_id: '22222222-2222-4222-8222-222222222222',
    event_name: 'signup',
    visitor_id: 'v_demo',
    session_id: 's_demo',
    user_id: 'u_demo',
    timestamp: '2026-07-01T10:00:00.000Z',
    sdk_version: 'web-1.0.0',
    marketing: { click_id: 'paste-a-click_id-from-the-click-redirect' },
    properties: {},
  };

  app.post(
    '/v1/attribute',
    {
      schema: {
        tags: ['attribution'],
        summary: 'Attribute a conversion synchronously',
        description:
          'Provide a conversion event (signup or purchase). Returns the attribution_result and whether it was stored.',
        security: [{ apiKey: [] }],
        body: {
          type: 'object',
          additionalProperties: true,
          example: conversionExample,
        },
      },
    },
    async (request, reply) => {
      const auth = await authenticate(deps.pool, extractAppKey(request));
      if (!auth) {
        return reply.code(401).send({ error: 'invalid or missing app key' });
      }

      const candidate = {
        ...((request.body ?? {}) as Record<string, unknown>),
        app_id: auth.appId,
      };

      const validation = safeValidateEvent(candidate);
      if (!validation.success) {
        return reply.code(400).send({ error: validation.error.issues });
      }

      const event = validation.event;
      if (!config.conversions.includes(event.event_name)) {
        return reply
          .code(400)
          .send({ error: `event_name must be one of: ${config.conversions.join(', ')}` });
      }

      const override = {
        ip: getClientIp(request),
        userAgent: request.headers['user-agent'] ?? event.client?.user_agent,
      };

      const { decision, resultEvent, inserted } = await processConversion(
        deps,
        event as ConversionInput,
        override,
      );

      return reply.code(200).send({
        stored: inserted,
        result: decision.result,
        method: decision.method,
        attribution: resultEvent.attribution,
        attribution_result: resultEvent,
      });
    },
  );
};
