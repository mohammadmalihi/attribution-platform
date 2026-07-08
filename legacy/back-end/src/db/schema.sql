CREATE EXTENSION IF NOT EXISTS pgcrypto;

DROP TABLE IF EXISTS clicks CASCADE;
DROP TABLE IF EXISTS events CASCADE;
DROP TABLE IF EXISTS tracking_links CASCADE;
DROP TABLE IF EXISTS app_keys CASCADE;
DROP TABLE IF EXISTS ad_spend CASCADE;
DROP TABLE IF EXISTS retention_rollup CASCADE;
DROP TABLE IF EXISTS apps CASCADE;
DROP TABLE IF EXISTS users CASCADE;

CREATE TABLE users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  email text UNIQUE NOT NULL,
  password_hash text NOT NULL,
  role text NOT NULL DEFAULT 'Member',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE apps (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  platform text NOT NULL DEFAULT 'Web',
  status text NOT NULL DEFAULT 'active',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE app_keys (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  app_id uuid NOT NULL REFERENCES apps(id) ON DELETE CASCADE,
  label text NOT NULL,
  key_hash text NOT NULL,
  key_preview text NOT NULL,
  scope text NOT NULL DEFAULT 'read',
  created_at timestamptz NOT NULL DEFAULT now(),
  last_used timestamptz
);

CREATE TABLE tracking_links (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  app_id uuid NOT NULL REFERENCES apps(id) ON DELETE CASCADE,
  campaign text NOT NULL,
  source text NOT NULL,
  medium text NOT NULL,
  content text,
  url text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE clicks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  link_id uuid NOT NULL REFERENCES tracking_links(id) ON DELETE CASCADE,
  occurred_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  app_id uuid NOT NULL REFERENCES apps(id) ON DELETE CASCADE,
  event_name text NOT NULL,
  source text NOT NULL,
  visitor_id text NOT NULL,
  revenue numeric(12, 2) NOT NULL DEFAULT 0,
  occurred_at timestamptz NOT NULL
);

CREATE INDEX idx_events_occurred_at ON events (occurred_at);
CREATE INDEX idx_events_event_name ON events (event_name);
CREATE INDEX idx_events_source ON events (source);
CREATE INDEX idx_events_app_id ON events (app_id);
CREATE INDEX idx_clicks_link_id ON clicks (link_id);

CREATE TABLE ad_spend (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  source text NOT NULL,
  spend numeric(12, 2) NOT NULL
);

CREATE TABLE retention_rollup (
  source text PRIMARY KEY,
  day1 integer NOT NULL,
  day7 integer NOT NULL,
  day30 integer NOT NULL
);
