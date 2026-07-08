import type { FastifyInstance } from 'fastify';
import { authenticate, extractAppKey } from '../auth.js';
import { cacheKey, cacheTtl, withCache } from '../cache.js';
import { parseGroupBy, parsePagination, parseTimeRange, type QueryLike } from '../query.js';
import { runConversionsReport } from '../reports/conversions.js';
import { runRetentionReport } from '../reports/retention.js';
import { runFunnelReport } from '../reports/funnel.js';
import { runCohortReport } from '../reports/cohorts.js';
import { runLtvReport } from '../reports/ltv.js';
import { runTimeseriesReport } from '../reports/timeseries.js';
import { runLandingEngagementReport } from '../reports/landingEngagement.js';
import type { AppDeps } from '../app.js';

const CONVERSION_EVENT_NAMES = ['signup', 'purchase'];

export const registerReportsRoutes = async (app: FastifyInstance, deps: AppDeps): Promise<void> => {
  await app.register(async (scoped) => {
    scoped.addHook('preHandler', async (request, reply) => {
      const auth = await authenticate(deps.pool, extractAppKey(request));
      if (!auth) {
        return reply.code(401).send({ error: 'invalid or missing app key' });
      }
      (request as typeof request & { appId: string }).appId = auth.appId;
    });

    registerReportRoutesOn(scoped, deps);
  });
};

const registerReportRoutesOn = (app: FastifyInstance, deps: AppDeps): void => {
  app.get(
    '/v1/reports/conversions',
    {
      schema: {
        tags: ['reports'],
        summary: 'Conversions/events by source, medium, campaign, event_name',
        security: [{ apiKey: [] }],
        querystring: {
          type: 'object',
          properties: {
            from: { type: 'string' },
            to: { type: 'string' },
            group_by: { type: 'string', example: 'source,medium,campaign' },
            event_names: { type: 'string', example: 'signup,purchase' },
            page: { type: 'integer' },
            page_size: { type: 'integer' },
          },
        },
      },
    },
    async (request, reply) => {
      const appId = (request as typeof request & { appId: string }).appId;
      const query = request.query as QueryLike & { event_names?: string };
      const range = parseTimeRange(query);
      const groupBy = parseGroupBy(
        query,
        ['source', 'medium', 'campaign', 'event_name'],
        ['source'],
      );
      const pagination = parsePagination(query);
      const eventNames =
        typeof query.event_names === 'string'
          ? query.event_names.split(',').map((value) => value.trim())
          : undefined;

      const key = cacheKey('conversions', appId, { range, groupBy, eventNames, pagination });
      const result = await withCache(
        deps.redis,
        key,
        cacheTtl(),
        () => runConversionsReport(deps.pool, { appId, range, groupBy, eventNames, pagination }),
        'conversions',
      );
      return reply.send(result);
    },
  );

  app.get(
    '/v1/reports/retention',
    {
      schema: {
        tags: ['reports'],
        summary: 'Day 1 / 7 / 30 retention by source',
        security: [{ apiKey: [] }],
        querystring: {
          type: 'object',
          properties: {
            from: { type: 'string' },
            to: { type: 'string' },
            group_by: { type: 'string', example: 'source' },
          },
        },
      },
    },
    async (request, reply) => {
      const appId = (request as typeof request & { appId: string }).appId;
      const query = request.query as QueryLike;
      const range = parseTimeRange(query);
      const groupBySource = query.group_by !== 'none';

      const key = cacheKey('retention', appId, { range, groupBySource });
      const result = await withCache(
        deps.redis,
        key,
        cacheTtl(),
        () => runRetentionReport(deps.pool, { appId, range, groupBySource }),
        'retention',
      );
      return reply.send(result);
    },
  );

  app.post(
    '/v1/reports/funnel',
    {
      schema: {
        tags: ['reports'],
        summary: 'Configurable funnel over an ordered list of event names',
        security: [{ apiKey: [] }],
        body: {
          type: 'object',
          required: ['steps'],
          properties: {
            steps: {
              type: 'array',
              items: { type: 'string' },
              example: ['page_view', 'signup', 'purchase'],
            },
            from: { type: 'string' },
            to: { type: 'string' },
          },
        },
      },
    },
    async (request, reply) => {
      const appId = (request as typeof request & { appId: string }).appId;
      const body = (request.body ?? {}) as { steps?: unknown; from?: unknown; to?: unknown };
      if (!Array.isArray(body.steps) || body.steps.length === 0) {
        return reply.code(400).send({ error: 'steps must be a non-empty array of event names' });
      }
      const steps = body.steps.map(String);
      const range = parseTimeRange(body as QueryLike);

      const key = cacheKey('funnel', appId, { range, steps });
      const result = await withCache(
        deps.redis,
        key,
        cacheTtl(),
        () => runFunnelReport(deps.pool, { appId, range, steps }),
        'funnel',
      );
      return reply.send(result);
    },
  );

  app.get(
    '/v1/reports/cohorts',
    {
      schema: {
        tags: ['reports'],
        summary: 'Weekly acquisition cohorts and their return-activity retention',
        security: [{ apiKey: [] }],
        querystring: {
          type: 'object',
          properties: {
            from: { type: 'string' },
            to: { type: 'string' },
            periods: { type: 'integer', example: 4 },
          },
        },
      },
    },
    async (request, reply) => {
      const appId = (request as typeof request & { appId: string }).appId;
      const query = request.query as QueryLike & { periods?: unknown };
      const range = parseTimeRange(query);
      const periods = Math.min(Math.max(1, Number(query.periods ?? 4) || 4), 12);

      const key = cacheKey('cohorts', appId, { range, periods });
      const result = await withCache(
        deps.redis,
        key,
        cacheTtl(),
        () => runCohortReport(deps.pool, { appId, range, periods }),
        'cohorts',
      );
      return reply.send(result);
    },
  );

  app.get(
    '/v1/reports/ltv',
    {
      schema: {
        tags: ['reports'],
        summary: 'Basic LTV and ROAS by source or campaign',
        security: [{ apiKey: [] }],
        querystring: {
          type: 'object',
          properties: {
            from: { type: 'string' },
            to: { type: 'string' },
            group_by: { type: 'string', enum: ['source', 'campaign'], example: 'campaign' },
          },
        },
      },
    },
    async (request, reply) => {
      const appId = (request as typeof request & { appId: string }).appId;
      const query = request.query as QueryLike & { group_by?: string };
      const range = parseTimeRange(query);
      const groupBy = query.group_by === 'campaign' ? 'campaign' : 'source';

      const key = cacheKey('ltv', appId, { range, groupBy });
      const result = await withCache(
        deps.redis,
        key,
        cacheTtl(),
        () => runLtvReport(deps.pool, { appId, range, groupBy }),
        'ltv',
      );
      return reply.send(result);
    },
  );

  app.get(
    '/v1/reports/timeseries',
    {
      schema: {
        tags: ['reports'],
        summary: 'Daily events and conversions over a time range',
        security: [{ apiKey: [] }],
        querystring: {
          type: 'object',
          properties: {
            from: { type: 'string' },
            to: { type: 'string' },
          },
        },
      },
    },
    async (request, reply) => {
      const appId = (request as typeof request & { appId: string }).appId;
      const query = request.query as QueryLike;
      const range = parseTimeRange(query);

      const key = cacheKey('timeseries', appId, { range });
      const result = await withCache(
        deps.redis,
        key,
        cacheTtl(),
        () =>
          runTimeseriesReport(deps.pool, {
            appId,
            range,
            conversionEvents: CONVERSION_EVENT_NAMES,
          }),
        'timeseries',
      );
      return reply.send(result);
    },
  );

  app.get(
    '/v1/reports/landing-engagement',
    {
      schema: {
        tags: ['reports'],
        summary: 'Landing page views vs downloads by source/campaign',
        security: [{ apiKey: [] }],
        querystring: {
          type: 'object',
          properties: {
            from: { type: 'string' },
            to: { type: 'string' },
          },
        },
      },
    },
    async (request, reply) => {
      const appId = (request as typeof request & { appId: string }).appId;
      const query = request.query as QueryLike;
      const range = parseTimeRange(query);

      const key = cacheKey('landing-engagement', appId, { range });
      const result = await withCache(
        deps.redis,
        key,
        cacheTtl(),
        () => runLandingEngagementReport(deps.pool, { appId, range }),
        'landing-engagement',
      );
      return reply.send(result);
    },
  );
};
