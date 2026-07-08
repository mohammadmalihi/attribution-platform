import { eventEnvelopeDefaults } from '@attribution/event-schema';

export const TRANSPARENT_GIF = Buffer.from(
  'R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7',
  'base64',
);

export interface PixelQuery {
  e?: string;
  vid?: string;
  sid?: string;
  eid?: string;
  url?: string;
  path?: string;
  ref?: string;
  title?: string;
  utm_source?: string;
  utm_medium?: string;
  utm_campaign?: string;
  utm_term?: string;
  utm_content?: string;
  click_id?: string;
  [key: string]: unknown;
}

const pickString = (value: unknown): string | undefined =>
  typeof value === 'string' && value.length > 0 ? value : undefined;

export const eventFromPixelQuery = (query: PixelQuery, appId: string): Record<string, unknown> => {
  const defaults = eventEnvelopeDefaults();
  const url = pickString(query.url);
  const path = pickString(query.path) ?? (url ? safePath(url) : undefined);

  const marketing: Record<string, string> = {};
  for (const key of [
    'utm_source',
    'utm_medium',
    'utm_campaign',
    'utm_term',
    'utm_content',
    'click_id',
  ] as const) {
    const value = pickString(query[key]);
    if (value) {
      marketing[key] = value;
    }
  }

  return {
    schema_version: defaults.schema_version,
    event_id: pickString(query.eid) ?? defaults.event_id,
    event_name: pickString(query.e) ?? 'page_view',
    app_id: appId,
    visitor_id: pickString(query.vid) ?? defaults.event_id,
    session_id: pickString(query.sid) ?? defaults.event_id,
    timestamp: defaults.timestamp,
    sdk_version: 'pixel-1.0.0',
    page: url
      ? {
          url,
          path: path ?? '/',
          referrer: pickString(query.ref),
          title: pickString(query.title),
        }
      : undefined,
    marketing: Object.keys(marketing).length > 0 ? marketing : undefined,
    properties: {},
  };
};

const safePath = (url: string): string | undefined => {
  try {
    return new URL(url).pathname;
  } catch {
    return undefined;
  }
};
