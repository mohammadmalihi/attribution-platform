import { z } from 'zod';
import { ATTRIBUTION_METHODS, ATTRIBUTION_MODELS, ATTRIBUTION_RESULTS } from './constants.js';
import { baseEventSchema, propertiesSizeMessage, withinPropertiesSizeLimit } from './common.js';

export const pageViewEventSchema = baseEventSchema
  .extend({ event_name: z.literal('page_view') })
  .passthrough();

export const sessionStartEventSchema = baseEventSchema
  .extend({ event_name: z.literal('session_start') })
  .passthrough();

export const signupEventSchema = baseEventSchema
  .extend({ event_name: z.literal('signup') })
  .passthrough();

const customPropertiesSchema = z
  .object({ name: z.string().min(1) })
  .passthrough()
  .refine(withinPropertiesSizeLimit, { message: propertiesSizeMessage });

export const customEventSchema = baseEventSchema
  .extend({
    event_name: z.literal('custom_event'),
    properties: customPropertiesSchema,
  })
  .passthrough();

const purchasePropertiesSchema = z
  .object({
    amount: z.number().nonnegative(),
    currency: z.string().length(3),
    transaction_id: z.string().min(1).optional(),
    quantity: z.number().int().positive().optional(),
  })
  .passthrough()
  .refine(withinPropertiesSizeLimit, { message: propertiesSizeMessage });

export const purchaseEventSchema = baseEventSchema
  .extend({
    event_name: z.literal('purchase'),
    properties: purchasePropertiesSchema,
  })
  .passthrough();

export const attributionInfoSchema = z
  .object({
    result: z.enum(ATTRIBUTION_RESULTS),
    method: z.enum(ATTRIBUTION_METHODS),
    model: z.enum(ATTRIBUTION_MODELS).default('last_touch'),
    click_id: z.string().min(1).optional(),
    source: z.string().optional(),
    medium: z.string().optional(),
    campaign: z.string().optional(),
    content: z.string().optional(),
    conversion_event_id: z.string().uuid(),
    conversion_event_name: z.string().min(1),
    attributed_at: z.string().datetime(),
  })
  .passthrough()
  .superRefine((value, ctx) => {
    if (value.result === 'matched') {
      if (!value.click_id) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'click_id is required when result is matched',
          path: ['click_id'],
        });
      }
      if (value.method === 'none') {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'method cannot be none when result is matched',
          path: ['method'],
        });
      }
    }
  });

export const attributionResultEventSchema = baseEventSchema
  .extend({
    event_name: z.literal('attribution_result'),
    attribution: attributionInfoSchema,
  })
  .passthrough();

export const attributionEventSchema = z.discriminatedUnion('event_name', [
  pageViewEventSchema,
  sessionStartEventSchema,
  signupEventSchema,
  customEventSchema,
  purchaseEventSchema,
  attributionResultEventSchema,
]);

export const eventSchemasByName = {
  page_view: pageViewEventSchema,
  session_start: sessionStartEventSchema,
  signup: signupEventSchema,
  custom_event: customEventSchema,
  purchase: purchaseEventSchema,
  attribution_result: attributionResultEventSchema,
} as const;

export type AttributionEvent = z.infer<typeof attributionEventSchema>;
export type PageViewEvent = z.infer<typeof pageViewEventSchema>;
export type SessionStartEvent = z.infer<typeof sessionStartEventSchema>;
export type SignupEvent = z.infer<typeof signupEventSchema>;
export type CustomEvent = z.infer<typeof customEventSchema>;
export type PurchaseEvent = z.infer<typeof purchaseEventSchema>;
export type AttributionResultEvent = z.infer<typeof attributionResultEventSchema>;
export type AttributionInfo = z.infer<typeof attributionInfoSchema>;
