export const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS tracking_links (
  link_id uuid PRIMARY KEY,
  app_id text NOT NULL,
  name text,
  destination_url text NOT NULL,
  source text,
  medium text,
  campaign text,
  content text,
  created_at timestamptz NOT NULL DEFAULT now()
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

CREATE INDEX IF NOT EXISTS idx_clicks_app_visitor ON clicks (app_id, visitor_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_clicks_app_fingerprint ON clicks (app_id, fingerprint, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_clicks_app_created ON clicks (app_id, created_at DESC);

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

CREATE INDEX IF NOT EXISTS idx_results_app_created ON attribution_results (app_id, created_at DESC);

CREATE TABLE IF NOT EXISTS webhooks (
  id uuid PRIMARY KEY,
  app_id text NOT NULL,
  url text NOT NULL,
  secret text NOT NULL,
  event_types text[] NOT NULL DEFAULT ARRAY['attribution_result'],
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_webhooks_app ON webhooks (app_id);

CREATE TABLE IF NOT EXISTS app_builds (
  app_id text PRIMARY KEY,
  original_filename text NOT NULL,
  stored_filename text NOT NULL,
  content_type text NOT NULL,
  size_bytes bigint NOT NULL,
  uploaded_at timestamptz NOT NULL DEFAULT now()
);
`;
