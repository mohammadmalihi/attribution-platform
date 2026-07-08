import { AttributionSDK, type AttributionInitOptions } from './sdk.js';

export type { AttributionInitOptions } from './sdk.js';
export { AttributionSDK } from './sdk.js';

const instance = new AttributionSDK();

export const init = (appKey: string, options: AttributionInitOptions): void =>
  instance.init(appKey, options);

export const track = (eventName: string, properties?: Record<string, unknown>): void =>
  instance.track(eventName, properties);

export const trackPageView = (properties?: Record<string, unknown>): void =>
  instance.trackPageView(properties);

export const identify = (userId: string, traits?: Record<string, unknown>): void =>
  instance.identify(userId, traits);

export const setConsent = (granted: boolean): void => instance.setConsent(granted);

export const reset = (): void => instance.reset();

export const flush = (): Promise<void> => instance.flush();

export default {
  init,
  track,
  trackPageView,
  identify,
  setConsent,
  reset,
  flush,
};
