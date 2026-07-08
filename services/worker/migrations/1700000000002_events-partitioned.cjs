exports.up = (pgm) => {
  pgm.sql(`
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

    CREATE INDEX IF NOT EXISTS idx_events_app_time ON events (app_id, "timestamp" DESC);
    CREATE INDEX IF NOT EXISTS idx_events_app_name_time ON events (app_id, event_name, "timestamp" DESC);
    CREATE INDEX IF NOT EXISTS idx_events_app_visitor ON events (app_id, visitor_id);
  `);
};

exports.down = (pgm) => {
  pgm.sql(`DROP TABLE IF EXISTS events;`);
};
