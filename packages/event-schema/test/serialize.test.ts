import { describe, expect, it } from 'vitest';
import {
  EventDeserializationError,
  EventValidationError,
  deserializeEvent,
  serializeEvent,
} from '../src/index.js';
import { validPurchase, validSignup } from './fixtures.js';

describe('serialize / deserialize', () => {
  it('round-trips a valid event', () => {
    const raw = serializeEvent(validSignup());
    const back = deserializeEvent(raw);
    expect(back.event_name).toBe('signup');
    expect(back.event_id).toBe(validSignup().event_id);
  });

  it('preserves typed purchase properties through a round-trip', () => {
    const back = deserializeEvent(serializeEvent(validPurchase()));
    expect(back.event_name).toBe('purchase');
    if (back.event_name === 'purchase') {
      expect(back.properties.amount).toBe(49.9);
      expect(back.properties.currency).toBe('EUR');
    }
  });

  it('throws EventValidationError when serializing an invalid event', () => {
    expect(() => serializeEvent({ ...validSignup(), event_id: 'bad' })).toThrow(
      EventValidationError,
    );
  });

  it('throws EventDeserializationError on malformed JSON', () => {
    expect(() => deserializeEvent('{not json')).toThrow(EventDeserializationError);
  });

  it('throws EventValidationError on well-formed JSON that fails the contract', () => {
    expect(() => deserializeEvent('{"event_name":"page_view"}')).toThrow(EventValidationError);
  });
});

describe('idempotency key', () => {
  it('keeps a stable event_id so duplicates can be deduplicated downstream', () => {
    const a = deserializeEvent(serializeEvent(validSignup()));
    const b = deserializeEvent(serializeEvent(validSignup()));
    expect(a.event_id).toBe(b.event_id);
  });
});
