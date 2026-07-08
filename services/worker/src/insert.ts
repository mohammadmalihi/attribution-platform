import type { Pool } from 'pg';
import { ensurePartition } from './partition.js';

export interface StoredEvent {
  event_id: string;
  app_id: string;
  event_name: string;
  visitor_id?: string | null;
  user_id?: string | null;
  session_id?: string | null;
  timestamp: string;
  received_at?: string | null;
  sdk_version?: string | null;
  schema_version?: number | null;
  page?: unknown;
  client?: unknown;
  marketing?: unknown;
  enrichment?: unknown;
  properties?: unknown;
  [key: string]: unknown;
}

const COLUMNS = [
  'event_id',
  'app_id',
  'event_name',
  'visitor_id',
  'user_id',
  'session_id',
  '"timestamp"',
  'received_at',
  'sdk_version',
  'schema_version',
  'page',
  'client',
  'marketing',
  'enrichment',
  'properties',
  'payload',
];

const jsonOrNull = (value: unknown): string | null =>
  value === undefined || value === null ? null : JSON.stringify(value);

export const insertEventsBatch = async (pool: Pool, events: StoredEvent[]): Promise<number> => {
  if (events.length === 0) {
    return 0;
  }

  const months = new Map<string, Date>();
  for (const event of events) {
    const date = new Date(event.timestamp);
    months.set(date.toISOString().slice(0, 7), date);
  }
  for (const date of months.values()) {
    await ensurePartition(pool, date);
  }

  const values: unknown[] = [];
  const rows: string[] = [];
  let index = 1;
  for (const event of events) {
    const placeholders = COLUMNS.map(() => `$${index++}`);
    rows.push(`(${placeholders.join(',')})`);
    values.push(
      event.event_id,
      event.app_id,
      event.event_name,
      event.visitor_id ?? null,
      event.user_id ?? null,
      event.session_id ?? null,
      event.timestamp,
      event.received_at ?? null,
      event.sdk_version ?? null,
      event.schema_version ?? null,
      jsonOrNull(event.page),
      jsonOrNull(event.client),
      jsonOrNull(event.marketing),
      jsonOrNull(event.enrichment),
      jsonOrNull(event.properties),
      JSON.stringify(event),
    );
  }

  const result = await pool.query(
    `INSERT INTO events (${COLUMNS.join(',')})
     VALUES ${rows.join(',')}
     ON CONFLICT (event_id, "timestamp") DO NOTHING`,
    values,
  );
  return result.rowCount ?? 0;
};
