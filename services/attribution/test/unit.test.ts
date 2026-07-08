import { describe, expect, it } from 'vitest';
import { computeFingerprint } from '../src/fingerprint.js';
import { classifyNoMatch } from '../src/matcher.js';

describe('fingerprint', () => {
  it('is stable and case-insensitive on the user agent', () => {
    expect(computeFingerprint('1.1.1.1', 'UA')).toBe(computeFingerprint('1.1.1.1', 'ua'));
  });

  it('differs when ip or user agent differ', () => {
    expect(computeFingerprint('1.1.1.1', 'A')).not.toBe(computeFingerprint('2.2.2.2', 'A'));
    expect(computeFingerprint('1.1.1.1', 'A')).not.toBe(computeFingerprint('1.1.1.1', 'B'));
  });
});

describe('classifyNoMatch', () => {
  it('is direct without a referrer', () => {
    expect(classifyNoMatch({ app_id: 'a' })).toBe('direct');
  });

  it('is organic with an external referrer', () => {
    expect(
      classifyNoMatch({
        app_id: 'a',
        page: { url: 'https://ex.com/p', referrer: 'https://google.com/s' },
      }),
    ).toBe('organic');
  });

  it('is direct when the referrer is the same host', () => {
    expect(
      classifyNoMatch({
        app_id: 'a',
        page: { url: 'https://ex.com/p', referrer: 'https://ex.com/home' },
      }),
    ).toBe('direct');
  });
});
