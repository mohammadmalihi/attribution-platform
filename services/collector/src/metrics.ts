import client from 'prom-client';

export const registry = new client.Registry();

client.collectDefaultMetrics({ register: registry });

export const eventsReceived = new client.Counter({
  name: 'collector_events_received_total',
  help: 'Events received by the collector grouped by outcome',
  labelNames: ['event_name', 'result'] as const,
  registers: [registry],
});

export const batchSize = new client.Histogram({
  name: 'collector_batch_size',
  help: 'Number of events per ingestion request',
  buckets: [1, 2, 5, 10, 25, 50, 100],
  registers: [registry],
});

export const enqueued = new client.Counter({
  name: 'collector_queue_enqueued_total',
  help: 'Events pushed onto a queue grouped by queue name',
  labelNames: ['queue'] as const,
  registers: [registry],
});

export const errorsTotal = new client.Counter({
  name: 'collector_errors_total',
  help: 'Errors grouped by type',
  labelNames: ['type'] as const,
  registers: [registry],
});

export const requestDuration = new client.Histogram({
  name: 'collector_request_duration_seconds',
  help: 'Request duration grouped by route and status',
  labelNames: ['method', 'route', 'status'] as const,
  buckets: [0.001, 0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1],
  registers: [registry],
});
