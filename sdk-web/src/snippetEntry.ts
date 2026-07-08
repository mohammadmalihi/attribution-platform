import sdk from './index.js';
import { LOADER_METHODS } from './loaderSnippet.js';

type QueuedCall = [string, ...unknown[]];

interface QueueStub {
  q?: QueuedCall[];
}

const applyQueuedCalls = (): void => {
  const win = window as unknown as { attribution?: QueueStub };
  const queued = win.attribution?.q ?? [];

  const api = sdk as unknown as Record<string, (...args: unknown[]) => unknown>;
  win.attribution = api as unknown as QueueStub;

  for (const call of queued) {
    const [method, ...args] = call;
    if (
      LOADER_METHODS.includes(method as (typeof LOADER_METHODS)[number]) &&
      typeof api[method] === 'function'
    ) {
      api[method](...args);
    }
  }
};

applyQueuedCalls();
