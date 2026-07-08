import { CURRENT_SCHEMA_VERSION } from './constants.js';

export const newEventId = (): string => globalThis.crypto.randomUUID();

export const newVisitorId = (): string => globalThis.crypto.randomUUID();

export const newSessionId = (): string => globalThis.crypto.randomUUID();

export const nowTimestamp = (): string => new Date().toISOString();

export interface EventEnvelopeDefaults {
  schema_version: number;
  event_id: string;
  timestamp: string;
}

export const eventEnvelopeDefaults = (): EventEnvelopeDefaults => ({
  schema_version: CURRENT_SCHEMA_VERSION,
  event_id: newEventId(),
  timestamp: nowTimestamp(),
});
