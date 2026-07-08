import UAParser from 'ua-parser-js';
import type { FastifyRequest } from 'fastify';
import type { AttributionEvent } from '@attribution/event-schema';
import { nowTimestamp } from '@attribution/event-schema';
import { config } from './config.js';
import { createGeoResolver, type GeoResult } from './geo.js';
import { isBotUserAgent } from './botDetection.js';

const geo = createGeoResolver();

export interface RequestMeta {
  ip: string;
  userAgent?: string;
}

export interface ParsedUserAgent {
  browser?: string;
  os?: string;
  device: string;
}

export interface Enrichment {
  ip: string;
  collector_version: string;
  user_agent_parsed?: ParsedUserAgent;
  geo?: GeoResult;
  is_bot: boolean;
  source?: string;
}

export type EnrichedEvent = AttributionEvent & {
  received_at: string;
  enrichment: Enrichment;
};

export const getClientIp = (request: FastifyRequest): string => {
  const forwarded = request.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.length > 0) {
    return forwarded.split(',')[0]!.trim();
  }
  return request.ip;
};

export const parseUserAgent = (userAgent: string): ParsedUserAgent => {
  const result = new UAParser(userAgent).getResult();
  return {
    browser: result.browser.name,
    os: result.os.name,
    device: result.device.type ?? 'desktop',
  };
};

export const enrichEvent = (
  event: AttributionEvent,
  meta: RequestMeta,
  source?: string,
): EnrichedEvent => {
  const userAgent = meta.userAgent ?? event.client?.user_agent;
  const geoInfo = geo(meta.ip);
  const parsed = userAgent ? parseUserAgent(userAgent) : undefined;

  const client = {
    ...event.client,
    user_agent: userAgent,
    geo: event.client?.geo ?? geoInfo ?? undefined,
  };

  return {
    ...event,
    client,
    received_at: nowTimestamp(),
    enrichment: {
      ip: meta.ip,
      collector_version: config.collectorVersion,
      user_agent_parsed: parsed,
      geo: geoInfo ?? undefined,
      is_bot: isBotUserAgent(userAgent),
      source,
    },
  } as EnrichedEvent;
};
