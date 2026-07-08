import client from 'prom-client';

export const registry = new client.Registry();

client.collectDefaultMetrics({ register: registry });

export const flagsTotal = new client.Counter({
  name: 'antifraud_flags_total',
  help: 'Fraud checks grouped by entity type and outcome',
  labelNames: ['entity_type', 'outcome'] as const,
  registers: [registry],
});

export const scanDuration = new client.Histogram({
  name: 'antifraud_scan_duration_seconds',
  help: 'Duration of a scoring check',
  labelNames: ['entity_type'] as const,
  buckets: [0.005, 0.01, 0.05, 0.1, 0.25, 0.5, 1],
  registers: [registry],
});
