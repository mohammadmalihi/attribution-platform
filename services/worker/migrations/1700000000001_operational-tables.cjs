exports.up = (pgm) => {
  pgm.sql(`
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
      revoked_at timestamptz
    );

    CREATE INDEX IF NOT EXISTS idx_app_keys_app ON app_keys (app_id);

    CREATE TABLE IF NOT EXISTS settings (
      app_id text NOT NULL REFERENCES apps (app_id) ON DELETE CASCADE,
      key text NOT NULL,
      value jsonb NOT NULL,
      updated_at timestamptz NOT NULL DEFAULT now(),
      PRIMARY KEY (app_id, key)
    );

    INSERT INTO apps (app_id, name) VALUES ('app_demo', 'Demo App')
      ON CONFLICT (app_id) DO NOTHING;

    INSERT INTO app_keys (app_key, app_id, label) VALUES ('dev-key-123', 'app_demo', 'dev')
      ON CONFLICT (app_key) DO NOTHING;
  `);
};

exports.down = (pgm) => {
  pgm.sql(`
    DROP TABLE IF EXISTS settings;
    DROP TABLE IF EXISTS app_keys;
    DROP TABLE IF EXISTS apps;
  `);
};
