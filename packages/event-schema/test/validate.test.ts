import { describe, expect, it } from 'vitest';
import { MAX_PROPERTIES_BYTES, safeValidateEvent, validateEvent } from '../src/index.js';
import {
  validAttributionResult,
  validCustom,
  validPageView,
  validPurchase,
  validSessionStart,
  validSignup,
} from './fixtures.js';

describe('valid events', () => {
  it('accepts every minimum event type', () => {
    for (const build of [
      validPageView,
      validSessionStart,
      validSignup,
      validCustom,
      validPurchase,
      validAttributionResult,
    ]) {
      const result = safeValidateEvent(build());
      expect(result.success, JSON.stringify(build())).toBe(true);
    }
  });

  it('applies the default empty properties object', () => {
    const event = validateEvent(validSessionStart());
    expect(event.properties).toEqual({});
  });
});

describe('standard field validation', () => {
  it('rejects a missing required field', () => {
    const { event_id, ...rest } = validPageView();
    void event_id;
    const result = safeValidateEvent(rest);
    expect(result.success).toBe(false);
  });

  it('rejects a non-uuid event_id', () => {
    const result = safeValidateEvent({ ...validPageView(), event_id: 'not-a-uuid' });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues.some((issue) => issue.path === 'event_id')).toBe(true);
    }
  });

  it('rejects a non-UTC timestamp', () => {
    const result = safeValidateEvent({
      ...validPageView(),
      timestamp: '2026-06-30T12:00:00+02:00',
    });
    expect(result.success).toBe(false);
  });

  it('rejects an unknown event_name', () => {
    const result = safeValidateEvent({ ...validPageView(), event_name: 'unknown_event' });
    expect(result.success).toBe(false);
  });

  it('rejects a bad sdk_version', () => {
    const result = safeValidateEvent({ ...validPageView(), sdk_version: 'has spaces!' });
    expect(result.success).toBe(false);
  });
});

describe('properties size limit', () => {
  it('rejects properties larger than the limit', () => {
    const big = 'x'.repeat(MAX_PROPERTIES_BYTES + 1);
    const result = safeValidateEvent({ ...validPageView(), properties: { blob: big } });
    expect(result.success).toBe(false);
  });

  it('accepts properties at the limit boundary', () => {
    const fill = 'x'.repeat(MAX_PROPERTIES_BYTES - 20);
    const result = safeValidateEvent({ ...validPageView(), properties: { blob: fill } });
    expect(result.success).toBe(true);
  });
});

describe('per-event rules', () => {
  it('requires a name for custom_event', () => {
    const result = safeValidateEvent({ ...validCustom(), properties: { sku: 'no-name' } });
    expect(result.success).toBe(false);
  });

  it('requires amount and currency for purchase', () => {
    const result = safeValidateEvent({ ...validPurchase(), properties: { amount: 10 } });
    expect(result.success).toBe(false);
  });

  it('rejects a currency that is not 3 chars', () => {
    const result = safeValidateEvent({
      ...validPurchase(),
      properties: { amount: 10, currency: 'EURO' },
    });
    expect(result.success).toBe(false);
  });

  it('rejects a negative purchase amount', () => {
    const result = safeValidateEvent({
      ...validPurchase(),
      properties: { amount: -1, currency: 'EUR' },
    });
    expect(result.success).toBe(false);
  });

  it('requires click_id when an attribution result is matched', () => {
    const event = validAttributionResult();
    const broken = {
      ...event,
      attribution: { ...event.attribution, click_id: undefined },
    };
    const result = safeValidateEvent(broken);
    expect(result.success).toBe(false);
  });

  it('accepts organic attribution without a click_id', () => {
    const event = validAttributionResult();
    const organic = {
      ...event,
      attribution: {
        result: 'organic',
        method: 'none',
        model: 'last_touch',
        conversion_event_id: event.attribution.conversion_event_id,
        conversion_event_name: 'signup',
        attributed_at: event.attribution.attributed_at,
      },
    };
    const result = safeValidateEvent(organic);
    expect(result.success).toBe(true);
  });
});
