import client from 'prom-client';

export const registry = new client.Registry();

client.collectDefaultMetrics({ register: registry });

export const resultsTotal = new client.Counter({
  name: 'attribution_results_total',
  help: 'Attribution results grouped by result and method',
  labelNames: ['result', 'method'] as const,
  registers: [registry],
});

export const clicksTotal = new client.Counter({
  name: 'attribution_clicks_total',
  help: 'Tracking-link clicks recorded',
  registers: [registry],
});

export const linksTotal = new client.Counter({
  name: 'attribution_links_total',
  help: 'Tracking links created',
  registers: [registry],
});

export const requestDuration = new client.Histogram({
  name: 'attribution_request_duration_seconds',
  help: 'Request duration grouped by route and status',
  labelNames: ['method', 'route', 'status'] as const,
  buckets: [0.001, 0.005, 0.01, 0.05, 0.1, 0.5, 1],
  registers: [registry],
});
