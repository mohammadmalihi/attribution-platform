import type { Pool } from 'pg';
import {
  eventEnvelopeDefaults,
  validateEvent,
  type AttributionResultEvent,
} from '@attribution/event-schema';
import { config } from './config.js';
import type { AttributionDecision } from './matcher.js';

export interface ConversionEvent {
  event_id: string;
  event_name: string;
  app_id: string;
  visitor_id: string;
  user_id?: string;
  session_id: string;
}

export const buildAttributionResultEvent = (
  event: ConversionEvent,
  decision: AttributionDecision,
): AttributionResultEvent => {
  const envelope = eventEnvelopeDefaults();
  const candidate = {
    ...envelope,
    event_name: 'attribution_result',
    app_id: event.app_id,
    visitor_id: event.visitor_id,
    user_id: event.user_id,
    session_id: event.session_id,
    sdk_version: config.attributionVersion,
    attribution: {
      result: decision.result,
      method: decision.method,
      model: decision.model,
      click_id: decision.click?.click_id,
      source: decision.click?.source ?? undefined,
      medium: decision.click?.medium ?? undefined,
      campaign: decision.click?.campaign ?? undefined,
      content: decision.click?.content ?? undefined,
      conversion_event_id: event.event_id,
      conversion_event_name: event.event_name,
      attributed_at: envelope.timestamp,
    },
    properties: {},
  };
  return validateEvent(candidate) as AttributionResultEvent;
};

export const persistResult = async (
  pool: Pool,
  resultEvent: AttributionResultEvent,
): Promise<boolean> => {
  const a = resultEvent.attribution;
  const result = await pool.query(
    `INSERT INTO attribution_results
       (id, app_id, conversion_event_id, conversion_event_name, visitor_id, user_id, click_id,
        result, method, model, source, medium, campaign, content, attributed_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)
     ON CONFLICT (conversion_event_id) DO NOTHING`,
    [
      resultEvent.event_id,
      resultEvent.app_id,
      a.conversion_event_id,
      a.conversion_event_name,
      resultEvent.visitor_id,
      resultEvent.user_id ?? null,
      a.click_id ?? null,
      a.result,
      a.method,
      a.model,
      a.source ?? null,
      a.medium ?? null,
      a.campaign ?? null,
      a.content ?? null,
      a.attributed_at,
    ],
  );
  return (result.rowCount ?? 0) > 0;
};
