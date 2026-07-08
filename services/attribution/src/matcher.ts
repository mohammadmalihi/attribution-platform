import type { ClickRecord, ClickStore, SortOrder } from './clickStore.js';
import { computeFingerprint } from './fingerprint.js';

export type AttributionModel = 'last_touch' | 'first_touch';

export interface ConversionLike {
  app_id: string;
  visitor_id?: string;
  marketing?: { click_id?: string };
  page?: { url?: string; referrer?: string };
}

export interface MatchContext {
  ip?: string;
  userAgent?: string;
  attributionWindowMs: number;
  fingerprintWindowMs: number;
  model: AttributionModel;
  now?: number;
}

export interface AttributionDecision {
  result: 'matched' | 'organic' | 'direct';
  method: 'deterministic' | 'probabilistic' | 'none';
  model: AttributionModel;
  click: ClickRecord | null;
}

export const classifyNoMatch = (event: ConversionLike): 'organic' | 'direct' => {
  const referrer = event.page?.referrer;
  if (referrer) {
    try {
      const referrerHost = new URL(referrer).host;
      const landingHost = event.page?.url ? new URL(event.page.url).host : undefined;
      if (referrerHost && referrerHost !== landingHost) {
        return 'organic';
      }
    } catch {
      return 'direct';
    }
  }
  return 'direct';
};

export const attributeConversion = async (
  store: ClickStore,
  event: ConversionLike,
  ctx: MatchContext,
): Promise<AttributionDecision> => {
  const now = ctx.now ?? Date.now();
  const detCutoff = new Date(now - ctx.attributionWindowMs).toISOString();
  const fpCutoff = new Date(now - ctx.fingerprintWindowMs).toISOString();
  const order: SortOrder = ctx.model === 'first_touch' ? 'ASC' : 'DESC';

  const clickId = event.marketing?.click_id;
  if (clickId) {
    const click = await store.findByClickId(event.app_id, clickId, detCutoff);
    if (click) {
      return { result: 'matched', method: 'deterministic', model: ctx.model, click };
    }
  }

  if (event.visitor_id) {
    const click = await store.findLatestByVisitor(event.app_id, event.visitor_id, detCutoff, order);
    if (click) {
      return { result: 'matched', method: 'deterministic', model: ctx.model, click };
    }
  }

  if (ctx.ip && ctx.userAgent) {
    const fingerprint = computeFingerprint(ctx.ip, ctx.userAgent);
    const click = await store.findLatestByFingerprint(event.app_id, fingerprint, fpCutoff, order);
    if (click) {
      return { result: 'matched', method: 'probabilistic', model: ctx.model, click };
    }
  }

  return { result: classifyNoMatch(event), method: 'none', model: ctx.model, click: null };
};
