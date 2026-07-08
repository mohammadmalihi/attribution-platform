import { attributionEventSchema, type AttributionEvent } from './events.js';
import { EventValidationError } from './errors.js';

export type SafeValidationResult =
  { success: true; event: AttributionEvent } | { success: false; error: EventValidationError };

export const validateEvent = (input: unknown): AttributionEvent => {
  const result = attributionEventSchema.safeParse(input);
  if (!result.success) {
    throw new EventValidationError(result.error);
  }
  return result.data;
};

export const safeValidateEvent = (input: unknown): SafeValidationResult => {
  const result = attributionEventSchema.safeParse(input);
  if (result.success) {
    return { success: true, event: result.data };
  }
  return { success: false, error: new EventValidationError(result.error) };
};

export const isValidEvent = (input: unknown): input is AttributionEvent =>
  attributionEventSchema.safeParse(input).success;
