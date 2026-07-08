import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';
import type { Pool } from 'pg';
import { createPool, ensureSchema } from '../src/db.js';
import { createClickStore, type ClickRecord, type ClickStore } from '../src/clickStore.js';
import { attributeConversion } from '../src/matcher.js';
import { computeFingerprint } from '../src/fingerprint.js';

const APP = `test_${Math.random().toString(36).slice(2, 8)}`;
const ctxBase = {
  attributionWindowMs: 7 * 24 * 3600 * 1000,
  fingerprintWindowMs: 24 * 3600 * 1000,
  model: 'last_touch' as const,
};

let pool: Pool;
let store: ClickStore;

const click = (over: Partial<ClickRecord>): ClickRecord => ({
  click_id: randomUUID(),
  app_id: APP,
  link_id: null,
  source: 'google',
  medium: 'cpc',
  campaign: 'summer',
  content: null,
  landing_url: 'https://ex.com/p',
  referrer: null,
  ip: '8.8.8.8',
  user_agent: 'UA',
  device: 'desktop',
  browser: 'Chrome',
  os: 'Windows',
  fingerprint: null,
  visitor_id: null,
  created_at: new Date(),
  ...over,
});

beforeAll(async () => {
  pool = createPool();
  await ensureSchema(pool);
  store = createClickStore(pool);
});

afterAll(async () => {
  await pool.query('DELETE FROM clicks WHERE app_id = $1', [APP]);
  await pool.end();
});

describe('matching engine', () => {
  it('matches deterministically by click_id', async () => {
    const c = click({});
    await store.insertClick(c);
    const decision = await attributeConversion(
      store,
      { app_id: APP, marketing: { click_id: c.click_id } },
      ctxBase,
    );
    expect(decision.result).toBe('matched');
    expect(decision.method).toBe('deterministic');
    expect(decision.click?.click_id).toBe(c.click_id);
  });

  it('matches by visitor_id and last-touch picks the most recent click', async () => {
    const visitor = `vis_${randomUUID()}`;
    await store.insertClick(
      click({ visitor_id: visitor, created_at: new Date(Date.now() - 3600_000), campaign: 'old' }),
    );
    await store.insertClick(
      click({ visitor_id: visitor, created_at: new Date(), campaign: 'new' }),
    );
    const decision = await attributeConversion(
      store,
      { app_id: APP, visitor_id: visitor },
      ctxBase,
    );
    expect(decision.method).toBe('deterministic');
    expect(decision.click?.campaign).toBe('new');
  });

  it('first-touch model picks the earliest click', async () => {
    const visitor = `vis_${randomUUID()}`;
    await store.insertClick(
      click({
        visitor_id: visitor,
        created_at: new Date(Date.now() - 3600_000),
        campaign: 'first',
      }),
    );
    await store.insertClick(
      click({ visitor_id: visitor, created_at: new Date(), campaign: 'second' }),
    );
    const decision = await attributeConversion(
      store,
      { app_id: APP, visitor_id: visitor },
      {
        ...ctxBase,
        model: 'first_touch',
      },
    );
    expect(decision.click?.campaign).toBe('first');
  });

  it('falls back to probabilistic fingerprint matching', async () => {
    const ip = '1.2.3.4';
    const ua = 'Mozilla/5.0 Fingerprint';
    await store.insertClick(click({ fingerprint: computeFingerprint(ip, ua), ip, user_agent: ua }));
    const decision = await attributeConversion(
      store,
      { app_id: APP },
      { ...ctxBase, ip, userAgent: ua },
    );
    expect(decision.result).toBe('matched');
    expect(decision.method).toBe('probabilistic');
  });

  it('returns organic for an external referrer with no matching click', async () => {
    const decision = await attributeConversion(
      store,
      { app_id: APP, page: { url: 'https://ex.com/p', referrer: 'https://www.google.com/search' } },
      ctxBase,
    );
    expect(decision.result).toBe('organic');
    expect(decision.method).toBe('none');
  });

  it('returns direct with no referrer and no match', async () => {
    const decision = await attributeConversion(
      store,
      { app_id: APP, visitor_id: `none_${randomUUID()}` },
      ctxBase,
    );
    expect(decision.result).toBe('direct');
  });

  it('respects the attribution window so an expired click does not match', async () => {
    const visitor = `vis_${randomUUID()}`;
    await store.insertClick(
      click({ visitor_id: visitor, created_at: new Date(Date.now() - 8 * 24 * 3600 * 1000) }),
    );
    const decision = await attributeConversion(
      store,
      { app_id: APP, visitor_id: visitor },
      ctxBase,
    );
    expect(decision.result).toBe('direct');
  });
});
