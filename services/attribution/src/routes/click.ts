import { randomUUID } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import { config } from '../config.js';
import { getClientIp } from '../fingerprint.js';
import { buildRedirectUrl, getTrackingLink, recordClick } from '../links.js';
import { clicksTotal } from '../metrics.js';
import type { AppDeps } from '../app.js';

interface ClickParams {
  link_id: string;
}

export const registerClickRoute = (app: FastifyInstance, deps: AppDeps): void => {
  app.get(
    '/v1/click/:link_id',
    {
      schema: {
        tags: ['tracking-links'],
        summary: 'Record a click and redirect (302) to the destination',
        description:
          'Public endpoint. Records the click, sets first-party cookies, and 302-redirects with click_id + UTM appended.',
        params: {
          type: 'object',
          properties: { link_id: { type: 'string' } },
          required: ['link_id'],
        },
      },
    },
    async (request, reply) => {
      const { link_id: linkId } = request.params as ClickParams;
      const link = await getTrackingLink(deps.pool, linkId);
      if (!link) {
        return reply.code(404).send({ error: 'tracking link not found' });
      }

      const cookies = request.cookies as Record<string, string | undefined>;
      const visitorId = cookies[config.cookieVisitor] ?? randomUUID();

      const click = await recordClick(deps.store, link, {
        ip: getClientIp(request),
        userAgent: request.headers['user-agent'],
        referrer: typeof request.headers.referer === 'string' ? request.headers.referer : undefined,
        visitorId,
      });

      clicksTotal.inc();

      const cookieOptions = {
        path: '/',
        maxAge: Math.ceil(config.attributionWindowMs / 1000),
        sameSite: 'lax' as const,
        domain: config.cookieDomain,
      };
      reply.setCookie(config.cookieVisitor, visitorId, cookieOptions);
      reply.setCookie(config.cookieClick, click.click_id, cookieOptions);

      return reply.redirect(buildRedirectUrl(link, click.click_id), 302);
    },
  );
};
