import autocannon from 'autocannon';
import { randomUUID } from 'node:crypto';

const url = process.env.LOADTEST_URL ?? 'http://localhost:4001/v1/events';
const apiKey = process.env.LOADTEST_API_KEY ?? 'dev-key-123';
const duration = Number(process.env.LOADTEST_DURATION_SECONDS ?? 20);
const connections = Number(process.env.LOADTEST_CONNECTIONS ?? 50);

const run = async (): Promise<void> => {
  const result = await autocannon({
    url,
    method: 'POST',
    connections,
    duration,
    headers: {
      'content-type': 'application/json',
      'x-api-key': apiKey,
    },
    setupClient: (client) => {
      client.setBody('{}');
      client.on('response', () => undefined);
    },
    requests: [
      {
        method: 'POST',
        setupRequest: (request) => {
          const eventId = randomUUID();
          const visitorId = randomUUID();
          return {
            ...request,
            body: JSON.stringify({
              schema_version: 1,
              event_id: eventId,
              event_name: 'page_view',
              visitor_id: visitorId,
              session_id: visitorId,
              timestamp: new Date().toISOString(),
              sdk_version: 'loadtest-1.0.0',
              page: { url: 'https://loadtest.example.com/', path: '/' },
              properties: {},
            }),
          };
        },
      },
    ],
  });

  process.stdout.write(autocannon.printResult(result) + '\n');
  process.stdout.write(
    JSON.stringify(
      {
        requests: result.requests,
        throughput: result.throughput,
        latency: result.latency,
        errors: result.errors,
        non2xx: result.non2xx,
        timeouts: result.timeouts,
      },
      null,
      2,
    ) + '\n',
  );
};

void run();
