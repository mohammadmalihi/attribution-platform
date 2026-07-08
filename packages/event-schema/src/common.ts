import { z } from 'zod';
import { MAX_PROPERTIES_BYTES, SDK_VERSION_PATTERN } from './constants.js';

export const byteLength = (value: string): number => new TextEncoder().encode(value).length;

export const withinPropertiesSizeLimit = (value: unknown): boolean =>
  byteLength(JSON.stringify(value ?? {})) <= MAX_PROPERTIES_BYTES;

export const propertiesSizeMessage = `properties exceed maximum size of ${MAX_PROPERTIES_BYTES} bytes`;

export const screenSchema = z
  .object({
    width: z.number().int().nonnegative(),
    height: z.number().int().nonnegative(),
    pixel_ratio: z.number().positive().optional(),
  })
  .passthrough();

export const geoSchema = z
  .object({
    country: z.string().length(2).optional(),
    region: z.string().optional(),
    city: z.string().optional(),
  })
  .passthrough();

export const pageSchema = z
  .object({
    url: z.string().url(),
    path: z.string(),
    referrer: z.string().optional(),
    title: z.string().optional(),
  })
  .passthrough();

export const clientSchema = z
  .object({
    user_agent: z.string().optional(),
    language: z.string().optional(),
    screen: screenSchema.optional(),
    timezone: z.string().optional(),
    geo: geoSchema.optional(),
  })
  .passthrough();

export const marketingSchema = z
  .object({
    utm_source: z.string().optional(),
    utm_medium: z.string().optional(),
    utm_campaign: z.string().optional(),
    utm_term: z.string().optional(),
    utm_content: z.string().optional(),
    click_id: z.string().optional(),
  })
  .passthrough();

export const freePropertiesSchema = z
  .record(z.unknown())
  .refine(withinPropertiesSizeLimit, { message: propertiesSizeMessage });

export const baseEventShape = {
  schema_version: z.number().int().positive(),
  event_id: z.string().uuid(),
  app_id: z.string().min(1),
  visitor_id: z.string().min(1),
  user_id: z.string().min(1).optional(),
  session_id: z.string().min(1),
  timestamp: z.string().datetime(),
  sdk_version: z.string().regex(SDK_VERSION_PATTERN),
  page: pageSchema.optional(),
  client: clientSchema.optional(),
  marketing: marketingSchema.optional(),
  properties: freePropertiesSchema.optional().default({}),
};

export const baseEventSchema = z.object(baseEventShape);
