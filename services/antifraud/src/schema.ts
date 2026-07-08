export const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS fraud_flags (
  id uuid PRIMARY KEY,
  app_id text NOT NULL,
  entity_type text NOT NULL,
  entity_id text NOT NULL,
  score integer NOT NULL,
  reasons text[] NOT NULL,
  is_fraud boolean NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (app_id, entity_type, entity_id)
);

CREATE INDEX IF NOT EXISTS idx_fraud_flags_app ON fraud_flags (app_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_fraud_flags_entity ON fraud_flags (entity_type, entity_id);
`;
