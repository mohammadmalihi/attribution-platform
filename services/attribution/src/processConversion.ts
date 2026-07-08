import type { Pool } from 'pg';
import type { Queue } from 'bullmq';
import { config } from './config.js';
import type { ClickStore } from './clickStore.js';
import { attributeConversion, type AttributionDecision, type MatchContext } from './matcher.js';
import { buildAttributionResultEvent, persistResult, type ConversionEvent } from './result.js';
import { resultsTotal } from './metrics.js';
import { enqueueWebhookDeliveries } from './webhookDelivery.js';
import type { AttributionResultEvent } from '@attribution/event-schema';

export interface ProcessDeps {
  store: ClickStore;
  pool: Pool;
  webhookQueue?: Queue;
}

export interface ConversionInput extends ConversionEvent {
  marketing?: { click_id?: string };
  page?: { url?: string; referrer?: string };
  client?: { user_agent?: string };
  enrichment?: { ip?: string };
}

export interface ProcessOutcome {
  decision: AttributionDecision;
  resultEvent: AttributionResultEvent;
  inserted: boolean;
}

export const processConversion = async (
  deps: ProcessDeps,
  event: ConversionInput,
  override?: { ip?: string; userAgent?: string },
): Promise<ProcessOutcome> => {
  const ctx: MatchContext = {
    ip: override?.ip ?? event.enrichment?.ip,
    userAgent: override?.userAgent ?? event.client?.user_agent,
    attributionWindowMs: config.attributionWindowMs,
    fingerprintWindowMs: config.fingerprintWindowMs,
    model: config.defaultModel,
  };

  const decision = await attributeConversion(deps.store, event, ctx);
  const resultEvent = buildAttributionResultEvent(event, decision);
  const inserted = await persistResult(deps.pool, resultEvent);
  resultsTotal.inc({ result: decision.result, method: decision.method });

  if (inserted && deps.webhookQueue) {
    await enqueueWebhookDeliveries(
      deps.pool,
      deps.webhookQueue,
      resultEvent.app_id,
      'attribution_result',
      resultEvent as unknown as Record<string, unknown>,
    );
  }

  return { decision, resultEvent, inserted };
};
