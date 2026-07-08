import { randomBytes } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import { authenticate, extractAppKey } from '../auth.js';
import type { AppDeps } from '../app.js';

const maskKey = (key: string): string => {
  if (key.length <= 6) {
    return `••••${key.slice(-2)}`;
  }
  return `${key.slice(0, 4)}••••${key.slice(-4)}`;
};

const generateKey = (): string => `ak_live_${randomBytes(16).toString('hex')}`;

export const registerKeysRoutes = (app: FastifyInstance, deps: AppDeps): void => {
  app.get(
    '/v1/keys',
    {
      schema: {
        tags: ['management'],
        summary: 'List app keys for the current app',
        security: [{ apiKey: [] }],
      },
    },
    async (request, reply) => {
      const auth = await authenticate(deps.pool, extractAppKey(request));
      if (!auth) {
        return reply.code(401).send({ error: 'invalid or missing app key' });
      }

      const result = await deps.pool.query<{
        id: string;
        app_key: string;
        label: string | null;
        created_at: string;
        revoked_at: string | null;
      }>(
        `SELECT id, app_key, label, created_at, revoked_at FROM app_keys WHERE app_id = $1 ORDER BY created_at DESC`,
        [auth.appId],
      );

      return reply.send({
        keys: result.rows.map((row) => ({
          id: row.id,
          key_preview: maskKey(row.app_key),
          label: row.label,
          created_at: row.created_at,
          revoked: row.revoked_at !== null,
        })),
      });
    },
  );

  app.post(
    '/v1/keys',
    {
      schema: {
        tags: ['management'],
        summary: 'Create a new app key for the current app',
        security: [{ apiKey: [] }],
        body: {
          type: 'object',
          properties: { label: { type: 'string', example: 'Staging' } },
        },
      },
    },
    async (request, reply) => {
      const auth = await authenticate(deps.pool, extractAppKey(request));
      if (!auth) {
        return reply.code(401).send({ error: 'invalid or missing app key' });
      }

      const body = (request.body ?? {}) as { label?: string };
      const newKey = generateKey();
      const result = await deps.pool.query<{ id: string }>(
        `INSERT INTO app_keys (app_key, app_id, label) VALUES ($1, $2, $3) RETURNING id`,
        [newKey, auth.appId, body.label ?? null],
      );

      return reply
        .code(201)
        .send({ id: result.rows[0]!.id, app_key: newKey, label: body.label ?? null });
    },
  );

  app.post(
    '/v1/keys/:id/revoke',
    {
      schema: {
        tags: ['management'],
        summary: 'Revoke an app key immediately',
        security: [{ apiKey: [] }],
      },
    },
    async (request, reply) => {
      const auth = await authenticate(deps.pool, extractAppKey(request));
      if (!auth) {
        return reply.code(401).send({ error: 'invalid or missing app key' });
      }
      const { id } = request.params as { id: string };
      const result = await deps.pool.query(
        `UPDATE app_keys SET revoked_at = now() WHERE id = $1 AND app_id = $2 AND revoked_at IS NULL`,
        [id, auth.appId],
      );
      if ((result.rowCount ?? 0) === 0) {
        return reply.code(404).send({ error: 'key not found or already revoked' });
      }
      return reply.code(204).send();
    },
  );

  app.post(
    '/v1/keys/:id/rotate',
    {
      schema: {
        tags: ['management'],
        summary: 'Rotate an app key: issue a replacement and revoke the original',
        security: [{ apiKey: [] }],
      },
    },
    async (request, reply) => {
      const auth = await authenticate(deps.pool, extractAppKey(request));
      if (!auth) {
        return reply.code(401).send({ error: 'invalid or missing app key' });
      }
      const { id } = request.params as { id: string };

      const existing = await deps.pool.query<{ label: string | null }>(
        `SELECT label FROM app_keys WHERE id = $1 AND app_id = $2 AND revoked_at IS NULL`,
        [id, auth.appId],
      );
      if (existing.rowCount === 0) {
        return reply.code(404).send({ error: 'key not found or already revoked' });
      }

      const newKey = generateKey();
      const inserted = await deps.pool.query<{ id: string }>(
        `INSERT INTO app_keys (app_key, app_id, label) VALUES ($1, $2, $3) RETURNING id`,
        [newKey, auth.appId, existing.rows[0]!.label],
      );
      await deps.pool.query(`UPDATE app_keys SET revoked_at = now() WHERE id = $1`, [id]);

      return reply.code(201).send({ id: inserted.rows[0]!.id, app_key: newKey });
    },
  );
};
