import { CURRENT_SCHEMA_VERSION } from '../src/index.js';

const BASE = {
  schema_version: CURRENT_SCHEMA_VERSION,
  event_id: '11111111-1111-4111-8111-111111111111',
  app_id: 'app_demo',
  visitor_id: 'visitor_abc',
  session_id: 'session_xyz',
  timestamp: '2026-06-30T12:00:00.000Z',
  sdk_version: 'web-1.0.0',
  page: {
    url: 'https://shop.example.com/pricing?utm_source=google',
    path: '/pricing',
    referrer: 'https://www.google.com/',
    title: 'Pricing',
  },
  client: {
    user_agent: 'Mozilla/5.0',
    language: 'en-US',
    screen: { width: 1920, height: 1080, pixel_ratio: 2 },
    timezone: 'Europe/Berlin',
    geo: { country: 'DE', region: 'BE', city: 'Berlin' },
  },
  marketing: {
    utm_source: 'google',
    utm_medium: 'cpc',
    utm_campaign: 'summer',
    click_id: 'click_123',
  },
};

export const validPageView = () => ({ ...BASE, event_name: 'page_view', properties: {} });

export const validSessionStart = () => ({ ...BASE, event_name: 'session_start' });

export const validSignup = () => ({
  ...BASE,
  event_name: 'signup',
  user_id: 'user_42',
  properties: { method: 'email' },
});

export const validCustom = () => ({
  ...BASE,
  event_name: 'custom_event',
  properties: { name: 'add_to_cart', sku: 'ABC-1' },
});

export const validPurchase = () => ({
  ...BASE,
  event_name: 'purchase',
  user_id: 'user_42',
  properties: { amount: 49.9, currency: 'EUR', transaction_id: 'txn_1', quantity: 1 },
});

export const validAttributionResult = () => ({
  ...BASE,
  event_name: 'attribution_result',
  user_id: 'user_42',
  attribution: {
    result: 'matched',
    method: 'deterministic',
    model: 'last_touch',
    click_id: 'click_123',
    source: 'google',
    medium: 'cpc',
    campaign: 'summer',
    conversion_event_id: '22222222-2222-4222-8222-222222222222',
    conversion_event_name: 'signup',
    attributed_at: '2026-06-30T12:00:01.000Z',
  },
});
