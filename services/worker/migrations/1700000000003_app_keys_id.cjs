exports.up = (pgm) => {
  pgm.sql(`
    ALTER TABLE app_keys ADD COLUMN IF NOT EXISTS id uuid NOT NULL DEFAULT gen_random_uuid();
    ALTER TABLE app_keys ADD CONSTRAINT app_keys_id_unique UNIQUE (id);
  `);
};

exports.down = (pgm) => {
  pgm.sql(`
    ALTER TABLE app_keys DROP CONSTRAINT IF EXISTS app_keys_id_unique;
    ALTER TABLE app_keys DROP COLUMN IF EXISTS id;
  `);
};
