import 'dotenv/config';
import { createPool } from '../src/db.js';

const main = async (): Promise<void> => {
  const pool = createPool();
  const appId = process.argv[2] ?? 'app_demo';
  const from = process.argv[3] ?? new Date(Date.now() - 7 * 24 * 3600 * 1000).toISOString();
  const to = process.argv[4] ?? new Date().toISOString();

  const byName = await pool.query(
    `SELECT event_name, count(*)::int AS count
     FROM events
     WHERE app_id = $1 AND "timestamp" >= $2 AND "timestamp" < $3
     GROUP BY event_name
     ORDER BY count DESC`,
    [appId, from, to],
  );
  const total = await pool.query(
    `SELECT count(*)::int AS total
     FROM events
     WHERE app_id = $1 AND "timestamp" >= $2 AND "timestamp" < $3`,
    [appId, from, to],
  );

  process.stdout.write(`events for ${appId} in [${from} .. ${to}]\n`);
  process.stdout.write(`total: ${total.rows[0].total}\n`);
  for (const row of byName.rows) {
    process.stdout.write(`  ${row.event_name}: ${row.count}\n`);
  }

  await pool.end();
};

void main();
