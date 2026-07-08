import 'dotenv/config';
import { createPool } from '../src/db.js';
import { ensureSchema } from '../src/ensureSchema.js';

const main = async (): Promise<void> => {
  const pool = createPool();
  await ensureSchema(pool);

  const from = process.argv[2] ?? '1970-01-01T00:00:00.000Z';
  const to = process.argv[3] ?? new Date().toISOString().slice(0, 10);

  const result = await pool.query(
    `INSERT INTO event_daily_rollup (app_id, day, event_name, source, medium, campaign, event_count, revenue_sum)
     SELECT e.app_id,
            e.timestamp::date AS day,
            e.event_name,
            COALESCE(e.marketing->>'utm_source', ar.source, 'organic') AS source,
            COALESCE(e.marketing->>'utm_medium', ar.medium, '') AS medium,
            COALESCE(e.marketing->>'utm_campaign', ar.campaign, '') AS campaign,
            count(*)::int AS event_count,
            COALESCE(
              sum(CASE WHEN e.event_name = 'purchase' THEN (e.properties->>'amount')::numeric ELSE 0 END),
              0
            ) AS revenue_sum
     FROM events e
     LEFT JOIN attribution_results ar ON ar.app_id = e.app_id AND ar.conversion_event_id = e.event_id
     WHERE e.timestamp >= $1 AND e.timestamp < $2
     GROUP BY 1, 2, 3, 4, 5, 6
     ON CONFLICT (app_id, day, event_name, source, medium, campaign)
     DO UPDATE SET event_count = EXCLUDED.event_count, revenue_sum = EXCLUDED.revenue_sum`,
    [from, to],
  );

  process.stdout.write(`rollup upserted ${result.rowCount ?? 0} rows for [${from} .. ${to})\n`);
  await pool.end();
};

void main();
