import { Queue, type JobsOptions } from 'bullmq';
import type { Redis } from 'ioredis';
import { config } from './config.js';

export const QUEUE_NAMES = {
  standard: 'events.standard',
  conversion: 'events.conversion',
} as const;

export type QueueKey = keyof typeof QUEUE_NAMES;

export type CollectorQueues = Record<QueueKey, Queue>;

const CONVERSION_EVENTS = new Set(['signup', 'purchase', 'custom_event']);

export const queueKeyForEvent = (eventName: string): QueueKey =>
  CONVERSION_EVENTS.has(eventName) ? 'conversion' : 'standard';

export const defaultJobOptions: JobsOptions = {
  attempts: 5,
  backoff: { type: 'exponential', delay: 1000 },
  removeOnComplete: { age: 3600, count: 10000 },
  removeOnFail: { age: 7 * 24 * 3600 },
};

export const createQueues = (
  connection: Redis,
  prefix: string = config.queuePrefix,
): CollectorQueues => ({
  standard: new Queue(QUEUE_NAMES.standard, { connection, prefix, defaultJobOptions }),
  conversion: new Queue(QUEUE_NAMES.conversion, { connection, prefix, defaultJobOptions }),
});

export const enqueueEvent = async (
  queues: CollectorQueues,
  event: { event_id: string; event_name: string },
): Promise<string> => {
  const key = queueKeyForEvent(event.event_name);
  await queues[key].add(event.event_name, event, { jobId: event.event_id });
  return QUEUE_NAMES[key];
};

export const totalWaiting = async (queues: CollectorQueues): Promise<number> => {
  const counts = await Promise.all(Object.values(queues).map((queue) => queue.getWaitingCount()));
  return counts.reduce((sum, count) => sum + count, 0);
};

export const closeQueues = async (queues: CollectorQueues): Promise<void> => {
  await Promise.all(Object.values(queues).map((queue) => queue.close()));
};
