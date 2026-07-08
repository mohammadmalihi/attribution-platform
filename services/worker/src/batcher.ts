import type { Pool } from 'pg';
import { insertEventsBatch, type StoredEvent } from './insert.js';
import { batchSize, eventsStored, insertDuration } from './metrics.js';

interface PendingEvent {
  event: StoredEvent;
  resolve: () => void;
  reject: (error: unknown) => void;
}

export interface BatcherOptions {
  maxSize: number;
  intervalMs: number;
}

export const createBatcher = (pool: Pool, options: BatcherOptions) => {
  let buffer: PendingEvent[] = [];
  let timer: NodeJS.Timeout | null = null;

  const flush = async (): Promise<void> => {
    if (timer) {
      clearTimeout(timer);
      timer = null;
    }
    if (buffer.length === 0) {
      return;
    }
    const pending = buffer;
    buffer = [];

    const startedAt = Date.now();
    try {
      const stored = await insertEventsBatch(
        pool,
        pending.map((item) => item.event),
      );
      batchSize.observe(pending.length);
      insertDuration.observe((Date.now() - startedAt) / 1000);
      eventsStored.inc(stored);
      for (const item of pending) {
        item.resolve();
      }
    } catch (error) {
      for (const item of pending) {
        item.reject(error);
      }
    }
  };

  const add = (event: StoredEvent): Promise<void> =>
    new Promise<void>((resolve, reject) => {
      buffer.push({ event, resolve, reject });
      if (buffer.length >= options.maxSize) {
        void flush();
      } else if (!timer) {
        timer = setTimeout(() => void flush(), options.intervalMs);
      }
    });

  return { add, flush };
};

export type Batcher = ReturnType<typeof createBatcher>;
