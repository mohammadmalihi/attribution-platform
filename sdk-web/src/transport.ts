export interface TransportOptions {
  apiUrl: string;
  appKey: string;
}

export type SendResult = 'ok' | 'retry' | 'drop';

export const sendViaFetch = async (
  events: unknown[],
  options: TransportOptions,
): Promise<SendResult> => {
  try {
    const response = await fetch(`${options.apiUrl}/v1/events`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-api-key': options.appKey },
      body: JSON.stringify({ events }),
      keepalive: events.length <= 10,
    });
    if (response.ok || response.status === 202) {
      return 'ok';
    }
    if (response.status === 400 || response.status === 413) {
      return 'drop';
    }
    return 'retry';
  } catch {
    return 'retry';
  }
};

export const sendViaBeacon = (events: unknown[], options: TransportOptions): boolean => {
  if (typeof navigator === 'undefined' || typeof navigator.sendBeacon !== 'function') {
    return false;
  }
  const url = `${options.apiUrl}/v1/events?k=${encodeURIComponent(options.appKey)}`;
  const blob = new Blob([JSON.stringify({ events })], { type: 'application/json' });
  return navigator.sendBeacon(url, blob);
};
