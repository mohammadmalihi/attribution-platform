import type { Pool } from 'pg';

export const ensureUpstreamSchema = async (pool: Pool): Promise<void> => {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS events (
      event_id uuid NOT NULL,
      app_id text NOT NULL,
      event_name text NOT NULL,
      visitor_id text,
      user_id text,
      session_id text,
      "timestamp" timestamptz NOT NULL,
      received_at timestamptz,
      sdk_version text,
      schema_version integer,
      page jsonb,
      client jsonb,
      marketing jsonb,
      enrichment jsonb,
      properties jsonb,
      payload jsonb NOT NULL,
      inserted_at timestamptz NOT NULL DEFAULT now(),
      PRIMARY KEY (event_id, "timestamp")
    ) PARTITION BY RANGE ("timestamp");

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

    CREATE TABLE IF NOT EXISTS clicks (
      click_id uuid PRIMARY KEY,
      app_id text NOT NULL,
      link_id uuid,
      source text,
      medium text,
      campaign text,
      content text,
      landing_url text,
      referrer text,
      ip text,
      user_agent text,
      device text,
      browser text,
      os text,
      fingerprint text,
      visitor_id text,
      created_at timestamptz NOT NULL DEFAULT now()
    );

    CREATE TABLE IF NOT EXISTS attribution_results (
      id uuid PRIMARY KEY,
      app_id text NOT NULL,
      conversion_event_id uuid NOT NULL UNIQUE,
      conversion_event_name text NOT NULL,
      visitor_id text,
      user_id text,
      click_id uuid,
      result text NOT NULL,
      method text NOT NULL,
      model text NOT NULL,
      source text,
      medium text,
      campaign text,
      content text,
      attributed_at timestamptz NOT NULL,
      created_at timestamptz NOT NULL DEFAULT now()
    );
  `);
};

export const ensurePartition = async (pool: Pool, date: Date): Promise<void> => {
  const suffix = `${date.getUTCFullYear()}${String(date.getUTCMonth() + 1).padStart(2, '0')}`;
  const name = `events_${suffix}`;
  const start = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1));
  const end = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 1));
  await pool.query(
    `CREATE TABLE IF NOT EXISTS ${name} PARTITION OF events
     FOR VALUES FROM ('${start.toISOString()}') TO ('${end.toISOString()}')`,
  );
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
