export const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS event_daily_rollup (
  app_id text NOT NULL,
  day date NOT NULL,
  event_name text NOT NULL,
  source text NOT NULL DEFAULT '',
  medium text NOT NULL DEFAULT '',
  campaign text NOT NULL DEFAULT '',
  event_count integer NOT NULL DEFAULT 0,
  revenue_sum numeric NOT NULL DEFAULT 0,
  PRIMARY KEY (app_id, day, event_name, source, medium, campaign)
);

CREATE INDEX IF NOT EXISTS idx_rollup_app_day ON event_daily_rollup (app_id, day);

CREATE TABLE IF NOT EXISTS campaign_spend (
  app_id text NOT NULL,
  campaign text NOT NULL,
  day date NOT NULL,
  spend numeric NOT NULL DEFAULT 0,
  PRIMARY KEY (app_id, campaign, day)
);

CREATE TABLE IF NOT EXISTS consents (
  app_id text NOT NULL,
  visitor_id text NOT NULL,
  granted boolean NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (app_id, visitor_id)
);

CREATE TABLE IF NOT EXISTS deletion_requests (
  id uuid PRIMARY KEY,
  app_id text NOT NULL,
  visitor_id text,
  user_id text,
  events_deleted integer NOT NULL DEFAULT 0,
  clicks_deleted integer NOT NULL DEFAULT 0,
  attribution_results_deleted integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
`;
