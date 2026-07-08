import { describe, expect, it } from 'vitest';
import { extractAppKey } from '../src/auth.js';
import { queueKeyForEvent } from '../src/queue.js';
import { enrichEvent, parseUserAgent } from '../src/enrich.js';
import { eventFromPixelQuery } from '../src/pixel.js';
import { eventEnvelopeDefaults, validateEvent } from '@attribution/event-schema';

const baseEvent = () => ({
  ...eventEnvelopeDefaults(),
  event_name: 'page_view' as const,
  app_id: 'app_demo',
  visitor_id: 'v1',
  session_id: 's1',
  sdk_version: 'web-1.0.0',
  page: { url: 'https://ex.com/p', path: '/p' },
  properties: {},
});

describe('auth', () => {
  it('extracts a key from x-api-key, bearer, and query', () => {
    expect(extractAppKey({ headers: { 'x-api-key': 'a' }, query: {} } as never)).toBe('a');
    expect(extractAppKey({ headers: { authorization: 'Bearer b' }, query: {} } as never)).toBe('b');
    expect(extractAppKey({ headers: {}, query: { k: 'c' } } as never)).toBe('c');
  });
});

describe('queue routing', () => {
  it('routes conversions and standard events to separate queues', () => {
    expect(queueKeyForEvent('purchase')).toBe('conversion');
    expect(queueKeyForEvent('signup')).toBe('conversion');
    expect(queueKeyForEvent('custom_event')).toBe('conversion');
    expect(queueKeyForEvent('page_view')).toBe('standard');
    expect(queueKeyForEvent('session_start')).toBe('standard');
  });
});

describe('enrichment', () => {
  it('adds received_at, ip, and parsed user agent, keeping a valid event', () => {
    const enriched = enrichEvent(baseEvent(), {
      ip: '8.8.8.8',
      userAgent:
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
    });
    expect(enriched.received_at).toBeTruthy();
    expect(enriched.enrichment.ip).toBe('8.8.8.8');
    expect(enriched.enrichment.user_agent_parsed?.browser).toBe('Chrome');
    expect(() => validateEvent(enriched)).not.toThrow();
  });

  it('defaults device type to desktop', () => {
    const parsed = parseUserAgent(
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/120 Safari/537.36',
    );
    expect(parsed.device).toBe('desktop');
  });
});

describe('pixel query mapping', () => {
  it('builds a valid page_view event from query params', () => {
    const event = eventFromPixelQuery(
      {
        vid: 'v9',
        sid: 's9',
        url: 'https://ex.com/landing?ref=1',
        utm_source: 'google',
        click_id: 'c1',
      },
      'app_demo',
    );
    expect(event.event_name).toBe('page_view');
    expect(event.app_id).toBe('app_demo');
    expect((event.page as { path: string }).path).toBe('/landing');
    expect((event.marketing as { utm_source: string }).utm_source).toBe('google');
    expect(() => validateEvent(event)).not.toThrow();
  });
});
