export const CURRENT_SCHEMA_VERSION = 1;

export const MAX_PROPERTIES_BYTES = 32 * 1024;

export const EVENT_NAMES = [
  'page_view',
  'session_start',
  'signup',
  'custom_event',
  'purchase',
  'attribution_result',
] as const;

export type EventName = (typeof EVENT_NAMES)[number];

export const ATTRIBUTION_RESULTS = ['matched', 'organic', 'direct'] as const;

export const ATTRIBUTION_METHODS = ['deterministic', 'probabilistic', 'none'] as const;

export const ATTRIBUTION_MODELS = [
  'last_touch',
  'first_touch',
  'linear',
  'position_based',
] as const;

export const SDK_VERSION_PATTERN = /^[a-z0-9.\-+_]{1,32}$/i;
