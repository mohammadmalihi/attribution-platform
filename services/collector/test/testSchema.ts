import type { Pool } from 'pg';

export const ensureUpstreamSchema = async (pool: Pool): Promise<void> => {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS apps (
      app_id text PRIMARY KEY,
      name text NOT NULL,
      created_at timestamptz NOT NULL DEFAULT now()
    );

    CREATE TABLE IF NOT EXISTS app_keys (
      app_key text PRIMARY KEY,
      app_id text NOT NULL REFERENCES apps (app_id) ON DELETE CASCADE,
      label text,
      created_at timestamptz NOT NULL DEFAULT now(),
      revoked_at timestamptz,
      id uuid NOT NULL DEFAULT gen_random_uuid() UNIQUE
    );
  `);
};

export const seedApp = async (pool: Pool, appId: string, appKey: string): Promise<void> => {
  await pool.query(`INSERT INTO apps (app_id, name) VALUES ($1, $1) ON CONFLICT DO NOTHING`, [
    appId,
  ]);
  await pool.query(
    `INSERT INTO app_keys (app_key, app_id, label) VALUES ($1, $2, 'test')
     ON CONFLICT (app_key) DO NOTHING`,
    [appKey, appId],
  );
};
