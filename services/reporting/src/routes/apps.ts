import { randomBytes } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import { authenticate, extractAppKey } from '../auth.js';
import type { AppDeps } from '../app.js';

const generateKey = (): string => `ak_live_${randomBytes(16).toString('hex')}`;

const slugify = (name: string): string =>
  name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 40) || 'app';

export const registerAppsRoutes = (app: FastifyInstance, deps: AppDeps): void => {
  app.get(
    '/v1/apps',
    {
      schema: {
        tags: ['management'],
        summary: 'List apps accessible to the current key',
        security: [{ apiKey: [] }],
      },
    },
    async (request, reply) => {
      const auth = await authenticate(deps.pool, extractAppKey(request));
      if (!auth) {
        return reply.code(401).send({ error: 'invalid or missing app key' });
      }

      const appRow = await deps.pool.query<{ app_id: string; name: string; created_at: string }>(
        `SELECT app_id, name, created_at FROM apps WHERE app_id = $1 LIMIT 1`,
        [auth.appId],
      );
      const eventsRow = await deps.pool.query<{ count: string }>(
        `SELECT count(*)::int AS count FROM events WHERE app_id = $1 AND "timestamp" >= now() - interval '30 days'`,
        [auth.appId],
      );

      const record = appRow.rows[0];
      if (!record) {
        return reply.send({ apps: [] });
      }

      return reply.send({
        apps: [
          {
            app_id: record.app_id,
            name: record.name,
            platform: 'Web',
            events_30d: Number(eventsRow.rows[0]?.count ?? 0),
            status: 'active',
            created_at: record.created_at,
          },
        ],
      });
    },
  );

  app.post(
    '/v1/apps',
    {
      schema: {
        tags: ['management'],
        summary: 'Create a new app and issue its first app key',
        security: [{ apiKey: [] }],
        body: {
          type: 'object',
          required: ['name'],
          properties: {
            name: { type: 'string', example: 'My New App' },
            platform: { type: 'string', example: 'Web' },
          },
        },
      },
    },
    async (request, reply) => {
      const auth = await authenticate(deps.pool, extractAppKey(request));
      if (!auth) {
        return reply.code(401).send({ error: 'invalid or missing app key' });
      }

      const body = (request.body ?? {}) as { name?: string };
      const name = typeof body.name === 'string' ? body.name.trim() : '';
      if (!name) {
        return reply.code(400).send({ error: 'name is required' });
      }

      const baseSlug = slugify(name);
      let appId = `app_${baseSlug}`;
      for (let attempt = 0; attempt < 5; attempt += 1) {
        const existing = await deps.pool.query(`SELECT 1 FROM apps WHERE app_id = $1`, [appId]);
        if (existing.rowCount === 0) {
          break;
        }
        appId = `app_${baseSlug}_${randomBytes(2).toString('hex')}`;
      }

      await deps.pool.query(`INSERT INTO apps (app_id, name) VALUES ($1, $2)`, [appId, name]);

      const appKey = generateKey();
      await deps.pool.query(
        `INSERT INTO app_keys (app_key, app_id, label) VALUES ($1, $2, 'Default')`,
        [appKey, appId],
      );

      return reply.code(201).send({ app_id: appId, name, app_key: appKey });
    },
  );
};
