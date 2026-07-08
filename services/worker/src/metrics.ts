import client from 'prom-client';

export const registry = new client.Registry();

client.collectDefaultMetrics({ register: registry });

export const eventsProcessed = new client.Counter({
  name: 'worker_events_processed_total',
  help: 'Events processed by the storage worker grouped by outcome',
  labelNames: ['outcome'] as const,
  registers: [registry],
});

export const eventsStored = new client.Counter({
  name: 'worker_events_stored_total',
  help: 'Events written to Postgres (excludes deduplicated rows)',
  registers: [registry],
});

export const forwardedTotal = new client.Counter({
  name: 'worker_conversions_forwarded_total',
  help: 'Conversion events forwarded to the attribution queue',
  registers: [registry],
});

export const deadLetterTotal = new client.Counter({
  name: 'worker_dead_letter_total',
  help: 'Malformed events routed to the dead-letter queue',
  registers: [registry],
});

export const batchSize = new client.Histogram({
  name: 'worker_batch_size',
  help: 'Number of events per Postgres insert batch',
  buckets: [1, 5, 10, 25, 50, 100, 200],
  registers: [registry],
});

export const insertDuration = new client.Histogram({
  name: 'worker_insert_duration_seconds',
  help: 'Duration of batched Postgres inserts',
  buckets: [0.001, 0.005, 0.01, 0.05, 0.1, 0.25, 0.5, 1],
  registers: [registry],
});

export const queueLag = new client.Gauge({
  name: 'worker_queue_lag',
  help: 'Waiting jobs per source queue',
  labelNames: ['queue'] as const,
  registers: [registry],
});
