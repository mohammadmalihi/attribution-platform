import { Worker, type Job } from 'bullmq';
import type { Redis } from 'ioredis';
import { config } from './config.js';
import { processConversion, type ConversionInput, type ProcessDeps } from './processConversion.js';

export const createConversionWorker = (deps: ProcessDeps, connection: Redis): Worker => {
  return new Worker(
    config.conversionQueue,
    async (job: Job) => {
      const event = job.data as ConversionInput & { event_name: string };
      if (!config.conversions.includes(event.event_name)) {
        return { skipped: true };
      }
      const { decision, inserted } = await processConversion(deps, event);
      return { result: decision.result, method: decision.method, inserted };
    },
    { connection, prefix: config.queuePrefix, concurrency: 5 },
  );
};
