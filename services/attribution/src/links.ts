import { randomUUID } from 'node:crypto';
import UAParser from 'ua-parser-js';
import type { Pool } from 'pg';
import type { ClickRecord, ClickStore } from './clickStore.js';
import { computeFingerprint } from './fingerprint.js';

export interface CreateLinkInput {
  appId: string;
  name?: string;
  destinationUrl: string;
  source?: string;
  medium?: string;
  campaign?: string;
  content?: string;
}

export interface TrackingLink {
  link_id: string;
  app_id: string;
  name: string | null;
  destination_url: string;
  source: string | null;
  medium: string | null;
  campaign: string | null;
  content: string | null;
}

export const createTrackingLink = async (
  pool: Pool,
  input: CreateLinkInput,
): Promise<TrackingLink> => {
  const linkId = randomUUID();
  const link: TrackingLink = {
    link_id: linkId,
    app_id: input.appId,
    name: input.name ?? null,
    destination_url: input.destinationUrl,
    source: input.source ?? null,
    medium: input.medium ?? null,
    campaign: input.campaign ?? null,
    content: input.content ?? null,
  };
  await pool.query(
    `INSERT INTO tracking_links (link_id, app_id, name, destination_url, source, medium, campaign, content)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
    [
      link.link_id,
      link.app_id,
      link.name,
      link.destination_url,
      link.source,
      link.medium,
      link.campaign,
      link.content,
    ],
  );
  return link;
};

export interface TrackingLinkWithClicks extends TrackingLink {
  click_count: number;
  created_at: string;
}

export const listTrackingLinks = async (
  pool: Pool,
  appId: string,
): Promise<TrackingLinkWithClicks[]> => {
  const result = await pool.query<TrackingLinkWithClicks>(
    `SELECT tl.link_id, tl.app_id, tl.name, tl.destination_url, tl.source, tl.medium, tl.campaign,
            tl.content, tl.created_at, count(c.click_id)::int AS click_count
     FROM tracking_links tl
     LEFT JOIN clicks c ON c.link_id = tl.link_id
     WHERE tl.app_id = $1
     GROUP BY tl.link_id
     ORDER BY tl.created_at DESC`,
    [appId],
  );
  return result.rows;
};

export const getTrackingLink = async (pool: Pool, linkId: string): Promise<TrackingLink | null> => {
  const result = await pool.query<TrackingLink>(
    `SELECT link_id, app_id, name, destination_url, source, medium, campaign, content
     FROM tracking_links WHERE link_id = $1 LIMIT 1`,
    [linkId],
  );
  return result.rows[0] ?? null;
};

export interface ClickContext {
  ip: string;
  userAgent?: string;
  referrer?: string;
  visitorId?: string;
}

export const recordClick = async (
  store: ClickStore,
  link: TrackingLink,
  ctx: ClickContext,
): Promise<ClickRecord> => {
  const parsed = ctx.userAgent ? new UAParser(ctx.userAgent).getResult() : undefined;
  const record: ClickRecord = {
    click_id: randomUUID(),
    app_id: link.app_id,
    link_id: link.link_id,
    source: link.source,
    medium: link.medium,
    campaign: link.campaign,
    content: link.content,
    landing_url: link.destination_url,
    referrer: ctx.referrer ?? null,
    ip: ctx.ip,
    user_agent: ctx.userAgent ?? null,
    device: parsed?.device.type ?? 'desktop',
    browser: parsed?.browser.name ?? null,
    os: parsed?.os.name ?? null,
    fingerprint: ctx.userAgent ? computeFingerprint(ctx.ip, ctx.userAgent) : null,
    visitor_id: ctx.visitorId ?? null,
    created_at: new Date(),
  };
  await store.insertClick(record);
  return record;
};

export const buildRedirectUrl = (link: TrackingLink, clickId: string): string => {
  const url = new URL(link.destination_url);
  url.searchParams.set('click_id', clickId);
  if (link.source) {
    url.searchParams.set('utm_source', link.source);
  }
  if (link.medium) {
    url.searchParams.set('utm_medium', link.medium);
  }
  if (link.campaign) {
    url.searchParams.set('utm_campaign', link.campaign);
  }
  if (link.content) {
    url.searchParams.set('utm_content', link.content);
  }
  return url.toString();
};
