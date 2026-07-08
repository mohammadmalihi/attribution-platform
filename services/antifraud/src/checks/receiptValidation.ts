import type { Pool } from 'pg';

export interface ReceiptResult {
  valid: boolean;
  reasons: string[];
}

export interface PurchaseProperties {
  amount?: unknown;
  currency?: unknown;
  transaction_id?: unknown;
}

export const validateReceiptShape = (properties: PurchaseProperties): ReceiptResult => {
  const reasons: string[] = [];
  const amount = Number(properties.amount);
  if (!Number.isFinite(amount) || amount <= 0) {
    reasons.push('non_positive_amount');
  }
  if (typeof properties.currency !== 'string' || properties.currency.length !== 3) {
    reasons.push('invalid_currency');
  }
  return { valid: reasons.length === 0, reasons };
};

export const checkDuplicateTransaction = async (
  pool: Pool,
  appId: string,
  transactionId: string,
  excludeEventId: string,
): Promise<boolean> => {
  const result = await pool.query<{ count: string }>(
    `SELECT count(*)::int AS count FROM events
     WHERE app_id = $1
       AND event_name = 'purchase'
       AND event_id <> $2
       AND properties->>'transaction_id' = $3`,
    [appId, excludeEventId, transactionId],
  );
  return Number(result.rows[0]?.count ?? 0) > 0;
};
