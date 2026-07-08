import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { evaluateConsent, getStoredConsent, persistConsent } from '../src/consent.js';

beforeEach(() => {
  window.localStorage.clear();
});

afterEach(() => {
  vi.unstubAllGlobals();
  Object.defineProperty(window.navigator, 'doNotTrack', { value: undefined, configurable: true });
});

describe('consent', () => {
  it('defaults to unset and persists granted/denied', () => {
    expect(getStoredConsent()).toBe('unset');
    persistConsent('granted');
    expect(getStoredConsent()).toBe('granted');
    persistConsent('denied');
    expect(getStoredConsent()).toBe('denied');
  });

  it('allows tracking when consent is not required and DNT is off', () => {
    const decision = evaluateConsent({
      requireConsent: false,
      respectDoNotTrack: true,
      consent: 'unset',
    });
    expect(decision).toEqual({ allowed: true, reason: 'not_required' });
  });

  it('blocks tracking until consent is granted when required', () => {
    expect(
      evaluateConsent({ requireConsent: true, respectDoNotTrack: false, consent: 'unset' }),
    ).toEqual({ allowed: false, reason: 'unset' });
    expect(
      evaluateConsent({ requireConsent: true, respectDoNotTrack: false, consent: 'denied' }),
    ).toEqual({ allowed: false, reason: 'denied' });
    expect(
      evaluateConsent({ requireConsent: true, respectDoNotTrack: false, consent: 'granted' }),
    ).toEqual({ allowed: true, reason: 'granted' });
  });

  it('blocks tracking when Do Not Track is enabled, regardless of consent', () => {
    Object.defineProperty(window.navigator, 'doNotTrack', { value: '1', configurable: true });
    const decision = evaluateConsent({
      requireConsent: false,
      respectDoNotTrack: true,
      consent: 'granted',
    });
    expect(decision).toEqual({ allowed: false, reason: 'do_not_track' });
  });
});
