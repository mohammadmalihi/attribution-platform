import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import { createPool } from '../src/db.js';
import { ensureSchema } from '../src/ensureSchema.js';
import { runConversionsReport } from '../src/reports/conversions.js';
import { runRetentionReport } from '../src/reports/retention.js';
import { runFunnelReport } from '../src/reports/funnel.js';
import { runCohortReport } from '../src/reports/cohorts.js';
import { runLtvReport } from '../src/reports/ltv.js';

const APP_ID = 'app_demo';

const log = (message: string): void => {
  process.stdout.write(`${message}\n`);
};

const partitionSuffix = (date: Date): string =>
  `${date.getUTCFullYear()}${String(date.getUTCMonth() + 1).padStart(2, '0')}`;

const ensurePartition = async (pool: import('pg').Pool, date: Date): Promise<void> => {
  const suffix = partitionSuffix(date);
  const name = `events_${suffix}`;
  const start = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1));
  const end = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 1));
  await pool.query(
    `CREATE TABLE IF NOT EXISTS ${name} PARTITION OF events
     FOR VALUES FROM ('${start.toISOString()}') TO ('${end.toISOString()}')`,
  );
};

const insertEvent = async (
  pool: import('pg').Pool,
  fields: {
    eventName: string;
    visitorId: string;
    userId?: string;
    timestamp: Date;
    source?: string;
    medium?: string;
    campaign?: string;
    clickId?: string;
    properties?: Record<string, unknown>;
  },
): Promise<string> => {
  const eventId = randomUUID();
  await ensurePartition(pool, fields.timestamp);
  const marketing =
    fields.source || fields.medium || fields.campaign || fields.clickId
      ? {
          utm_source: fields.source,
          utm_medium: fields.medium,
          utm_campaign: fields.campaign,
          click_id: fields.clickId,
        }
      : null;
  await pool.query(
    `INSERT INTO events (event_id, app_id, event_name, visitor_id, user_id, session_id, "timestamp",
                          received_at, sdk_version, schema_version, marketing, properties, payload)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$7,'demo-1.0.0',1,$8,$9,$10)
     ON CONFLICT (event_id, "timestamp") DO NOTHING`,
    [
      eventId,
      APP_ID,
      fields.eventName,
      fields.visitorId,
      fields.userId ?? null,
      `s_${fields.visitorId}`,
      fields.timestamp.toISOString(),
      marketing ? JSON.stringify(marketing) : null,
      JSON.stringify(fields.properties ?? {}),
      JSON.stringify({ event_id: eventId, event_name: fields.eventName }),
    ],
  );
  return eventId;
};

const insertAttributionResult = async (
  pool: import('pg').Pool,
  fields: {
    conversionEventId: string;
    conversionEventName: string;
    visitorId: string;
    source: string;
    medium: string;
    campaign: string;
    attributedAt: Date;
  },
): Promise<void> => {
  await pool.query(
    `INSERT INTO attribution_results
       (id, app_id, conversion_event_id, conversion_event_name, visitor_id, click_id,
        result, method, model, source, medium, campaign, attributed_at)
     VALUES ($1,$2,$3,$4,$5,NULL,'matched','deterministic','last_touch',$6,$7,$8,$9)
     ON CONFLICT (conversion_event_id) DO NOTHING`,
    [
      randomUUID(),
      APP_ID,
      fields.conversionEventId,
      fields.conversionEventName,
      fields.visitorId,
      fields.source,
      fields.medium,
      fields.campaign,
      fields.attributedAt.toISOString(),
    ],
  );
};

const daysAgo = (n: number): Date => new Date(Date.now() - n * 24 * 3600 * 1000);

const main = async (): Promise<void> => {
  const pool = createPool();
  await ensureSchema(pool);

  log('Seeding deterministic demo data for app_demo...');

  for (let i = 0; i < 5; i += 1) {
    const visitor = `demo_google_${i}_${randomUUID().slice(0, 6)}`;
    const signupDay = daysAgo(10);
    const signupId = await insertEvent(pool, {
      eventName: 'signup',
      visitorId: visitor,
      userId: `u_${visitor}`,
      timestamp: signupDay,
      source: 'google',
      medium: 'cpc',
      campaign: 'summer_sale',
    });
    await insertAttributionResult(pool, {
      conversionEventId: signupId,
      conversionEventName: 'signup',
      visitorId: visitor,
      source: 'google',
      medium: 'cpc',
      campaign: 'summer_sale',
      attributedAt: signupDay,
    });
    if (i < 3) {
      await insertEvent(pool, {
        eventName: 'page_view',
        visitorId: visitor,
        timestamp: new Date(signupDay.getTime() + 24 * 3600 * 1000),
      });
    }
    if (i < 2) {
      await insertEvent(pool, {
        eventName: 'page_view',
        visitorId: visitor,
        timestamp: new Date(signupDay.getTime() + 7 * 24 * 3600 * 1000),
      });
    }
    if (i === 0) {
      const purchaseTs = new Date(signupDay.getTime() + 2 * 24 * 3600 * 1000);
      const purchaseId = await insertEvent(pool, {
        eventName: 'purchase',
        visitorId: visitor,
        userId: `u_${visitor}`,
        timestamp: purchaseTs,
        source: 'google',
        medium: 'cpc',
        campaign: 'summer_sale',
        properties: { amount: 79.99, currency: 'USD' },
      });
      await insertAttributionResult(pool, {
        conversionEventId: purchaseId,
        conversionEventName: 'purchase',
        visitorId: visitor,
        source: 'google',
        medium: 'cpc',
        campaign: 'summer_sale',
        attributedAt: purchaseTs,
      });
    }
  }

  for (let i = 0; i < 3; i += 1) {
    const visitor = `demo_newsletter_${i}_${randomUUID().slice(0, 6)}`;
    const signupDay = daysAgo(5);
    const signupId = await insertEvent(pool, {
      eventName: 'signup',
      visitorId: visitor,
      userId: `u_${visitor}`,
      timestamp: signupDay,
      source: 'newsletter',
      medium: 'email',
      campaign: 'weekly_digest',
    });
    await insertAttributionResult(pool, {
      conversionEventId: signupId,
      conversionEventName: 'signup',
      visitorId: visitor,
      source: 'newsletter',
      medium: 'email',
      campaign: 'weekly_digest',
      attributedAt: signupDay,
    });
    const purchaseTs = new Date(signupDay.getTime() + 24 * 3600 * 1000);
    const purchaseId = await insertEvent(pool, {
      eventName: 'purchase',
      visitorId: visitor,
      userId: `u_${visitor}`,
      timestamp: purchaseTs,
      source: 'newsletter',
      medium: 'email',
      campaign: 'weekly_digest',
      properties: { amount: 29.5, currency: 'USD' },
    });
    await insertAttributionResult(pool, {
      conversionEventId: purchaseId,
      conversionEventName: 'purchase',
      visitorId: visitor,
      source: 'newsletter',
      medium: 'email',
      campaign: 'weekly_digest',
      attributedAt: purchaseTs,
    });
  }

  for (let i = 0; i < 8; i += 1) {
    const visitor = `demo_funnel_${i}_${randomUUID().slice(0, 6)}`;
    const base = daysAgo(3);
    await insertEvent(pool, { eventName: 'page_view', visitorId: visitor, timestamp: base });
    if (i < 5) {
      await insertEvent(pool, {
        eventName: 'signup',
        visitorId: visitor,
        timestamp: new Date(base.getTime() + 3600_000),
      });
    }
    if (i < 2) {
      await insertEvent(pool, {
        eventName: 'purchase',
        visitorId: visitor,
        timestamp: new Date(base.getTime() + 7200_000),
        properties: { amount: 10, currency: 'USD' },
      });
    }
  }

  await pool.query(
    `INSERT INTO campaign_spend (app_id, campaign, day, spend)
     VALUES ($1, 'summer_sale', $2::date, 500)
     ON CONFLICT (app_id, campaign, day) DO UPDATE SET spend = EXCLUDED.spend`,
    [APP_ID, daysAgo(10).toISOString().slice(0, 10)],
  );

  const range = { from: daysAgo(14).toISOString(), to: new Date().toISOString() };

  log('\n1) Conversions by source (last 14 days)');
  const conversions = await runConversionsReport(pool, {
    appId: APP_ID,
    range,
    groupBy: ['source'],
    pagination: { page: 1, pageSize: 20, offset: 0 },
  });
  log(JSON.stringify(conversions, null, 2));

  log('\n2) Retention (day 1 / 7 / 30) by source');
  const retention = await runRetentionReport(pool, { appId: APP_ID, range, groupBySource: true });
  log(JSON.stringify(retention, null, 2));

  log('\n3) Funnel: page_view -> signup -> purchase');
  const funnel = await runFunnelReport(pool, {
    appId: APP_ID,
    range,
    steps: ['page_view', 'signup', 'purchase'],
  });
  log(JSON.stringify(funnel, null, 2));

  log('\n4) Weekly cohorts');
  const cohorts = await runCohortReport(pool, { appId: APP_ID, range, periods: 3 });
  log(JSON.stringify(cohorts, null, 2));

  log('\n5) LTV / ROAS by campaign');
  const ltv = await runLtvReport(pool, { appId: APP_ID, range, groupBy: 'campaign' });
  log(JSON.stringify(ltv, null, 2));

  await pool.end();
};

void main();
