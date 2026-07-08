import { randomBytes, randomUUID } from 'node:crypto';
import type { Pool } from 'pg';

export interface Webhook {
  id: string;
  appId: string;
  url: string;
  secret: string;
  eventTypes: string[];
  active: boolean;
  createdAt: string;
}

const mapRow = (row: {
  id: string;
  app_id: string;
  url: string;
  secret: string;
  event_types: string[];
  active: boolean;
  created_at: string;
}): Webhook => ({
  id: row.id,
  appId: row.app_id,
  url: row.url,
  secret: row.secret,
  eventTypes: row.event_types,
  active: row.active,
  createdAt: row.created_at,
});

export const createWebhook = async (
  pool: Pool,
  appId: string,
  url: string,
  eventTypes: string[] = ['attribution_result'],
): Promise<Webhook> => {
  const id = randomUUID();
  const secret = randomBytes(24).toString('hex');
  const result = await pool.query(
    `INSERT INTO webhooks (id, app_id, url, secret, event_types)
     VALUES ($1,$2,$3,$4,$5)
     RETURNING id, app_id, url, secret, event_types, active, created_at`,
    [id, appId, url, secret, eventTypes],
  );
  return mapRow(result.rows[0]);
};

export const listWebhooks = async (pool: Pool, appId: string): Promise<Webhook[]> => {
  const result = await pool.query(
    `SELECT id, app_id, url, secret, event_types, active, created_at
     FROM webhooks WHERE app_id = $1 ORDER BY created_at DESC`,
    [appId],
  );
  return result.rows.map(mapRow);
};

export const deleteWebhook = async (pool: Pool, appId: string, id: string): Promise<boolean> => {
  const result = await pool.query(`DELETE FROM webhooks WHERE app_id = $1 AND id = $2`, [
    appId,
    id,
  ]);
  return (result.rowCount ?? 0) > 0;
};

export const findActiveWebhooksForEvent = async (
  pool: Pool,
  appId: string,
  eventType: string,
): Promise<Webhook[]> => {
  const result = await pool.query(
    `SELECT id, app_id, url, secret, event_types, active, created_at
     FROM webhooks WHERE app_id = $1 AND active = true AND $2 = ANY(event_types)`,
    [appId, eventType],
  );
  return result.rows.map(mapRow);
};
