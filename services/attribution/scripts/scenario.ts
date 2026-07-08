import { randomUUID } from 'node:crypto';
import { eventEnvelopeDefaults } from '@attribution/event-schema';
import { createPool, ensureSchema } from '../src/db.js';
import { createRedis } from '../src/redis.js';
import { createClickStore } from '../src/clickStore.js';
import { buildApp } from '../src/app.js';

const log = (message: string): void => {
  process.stdout.write(`${message}\n`);
};

const main = async (): Promise<void> => {
  const pool = createPool();
  await ensureSchema(pool);
  const redis = createRedis();
  const store = createClickStore(pool, redis);
  const app = await buildApp({ pool, redis, store });
  await app.ready();

  const headers = { 'x-api-key': 'dev-key-123', 'content-type': 'application/json' };

  log('1) Create a tracking link');
  const link = (
    await app.inject({
      method: 'POST',
      url: '/v1/links',
      headers,
      payload: {
        destination_url: 'https://shop.example.com/pricing',
        source: 'google',
        medium: 'cpc',
        campaign: 'summer_sale',
      },
    })
  ).json();
  log(`   url = ${link.url}`);

  log('2) A user clicks the link (browser navigation)');
  const click = await app.inject({
    method: 'GET',
    url: `/v1/click/${link.link_id}`,
    headers: {
      'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120 Safari/537.36',
      'x-forwarded-for': '203.0.113.7',
    },
  });
  const location = new URL(String(click.headers.location));
  const clickId = location.searchParams.get('click_id');
  const visitorId = /_apv=([^;]+)/.exec(String(click.headers['set-cookie'] ?? ''))?.[1];
  log(`   redirect -> ${location.toString()}`);
  log(`   issued click_id=${clickId}  visitor_id=${visitorId}`);

  log('3) The visitor signs up on the landing page (conversion)');
  const conversion = {
    ...eventEnvelopeDefaults(),
    event_name: 'signup',
    visitor_id: visitorId,
    session_id: `sess_${randomUUID()}`,
    user_id: 'user_42',
    sdk_version: 'web-1.0.0',
    marketing: { click_id: clickId },
    page: { url: 'https://shop.example.com/pricing', path: '/pricing' },
    properties: { method: 'email' },
  };
  const attribution = (
    await app.inject({ method: 'POST', url: '/v1/attribute', headers, payload: conversion })
  ).json();
  log('   attribution_result.attribution:');
  log(`   ${JSON.stringify(attribution.attribution)}`);

  log('4) Stored attribution_results row');
  const row = await pool.query(
    'SELECT result, method, model, source, campaign, click_id FROM attribution_results WHERE conversion_event_id = $1',
    [conversion.event_id],
  );
  log(`   ${JSON.stringify(row.rows[0])}`);

  await app.close();
  await redis.quit();
  await pool.end();
};

void main();
