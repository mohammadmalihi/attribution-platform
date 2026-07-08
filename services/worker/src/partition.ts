import type { Pool } from 'pg';

export const partitionSuffix = (date: Date): string =>
  `${date.getUTCFullYear()}${String(date.getUTCMonth() + 1).padStart(2, '0')}`;

const ensured = new Set<string>();

export const ensurePartition = async (pool: Pool, date: Date): Promise<string> => {
  const suffix = partitionSuffix(date);
  const name = `events_${suffix}`;
  if (ensured.has(name)) {
    return name;
  }
  const start = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1));
  const end = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 1));
  await pool.query(
    `CREATE TABLE IF NOT EXISTS ${name} PARTITION OF events
     FOR VALUES FROM ('${start.toISOString()}') TO ('${end.toISOString()}')`,
  );
  ensured.add(name);
  return name;
};

export const resetPartitionCache = (): void => {
  ensured.clear();
};
