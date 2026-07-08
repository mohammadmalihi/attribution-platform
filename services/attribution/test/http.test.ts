import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import type { Pool } from 'pg';
import type { Redis } from 'ioredis';
import { eventEnvelopeDefaults } from '@attribution/event-schema';
import { createPool, ensureSchema } from '../src/db.js';
import { createRedis } from '../src/redis.js';
import { createClickStore } from '../src/clickStore.js';
import { buildApp } from '../src/app.js';

let pool: Pool;
let redis: Redis;
let app: FastifyInstance;

const authHeaders = { 'x-api-key': 'dev-key-123', 'content-type': 'application/json' };

const createLink = () =>
  app.inject({
    method: 'POST',
    url: '/v1/links',
    headers: authHeaders,
    payload: {
      destination_url: 'https://ex.com/landing',
      source: 'google',
      medium: 'cpc',
      campaign: 'summer',
    },
  });

beforeAll(async () => {
  pool = createPool();
  await ensureSchema(pool);
  redis = createRedis();
  app = await buildApp({ pool, redis, store: createClickStore(pool, redis) });
  await app.ready();
});

afterAll(async () => {
  await pool.query("DELETE FROM clicks WHERE app_id = 'app_demo'");
  await pool.query("DELETE FROM tracking_links WHERE app_id = 'app_demo'");
  await pool.query("DELETE FROM attribution_results WHERE app_id = 'app_demo'");
  await app.close();
  await redis.quit();
  await pool.end();
});

describe('tracking links, click, and attribution over HTTP', () => {
  it('creates a tracking link', async () => {
    const res = await createLink();
    expect(res.statusCode).toBe(201);
    expect(res.json().url).toContain('/v1/click/');
  });

  it('lists tracking links with click counts', async () => {
    const created = (await createLink()).json();
    await app.inject({
      method: 'GET',
      url: `/v1/click/${created.link_id}`,
      headers: { 'user-agent': 'UA' },
    });

    const res = await app.inject({ method: 'GET', url: '/v1/links', headers: authHeaders });
    expect(res.statusCode).toBe(200);
    const listed = res
      .json()
      .links.find((link: { link_id: string }) => link.link_id === created.link_id);
    expect(listed).toBeTruthy();
    expect(listed.click_count).toBe(1);
  });

  it('records a click, sets first-party cookies, and redirects with click_id + utm', async () => {
    const link = (await createLink()).json();
    const res = await app.inject({
      method: 'GET',
      url: `/v1/click/${link.link_id}`,
      headers: { 'user-agent': 'Mozilla/5.0 (Windows NT 10.0) Chrome/120' },
    });
    expect(res.statusCode).toBe(302);
    expect(res.headers.location).toContain('click_id=');
    expect(res.headers.location).toContain('utm_source=google');
    const setCookie = String(res.headers['set-cookie']);
    expect(setCookie).toContain(`${'_apv'}=`);
    expect(setCookie).toContain(`${'_apc'}=`);
  });

  it('attributes a signup deterministically via the click_id from the redirect', async () => {
    const link = (await createLink()).json();
    const click = await app.inject({
      method: 'GET',
      url: `/v1/click/${link.link_id}`,
      headers: { 'user-agent': 'UA' },
    });
    const clickId = new URL(String(click.headers.location)).searchParams.get('click_id');

    const conversion = {
      ...eventEnvelopeDefaults(),
      event_name: 'signup',
      visitor_id: 'v_http',
      session_id: 's_http',
      user_id: 'u_http',
      sdk_version: 'web-1.0.0',
      marketing: { click_id: clickId },
      properties: {},
    };

    const res = await app.inject({
      method: 'POST',
      url: '/v1/attribute',
      headers: authHeaders,
      payload: conversion,
    });
    expect(res.statusCode).toBe(200);
    expect(res.json().result).toBe('matched');
    expect(res.json().method).toBe('deterministic');
    expect(res.json().attribution.click_id).toBe(clickId);

    const stored = await pool.query(
      'SELECT result FROM attribution_results WHERE conversion_event_id = $1',
      [conversion.event_id],
    );
    expect(stored.rowCount).toBe(1);
    expect(stored.rows[0].result).toBe('matched');
  });

  it('returns organic for a conversion with an external referrer and no click', async () => {
    const conversion = {
      ...eventEnvelopeDefaults(),
      event_name: 'signup',
      visitor_id: `v_org_${randomUUID()}`,
      session_id: 's',
      sdk_version: 'web-1.0.0',
      page: { url: 'https://ex.com/p', path: '/p', referrer: 'https://www.google.com/search' },
      properties: {},
    };
    const res = await app.inject({
      method: 'POST',
      url: '/v1/attribute',
      headers: authHeaders,
      payload: conversion,
    });
    expect(res.json().result).toBe('organic');
  });

  it('rejects attribution without an app key', async () => {
    const res = await app.inject({ method: 'POST', url: '/v1/attribute', payload: {} });
    expect(res.statusCode).toBe(401);
  });
});
