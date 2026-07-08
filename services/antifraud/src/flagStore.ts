import { randomUUID } from 'node:crypto';
import type { Pool } from 'pg';

export interface FraudFlag {
  id: string;
  appId: string;
  entityType: 'click' | 'conversion';
  entityId: string;
  score: number;
  reasons: string[];
  isFraud: boolean;
  createdAt: string;
}

export const saveFraudFlag = async (
  pool: Pool,
  input: Omit<FraudFlag, 'id' | 'createdAt'>,
): Promise<FraudFlag> => {
  const id = randomUUID();
  const result = await pool.query<{
    id: string;
    app_id: string;
    entity_type: string;
    entity_id: string;
    score: number;
    reasons: string[];
    is_fraud: boolean;
    created_at: string;
  }>(
    `INSERT INTO fraud_flags (id, app_id, entity_type, entity_id, score, reasons, is_fraud)
     VALUES ($1,$2,$3,$4,$5,$6,$7)
     ON CONFLICT (app_id, entity_type, entity_id)
     DO UPDATE SET score = EXCLUDED.score, reasons = EXCLUDED.reasons, is_fraud = EXCLUDED.is_fraud, created_at = now()
     RETURNING id, app_id, entity_type, entity_id, score, reasons, is_fraud, created_at`,
    [id, input.appId, input.entityType, input.entityId, input.score, input.reasons, input.isFraud],
  );
  const row = result.rows[0]!;
  return {
    id: row.id,
    appId: row.app_id,
    entityType: row.entity_type as 'click' | 'conversion',
    entityId: row.entity_id,
    score: row.score,
    reasons: row.reasons,
    isFraud: row.is_fraud,
    createdAt: row.created_at,
  };
};

export const listFraudFlags = async (
  pool: Pool,
  appId: string,
  entityType?: string,
): Promise<FraudFlag[]> => {
  const values: unknown[] = [appId];
  let clause = '';
  if (entityType) {
    values.push(entityType);
    clause = `AND entity_type = $${values.length}`;
  }
  const result = await pool.query<{
    id: string;
    app_id: string;
    entity_type: string;
    entity_id: string;
    score: number;
    reasons: string[];
    is_fraud: boolean;
    created_at: string;
  }>(
    `SELECT id, app_id, entity_type, entity_id, score, reasons, is_fraud, created_at
     FROM fraud_flags WHERE app_id = $1 ${clause}
     ORDER BY created_at DESC LIMIT 200`,
    values,
  );
  return result.rows.map((row) => ({
    id: row.id,
    appId: row.app_id,
    entityType: row.entity_type as 'click' | 'conversion',
    entityId: row.entity_id,
    score: row.score,
    reasons: row.reasons,
    isFraud: row.is_fraud,
    createdAt: row.created_at,
  }));
};
