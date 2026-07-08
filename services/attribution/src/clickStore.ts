import type { Pool } from 'pg';
import type { Redis } from 'ioredis';
import { config } from './config.js';

export interface ClickRecord {
  click_id: string;
  app_id: string;
  link_id: string | null;
  source: string | null;
  medium: string | null;
  campaign: string | null;
  content: string | null;
  landing_url: string | null;
  referrer: string | null;
  ip: string | null;
  user_agent: string | null;
  device: string | null;
  browser: string | null;
  os: string | null;
  fingerprint: string | null;
  visitor_id: string | null;
  created_at: Date;
}

export type SortOrder = 'ASC' | 'DESC';

export interface ClickStore {
  insertClick(record: ClickRecord): Promise<void>;
  findByClickId(appId: string, clickId: string, cutoff: string): Promise<ClickRecord | null>;
  findLatestByVisitor(
    appId: string,
    visitorId: string,
    cutoff: string,
    order: SortOrder,
  ): Promise<ClickRecord | null>;
  findLatestByFingerprint(
    appId: string,
    fingerprint: string,
    cutoff: string,
    order: SortOrder,
  ): Promise<ClickRecord | null>;
}

const COLUMNS = `click_id, app_id, link_id, source, medium, campaign, content, landing_url, referrer, ip, user_agent, device, browser, os, fingerprint, visitor_id, created_at`;

export const createClickStore = (pool: Pool, redis?: Redis): ClickStore => {
  const cacheClick = async (record: ClickRecord): Promise<void> => {
    if (!redis) {
      return;
    }
    const detTtl = Math.ceil(config.attributionWindowMs / 1000);
    const fpTtl = Math.ceil(config.fingerprintWindowMs / 1000);
    await redis.set(
      `click:${record.app_id}:${record.click_id}`,
      JSON.stringify(record),
      'EX',
      detTtl,
    );
    if (record.visitor_id) {
      await redis.set(
        `vclick:${record.app_id}:${record.visitor_id}`,
        record.click_id,
        'EX',
        detTtl,
      );
    }
    if (record.fingerprint) {
      await redis.set(
        `fpclick:${record.app_id}:${record.fingerprint}`,
        record.click_id,
        'EX',
        fpTtl,
      );
    }
  };

  return {
    async insertClick(record) {
      await pool.query(
        `INSERT INTO clicks (${COLUMNS})
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17)
         ON CONFLICT (click_id) DO NOTHING`,
        [
          record.click_id,
          record.app_id,
          record.link_id,
          record.source,
          record.medium,
          record.campaign,
          record.content,
          record.landing_url,
          record.referrer,
          record.ip,
          record.user_agent,
          record.device,
          record.browser,
          record.os,
          record.fingerprint,
          record.visitor_id,
          record.created_at,
        ],
      );
      await cacheClick(record);
    },

    async findByClickId(appId, clickId, cutoff) {
      const result = await pool.query<ClickRecord>(
        `SELECT ${COLUMNS} FROM clicks
         WHERE app_id = $1 AND click_id = $2 AND created_at >= $3
         LIMIT 1`,
        [appId, clickId, cutoff],
      );
      return result.rows[0] ?? null;
    },

    async findLatestByVisitor(appId, visitorId, cutoff, order) {
      const result = await pool.query<ClickRecord>(
        `SELECT ${COLUMNS} FROM clicks
         WHERE app_id = $1 AND visitor_id = $2 AND created_at >= $3
         ORDER BY created_at ${order}
         LIMIT 1`,
        [appId, visitorId, cutoff],
      );
      return result.rows[0] ?? null;
    },

    async findLatestByFingerprint(appId, fingerprint, cutoff, order) {
      const result = await pool.query<ClickRecord>(
        `SELECT ${COLUMNS} FROM clicks
         WHERE app_id = $1 AND fingerprint = $2 AND created_at >= $3
         ORDER BY created_at ${order}
         LIMIT 1`,
        [appId, fingerprint, cutoff],
      );
      return result.rows[0] ?? null;
    },
  };
};
