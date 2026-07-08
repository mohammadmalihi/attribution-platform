import { config } from './config.js';
import { totalWaiting, type CollectorQueues } from './queue.js';

const SAMPLE_TTL_MS = 1000;

interface Sample {
  value: number;
  at: number;
}

export const createBackpressure = (queues: CollectorQueues) => {
  let sample: Sample = { value: 0, at: 0 };

  return async (): Promise<boolean> => {
    const now = Date.now();
    if (now - sample.at > SAMPLE_TTL_MS) {
      const value = await totalWaiting(queues).catch(() => 0);
      sample = { value, at: now };
    }
    return sample.value > config.maxQueueDepth;
  };
};

export type BackpressureCheck = ReturnType<typeof createBackpressure>;
