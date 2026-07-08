import { randomUUID } from 'node:crypto';
import { createReadStream, createWriteStream } from 'node:fs';
import { mkdir, rm, stat } from 'node:fs/promises';
import path from 'node:path';
import { pipeline } from 'node:stream/promises';
import type { FastifyInstance } from 'fastify';
import { authenticate, extractAppKey } from '../auth.js';
import { config } from '../config.js';
import type { AppDeps } from '../app.js';

const uploadDirAbsolute = path.resolve(config.uploadDir);

const ensureUploadDir = async (): Promise<void> => {
  await mkdir(uploadDirAbsolute, { recursive: true });
};

export const registerBuildsRoute = (app: FastifyInstance, deps: AppDeps): void => {
  app.post(
    '/v1/apps/:appId/build',
    {
      schema: {
        tags: ['builds'],
        summary: 'Upload the installable app file for this app (owner only)',
        security: [{ apiKey: [] }],
      },
    },
    async (request, reply) => {
      const auth = await authenticate(deps.pool, extractAppKey(request));
      if (!auth) {
        return reply.code(401).send({ error: 'invalid or missing app key' });
      }
      const { appId } = request.params as { appId: string };
      if (auth.appId !== appId) {
        return reply.code(403).send({ error: 'app key does not match app_id' });
      }

      const file = await request.file({ limits: { fileSize: config.maxUploadBytes } });
      if (!file) {
        return reply.code(400).send({ error: 'no file uploaded' });
      }

      await ensureUploadDir();
      const storedFilename = `${appId}_${randomUUID()}${path.extname(file.filename)}`;
      const destination = path.join(uploadDirAbsolute, storedFilename);

      await pipeline(file.file, createWriteStream(destination));

      if (file.file.truncated) {
        await rm(destination, { force: true });
        return reply.code(413).send({ error: 'file exceeds maximum upload size' });
      }

      const stats = await stat(destination);

      const existing = await deps.pool.query<{ stored_filename: string }>(
        `SELECT stored_filename FROM app_builds WHERE app_id = $1`,
        [appId],
      );

      await deps.pool.query(
        `INSERT INTO app_builds (app_id, original_filename, stored_filename, content_type, size_bytes)
         VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT (app_id) DO UPDATE SET
           original_filename = EXCLUDED.original_filename,
           stored_filename = EXCLUDED.stored_filename,
           content_type = EXCLUDED.content_type,
           size_bytes = EXCLUDED.size_bytes,
           uploaded_at = now()`,
        [appId, file.filename, storedFilename, file.mimetype, stats.size],
      );

      if (existing.rows[0] && existing.rows[0].stored_filename !== storedFilename) {
        await rm(path.join(uploadDirAbsolute, existing.rows[0].stored_filename), { force: true });
      }

      return reply.code(201).send({
        app_id: appId,
        original_filename: file.filename,
        content_type: file.mimetype,
        size_bytes: stats.size,
      });
    },
  );

  app.get(
    '/v1/apps/:appId/build/info',
    {
      schema: {
        tags: ['builds'],
        summary: 'Metadata about the currently uploaded app build (public)',
      },
    },
    async (request, reply) => {
      const { appId } = request.params as { appId: string };
      const result = await deps.pool.query<{
        original_filename: string;
        content_type: string;
        size_bytes: string;
        uploaded_at: string;
      }>(
        `SELECT original_filename, content_type, size_bytes, uploaded_at
         FROM app_builds WHERE app_id = $1`,
        [appId],
      );

      if (result.rows.length === 0) {
        return reply.send({ available: false });
      }

      const row = result.rows[0]!;
      return reply.send({
        available: true,
        original_filename: row.original_filename,
        content_type: row.content_type,
        size_bytes: Number(row.size_bytes),
        uploaded_at: row.uploaded_at,
      });
    },
  );

  app.get(
    '/v1/apps/:appId/build',
    {
      schema: {
        tags: ['builds'],
        summary: 'Download the currently uploaded app build (public)',
      },
    },
    async (request, reply) => {
      const { appId } = request.params as { appId: string };
      const result = await deps.pool.query<{
        original_filename: string;
        stored_filename: string;
        content_type: string;
      }>(
        `SELECT original_filename, stored_filename, content_type
         FROM app_builds WHERE app_id = $1`,
        [appId],
      );

      if (result.rows.length === 0) {
        return reply.code(404).send({ error: 'no build uploaded for this app' });
      }

      const row = result.rows[0]!;
      const filePath = path.join(uploadDirAbsolute, row.stored_filename);

      reply.header('content-type', row.content_type);
      reply.header(
        'content-disposition',
        `attachment; filename="${row.original_filename.replace(/"/g, '')}"`,
      );
      return reply.send(createReadStream(filePath));
    },
  );
};
