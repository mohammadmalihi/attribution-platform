import { sendViaBeacon, sendViaFetch, type TransportOptions } from './transport.js';

export interface QueueOptions extends TransportOptions {
  batchSize: number;
  flushIntervalMs: number;
  maxRetries: number;
  baseBackoffMs: number;
}

interface QueuedEvent {
  eventId: string;
  payload: Record<string, unknown>;
  retries: number;
}

export class EventQueue {
  private pending: QueuedEvent[] = [];
  private seenIds = new Set<string>();
  private timer: ReturnType<typeof setTimeout> | undefined;
  private flushing = false;
  private backoffUntil = 0;

  constructor(private readonly options: QueueOptions) {}

  enqueue(event: Record<string, unknown>): void {
    const eventId = event.event_id as string;
    if (this.seenIds.has(eventId)) {
      return;
    }
    this.seenIds.add(eventId);
    this.pending.push({ eventId, payload: event, retries: 0 });

    if (this.pending.length >= this.options.batchSize) {
      void this.flush();
    } else {
      this.scheduleFlush();
    }
  }

  private scheduleFlush(): void {
    if (this.timer) {
      return;
    }
    this.timer = setTimeout(() => {
      this.timer = undefined;
      void this.flush();
    }, this.options.flushIntervalMs);
  }

  async flush(): Promise<void> {
    if (this.flushing || this.pending.length === 0) {
      return;
    }
    if (Date.now() < this.backoffUntil) {
      this.scheduleFlush();
      return;
    }
    this.flushing = true;
    try {
      const batch = this.pending.slice(0, this.options.batchSize);
      const result = await sendViaFetch(
        batch.map((item) => item.payload),
        this.options,
      );

      if (result === 'ok' || result === 'drop') {
        const sentIds = new Set(batch.map((item) => item.eventId));
        this.pending = this.pending.filter((item) => !sentIds.has(item.eventId));
      } else {
        for (const item of batch) {
          item.retries += 1;
        }
        this.pending = this.pending.filter((item) => item.retries <= this.options.maxRetries);
        const attempt = Math.min(...batch.map((item) => item.retries), this.options.maxRetries);
        this.backoffUntil = Date.now() + this.options.baseBackoffMs * 2 ** attempt;
      }
    } finally {
      this.flushing = false;
    }

    if (this.pending.length > 0) {
      this.scheduleFlush();
    }
  }

  flushWithBeacon(): void {
    if (this.pending.length === 0) {
      return;
    }
    const sent = sendViaBeacon(
      this.pending.map((item) => item.payload),
      this.options,
    );
    if (sent) {
      this.pending = [];
    }
  }

  size(): number {
    return this.pending.length;
  }

  dispose(): void {
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = undefined;
    }
  }
}
