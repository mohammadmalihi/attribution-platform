import { randomUUID } from 'node:crypto';
import type { Pool } from 'pg';
import { ensurePartition } from './testSchema.js';

export interface EventFields {
  appId: string;
  eventName: string;
  visitorId: string;
  userId?: string;
  timestamp: Date;
  source?: string;
  medium?: string;
  campaign?: string;
  properties?: Record<string, unknown>;
}

export const insertEvent = async (pool: Pool, fields: EventFields): Promise<string> => {
  const eventId = randomUUID();
  await ensurePartition(pool, fields.timestamp);
  const marketing =
    fields.source || fields.medium || fields.campaign
      ? {
          utm_source: fields.source,
          utm_medium: fields.medium,
          utm_campaign: fields.campaign,
        }
      : null;
  await pool.query(
    `INSERT INTO events (event_id, app_id, event_name, visitor_id, user_id, session_id, "timestamp",
                          sdk_version, schema_version, marketing, properties, payload)
     VALUES ($1,$2,$3,$4,$5,$6,$7,'test-1.0.0',1,$8,$9,$10)
     ON CONFLICT (event_id, "timestamp") DO NOTHING`,
    [
      eventId,
      fields.appId,
      fields.eventName,
      fields.visitorId,
      fields.userId ?? null,
      `s_${fields.visitorId}`,
      fields.timestamp.toISOString(),
      marketing ? JSON.stringify(marketing) : null,
      JSON.stringify(fields.properties ?? {}),
      JSON.stringify({ event_id: eventId }),
    ],
  );
  return eventId;
};

export interface AttributionFields {
  appId: string;
  conversionEventId: string;
  conversionEventName: string;
  visitorId: string;
  source: string;
  medium: string;
  campaign: string;
  attributedAt: Date;
}

export const insertAttributionResult = async (
  pool: Pool,
  fields: AttributionFields,
): Promise<void> => {
  await pool.query(
    `INSERT INTO attribution_results
       (id, app_id, conversion_event_id, conversion_event_name, visitor_id, click_id,
        result, method, model, source, medium, campaign, attributed_at)
     VALUES ($1,$2,$3,$4,$5,NULL,'matched','deterministic','last_touch',$6,$7,$8,$9)
     ON CONFLICT (conversion_event_id) DO NOTHING`,
    [
      randomUUID(),
      fields.appId,
      fields.conversionEventId,
      fields.conversionEventName,
      fields.visitorId,
      fields.source,
      fields.medium,
      fields.campaign,
      fields.attributedAt.toISOString(),
    ],
  );
};

export const daysAgo = (n: number): Date => new Date(Date.now() - n * 24 * 3600 * 1000);
export const uniqueAppId = (): string => `test_${randomUUID().slice(0, 8)}`;
