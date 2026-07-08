import { type AttributionEvent } from './events.js';
import { EventDeserializationError } from './errors.js';
import { validateEvent } from './validate.js';

export const serializeEvent = (input: unknown): string => JSON.stringify(validateEvent(input));

export const deserializeEvent = (raw: string): AttributionEvent => {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch (error) {
    throw new EventDeserializationError((error as Error).message);
  }
  return validateEvent(parsed);
};
