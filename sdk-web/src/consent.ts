import { getLocalStorage, setLocalStorage } from './storage.js';

const CONSENT_STORAGE_KEY = 'attribution:consent';

export type ConsentState = 'granted' | 'denied' | 'unset';

export const getStoredConsent = (): ConsentState => {
  const value = getLocalStorage(CONSENT_STORAGE_KEY);
  return value === 'granted' || value === 'denied' ? value : 'unset';
};

export const persistConsent = (state: ConsentState): void => {
  setLocalStorage(CONSENT_STORAGE_KEY, state);
};

export const isDoNotTrackEnabled = (): boolean => {
  if (typeof navigator === 'undefined') {
    return false;
  }
  const flags = [
    navigator.doNotTrack,
    (window as unknown as { doNotTrack?: string }).doNotTrack,
    (navigator as unknown as { msDoNotTrack?: string }).msDoNotTrack,
  ];
  return flags.some((flag) => flag === '1' || flag === 'yes');
};

export interface ConsentDecision {
  allowed: boolean;
  reason: 'granted' | 'not_required' | 'denied' | 'unset' | 'do_not_track';
}

export const evaluateConsent = (options: {
  requireConsent: boolean;
  respectDoNotTrack: boolean;
  consent: ConsentState;
}): ConsentDecision => {
  if (options.respectDoNotTrack && isDoNotTrackEnabled()) {
    return { allowed: false, reason: 'do_not_track' };
  }
  if (!options.requireConsent) {
    return { allowed: true, reason: 'not_required' };
  }
  if (options.consent === 'granted') {
    return { allowed: true, reason: 'granted' };
  }
  return { allowed: false, reason: options.consent === 'denied' ? 'denied' : 'unset' };
};
