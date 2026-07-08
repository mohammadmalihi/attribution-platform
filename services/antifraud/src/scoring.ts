import type { Pool } from 'pg';
import { config } from './config.js';
import { isBotUserAgent } from './checks/botDetection.js';
import { checkFingerprintVelocity, checkIpVelocity } from './checks/velocity.js';
import { checkConversionTiming } from './checks/conversionTiming.js';
import { checkDuplicateTransaction, validateReceiptShape } from './checks/receiptValidation.js';
import { saveFraudFlag, type FraudFlag } from './flagStore.js';

const WEIGHTS = {
  botUserAgent: 60,
  ipVelocity: 30,
  fingerprintVelocity: 30,
  tooFastConversion: 50,
  invalidReceipt: 20,
  duplicateTransaction: 60,
};

interface ClickRow {
  click_id: string;
  ip: string | null;
  user_agent: string | null;
  fingerprint: string | null;
  created_at: Date;
}

export const scoreClick = async (
  pool: Pool,
  appId: string,
  clickId: string,
  asOf: Date = new Date(),
): Promise<FraudFlag | null> => {
  const result = await pool.query<ClickRow>(
    `SELECT click_id, ip, user_agent, fingerprint, created_at FROM clicks
     WHERE app_id = $1 AND click_id = $2 LIMIT 1`,
    [appId, clickId],
  );
  const click = result.rows[0];
  if (!click) {
    return null;
  }

  let score = 0;
  const reasons: string[] = [];

  if (isBotUserAgent(click.user_agent)) {
    score += WEIGHTS.botUserAgent;
    reasons.push('bot_user_agent');
  }

  if (click.ip) {
    const ipVelocity = await checkIpVelocity(
      pool,
      appId,
      click.ip,
      config.clickVelocityWindowSeconds,
      config.clickVelocityMaxPerIp,
      asOf,
    );
    if (ipVelocity.exceeded) {
      score += WEIGHTS.ipVelocity;
      reasons.push('ip_velocity_exceeded');
    }
  }

  if (click.fingerprint) {
    const fpVelocity = await checkFingerprintVelocity(
      pool,
      appId,
      click.fingerprint,
      config.clickVelocityWindowSeconds,
      config.clickVelocityMaxPerFingerprint,
      asOf,
    );
    if (fpVelocity.exceeded) {
      score += WEIGHTS.fingerprintVelocity;
      reasons.push('fingerprint_velocity_exceeded');
    }
  }

  return saveFraudFlag(pool, {
    appId,
    entityType: 'click',
    entityId: clickId,
    score,
    reasons,
    isFraud: score >= config.fraudScoreThreshold,
  });
};

interface ConversionRow {
  event_id: string;
  event_name: string;
  timestamp: Date;
  properties: Record<string, unknown>;
  click_id: string | null;
  click_created_at: Date | null;
}

export const scoreConversion = async (
  pool: Pool,
  appId: string,
  conversionEventId: string,
): Promise<FraudFlag | null> => {
  const result = await pool.query<ConversionRow>(
    `SELECT e.event_id, e.event_name, e."timestamp", e.properties,
            ar.click_id::text AS click_id, c.created_at AS click_created_at
     FROM events e
     LEFT JOIN attribution_results ar ON ar.app_id = e.app_id AND ar.conversion_event_id = e.event_id
     LEFT JOIN clicks c ON c.click_id = ar.click_id
     WHERE e.app_id = $1 AND e.event_id = $2
     LIMIT 1`,
    [appId, conversionEventId],
  );
  const conversion = result.rows[0];
  if (!conversion) {
    return null;
  }

  let score = 0;
  const reasons: string[] = [];

  if (conversion.click_id && conversion.click_created_at) {
    const timing = checkConversionTiming(
      new Date(conversion.click_created_at),
      new Date(conversion.timestamp),
      config.minConversionSeconds,
    );
    if (timing.suspicious) {
      score += WEIGHTS.tooFastConversion;
      reasons.push('too_fast_conversion');
    }
  }

  if (conversion.event_name === 'purchase') {
    const receipt = validateReceiptShape(conversion.properties ?? {});
    if (!receipt.valid) {
      score += WEIGHTS.invalidReceipt * receipt.reasons.length;
      reasons.push(...receipt.reasons);
    }
    const transactionId = conversion.properties?.transaction_id;
    if (typeof transactionId === 'string' && transactionId.length > 0) {
      const duplicate = await checkDuplicateTransaction(
        pool,
        appId,
        transactionId,
        conversionEventId,
      );
      if (duplicate) {
        score += WEIGHTS.duplicateTransaction;
        reasons.push('duplicate_transaction');
      }
    }
  }

  return saveFraudFlag(pool, {
    appId,
    entityType: 'conversion',
    entityId: conversionEventId,
    score,
    reasons,
    isFraud: score >= config.fraudScoreThreshold,
  });
};
