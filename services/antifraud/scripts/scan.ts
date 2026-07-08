import 'dotenv/config';
import { createPool } from '../src/db.js';
import { ensureSchema } from '../src/ensureSchema.js';
import { scoreClick, scoreConversion } from '../src/scoring.js';

const main = async (): Promise<void> => {
  const pool = createPool();
  await ensureSchema(pool);

  const sinceHours = Number(process.argv[2] ?? 24);
  const since = new Date(Date.now() - sinceHours * 3600 * 1000).toISOString();

  const clicks = await pool.query<{ app_id: string; click_id: string }>(
    `SELECT app_id, click_id FROM clicks WHERE created_at >= $1`,
    [since],
  );

  let flaggedClicks = 0;
  for (const row of clicks.rows) {
    const flag = await scoreClick(pool, row.app_id, row.click_id);
    if (flag?.isFraud) {
      flaggedClicks += 1;
    }
  }

  const conversions = await pool.query<{ app_id: string; event_id: string }>(
    `SELECT app_id, event_id FROM events WHERE event_name IN ('signup','purchase') AND "timestamp" >= $1`,
    [since],
  );

  let flaggedConversions = 0;
  for (const row of conversions.rows) {
    const flag = await scoreConversion(pool, row.app_id, row.event_id);
    if (flag?.isFraud) {
      flaggedConversions += 1;
    }
  }

  process.stdout.write(
    `scanned ${clicks.rows.length} clicks (${flaggedClicks} flagged), ${conversions.rows.length} conversions (${flaggedConversions} flagged) since ${since}\n`,
  );

  await pool.end();
};

void main();
