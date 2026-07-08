import client from 'prom-client';

export const registry = new client.Registry();

client.collectDefaultMetrics({ register: registry });

export const reportRequests = new client.Counter({
  name: 'reporting_requests_total',
  help: 'Report requests grouped by report and cache outcome',
  labelNames: ['report', 'cache'] as const,
  registers: [registry],
});

export const reportDuration = new client.Histogram({
  name: 'reporting_query_duration_seconds',
  help: 'Duration of report computation grouped by report',
  labelNames: ['report'] as const,
  buckets: [0.005, 0.01, 0.05, 0.1, 0.25, 0.5, 1, 2],
  registers: [registry],
});
