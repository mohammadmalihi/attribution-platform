import { createHmac } from 'node:crypto';
import { Queue, Worker, type Job } from 'bullmq';
import type { Redis } from 'ioredis';
import type { Pool } from 'pg';
import { config } from './config.js';
import { findActiveWebhooksForEvent } from './webhooks.js';

export const WEBHOOK_QUEUE_NAME = 'webhooks.delivery';

interface WebhookJobData {
  webhookId: string;
  url: string;
  secret: string;
  payload: Record<string, unknown>;
}

export const signPayload = (secret: string, body: string): string =>
  createHmac('sha256', secret).update(body).digest('hex');

export const createWebhookQueue = (connection: Redis): Queue<WebhookJobData> =>
  new Queue<WebhookJobData>(WEBHOOK_QUEUE_NAME, {
    connection,
    prefix: config.queuePrefix,
    defaultJobOptions: {
      attempts: 5,
      backoff: { type: 'exponential', delay: 2000 },
      removeOnComplete: { age: 3600, count: 1000 },
      removeOnFail: { age: 7 * 24 * 3600 },
    },
  });

export const enqueueWebhookDeliveries = async (
  pool: Pool,
  queue: Queue<WebhookJobData>,
  appId: string,
  eventType: string,
  payload: Record<string, unknown>,
): Promise<number> => {
  const webhooks = await findActiveWebhooksForEvent(pool, appId, eventType);
  for (const webhook of webhooks) {
    await queue.add(
      'deliver',
      { webhookId: webhook.id, url: webhook.url, secret: webhook.secret, payload },
      { jobId: `${webhook.id}__${payload.event_id as string}` },
    );
  }
  return webhooks.length;
};

const deliver = async (job: Job<WebhookJobData>): Promise<void> => {
  const body = JSON.stringify(job.data.payload);
  const signature = signPayload(job.data.secret, body);
  const response = await fetch(job.data.url, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-attribution-signature': signature,
    },
    body,
  });
  if (!response.ok) {
    throw new Error(`webhook delivery failed with status ${response.status}`);
  }
};

export const createWebhookWorker = (connection: Redis): Worker<WebhookJobData> =>
  new Worker<WebhookJobData>(WEBHOOK_QUEUE_NAME, deliver, {
    connection,
    prefix: config.queuePrefix,
    concurrency: 10,
  });
