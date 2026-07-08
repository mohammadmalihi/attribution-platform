import { afterEach, describe, expect, it, vi } from 'vitest';
import { EventQueue } from '../src/queue.js';

const baseOptions = {
  apiUrl: 'https://collector.example.com',
  appKey: 'test-key',
  batchSize: 3,
  flushIntervalMs: 50,
  maxRetries: 2,
  baseBackoffMs: 10,
};

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('EventQueue', () => {
  it('flushes automatically once the batch size is reached', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, status: 202 });
    vi.stubGlobal('fetch', fetchMock);

    const queue = new EventQueue(baseOptions);
    queue.enqueue({ event_id: '1' });
    queue.enqueue({ event_id: '2' });
    queue.enqueue({ event_id: '3' });

    await vi.waitFor(() => expect(queue.size()).toBe(0));
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [, requestInit] = fetchMock.mock.calls[0];
    const body = JSON.parse(requestInit.body as string);
    expect(body.events).toHaveLength(3);
  });

  it('deduplicates events with the same event_id', () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, status: 202 });
    vi.stubGlobal('fetch', fetchMock);

    const queue = new EventQueue({ ...baseOptions, batchSize: 100 });
    queue.enqueue({ event_id: 'dup' });
    queue.enqueue({ event_id: 'dup' });
    expect(queue.size()).toBe(1);
  });

  it('retries on failure and eventually drops after max retries', async () => {
    vi.useFakeTimers();
    const start = new Date('2026-07-01T00:00:00.000Z');
    vi.setSystemTime(start);

    const fetchMock = vi.fn().mockRejectedValue(new Error('network down'));
    vi.stubGlobal('fetch', fetchMock);

    const queue = new EventQueue({ ...baseOptions, batchSize: 100 });
    queue.enqueue({ event_id: 'flaky' });

    await queue.flush();
    expect(queue.size()).toBe(1);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    vi.setSystemTime(new Date(start.getTime() + 25));
    await queue.flush();
    expect(queue.size()).toBe(1);
    expect(fetchMock).toHaveBeenCalledTimes(2);

    vi.setSystemTime(new Date(start.getTime() + 25 + 45));
    await queue.flush();
    expect(queue.size()).toBe(0);
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it('drops events immediately on a 400 validation error', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: false, status: 400 });
    vi.stubGlobal('fetch', fetchMock);

    const queue = new EventQueue({ ...baseOptions, batchSize: 100 });
    queue.enqueue({ event_id: 'invalid' });
    await queue.flush();
    expect(queue.size()).toBe(0);
  });

  it('sends the remaining queue via sendBeacon on flushWithBeacon', () => {
    const beaconMock = vi.fn().mockReturnValue(true);
    Object.defineProperty(window.navigator, 'sendBeacon', {
      value: beaconMock,
      configurable: true,
    });

    const queue = new EventQueue({ ...baseOptions, batchSize: 100 });
    queue.enqueue({ event_id: 'a' });
    queue.enqueue({ event_id: 'b' });
    queue.flushWithBeacon();

    expect(beaconMock).toHaveBeenCalledTimes(1);
    expect(queue.size()).toBe(0);
    const [url] = beaconMock.mock.calls[0];
    expect(url).toContain('k=test-key');
  });
});
