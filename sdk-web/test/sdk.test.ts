import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AttributionSDK } from '../src/sdk.js';

const flushFetch = async (fetchMock: ReturnType<typeof vi.fn>, times = 1): Promise<void> => {
  await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(times));
};

beforeEach(() => {
  window.localStorage.clear();
  window.sessionStorage.clear();
  document.cookie.split(';').forEach((cookie) => {
    const name = cookie.split('=')[0]?.trim();
    if (name) {
      document.cookie = `${name}=;expires=Thu, 01 Jan 1970 00:00:00 GMT;path=/`;
    }
  });
  window.history.pushState({}, '', '/landing?utm_source=google&utm_medium=cpc&click_id=c1');
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('AttributionSDK', () => {
  it('sends session_start and page_view automatically on init', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, status: 202 });
    vi.stubGlobal('fetch', fetchMock);

    const sdk = new AttributionSDK();
    sdk.init('dev-key-123', {
      apiUrl: 'https://collector.example.com',
      batchSize: 2,
      flushIntervalMs: 10,
    });

    await flushFetch(fetchMock);
    const body = JSON.parse(fetchMock.mock.calls[0][1].body as string);
    const eventNames = body.events.map((event: { event_name: string }) => event.event_name).sort();
    expect(eventNames).toEqual(['page_view', 'session_start']);
    expect(body.events[0].marketing).toEqual({
      utm_source: 'google',
      utm_medium: 'cpc',
      click_id: 'c1',
    });
  });

  it('maps a custom event name into a custom_event with properties.name', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, status: 202 });
    vi.stubGlobal('fetch', fetchMock);

    const sdk = new AttributionSDK();
    sdk.init('dev-key-123', {
      apiUrl: 'https://collector.example.com',
      autoPageView: false,
      autoSession: false,
      batchSize: 1,
    });
    sdk.track('add_to_cart', { sku: 'ABC-1' });

    await flushFetch(fetchMock);
    const body = JSON.parse(fetchMock.mock.calls[0][1].body as string);
    expect(body.events[0].event_name).toBe('custom_event');
    expect(body.events[0].properties).toEqual({ name: 'add_to_cart', sku: 'ABC-1' });
  });

  it('does not send events when consent is required and not granted', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    const sdk = new AttributionSDK();
    sdk.init('dev-key-123', {
      apiUrl: 'https://collector.example.com',
      autoPageView: false,
      autoSession: false,
      requireConsent: true,
    });
    sdk.track('signup', {});

    await new Promise((resolve) => setTimeout(resolve, 30));
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('sends events once consent is granted', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, status: 202 });
    vi.stubGlobal('fetch', fetchMock);

    const sdk = new AttributionSDK();
    sdk.init('dev-key-123', {
      apiUrl: 'https://collector.example.com',
      autoPageView: false,
      autoSession: false,
      requireConsent: true,
      batchSize: 1,
    });
    sdk.setConsent(true);
    sdk.track('signup', {});

    await flushFetch(fetchMock);
    const body = JSON.parse(fetchMock.mock.calls[0][1].body as string);
    expect(body.events[0].event_name).toBe('signup');
  });

  it('identify persists the user id and attaches it to subsequent events', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, status: 202 });
    vi.stubGlobal('fetch', fetchMock);

    const sdk = new AttributionSDK();
    sdk.init('dev-key-123', {
      apiUrl: 'https://collector.example.com',
      autoPageView: false,
      autoSession: false,
      batchSize: 1,
    });
    sdk.identify('user_42', { plan: 'pro' });
    await flushFetch(fetchMock, 1);
    const identifyBody = JSON.parse(fetchMock.mock.calls[0][1].body as string);
    expect(identifyBody.events[0].event_name).toBe('custom_event');
    expect(identifyBody.events[0].properties).toEqual({ name: 'identify', plan: 'pro' });
    expect(identifyBody.events[0].user_id).toBe('user_42');

    sdk.track('purchase', { amount: 10, currency: 'USD' });
    await flushFetch(fetchMock, 2);
    const purchaseBody = JSON.parse(fetchMock.mock.calls[1][1].body as string);
    expect(purchaseBody.events[0].user_id).toBe('user_42');
    expect(purchaseBody.events[0].visitor_id).toBe(identifyBody.events[0].visitor_id);
  });
});
