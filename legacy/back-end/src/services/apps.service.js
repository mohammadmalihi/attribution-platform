import { query } from "../db/pool.js";

export async function listApps() {
  const result = await query(
    `SELECT
       a.id,
       a.name,
       a.platform,
       a.status,
       to_char(a.created_at, 'YYYY-MM-DD') AS "createdAt",
       (
         SELECT count(*)
         FROM events e
         WHERE e.app_id = a.id
           AND e.occurred_at >= now() - interval '30 days'
       ) AS events30d
     FROM apps a
     ORDER BY a.created_at`,
  );

  return result.rows.map((row) => ({
    id: row.id,
    name: row.name,
    platform: row.platform,
    status: row.status,
    events30d: Number(row.events30d),
    createdAt: row.createdAt,
  }));
}

export async function createApp({ name, platform = "Web" }) {
  const result = await query(
    "INSERT INTO apps (name, platform) VALUES ($1, $2) RETURNING id, name, platform, status, to_char(created_at, 'YYYY-MM-DD') AS \"createdAt\"",
    [name, platform],
  );
  const row = result.rows[0];
  return { ...row, events30d: 0 };
}
