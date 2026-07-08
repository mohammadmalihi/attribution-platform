import { describe, expect, it } from 'vitest';
import { isBotUserAgent } from '../src/checks/botDetection.js';
import { checkConversionTiming } from '../src/checks/conversionTiming.js';
import { validateReceiptShape } from '../src/checks/receiptValidation.js';

describe('bot detection', () => {
  it('flags known bot and crawler user agents', () => {
    expect(isBotUserAgent('Mozilla/5.0 (compatible; Googlebot/2.1)')).toBe(true);
    expect(isBotUserAgent('curl/8.0.1')).toBe(true);
    expect(isBotUserAgent('python-requests/2.31.0')).toBe(true);
    expect(isBotUserAgent(null)).toBe(true);
  });

  it('allows normal browser user agents', () => {
    expect(
      isBotUserAgent(
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120 Safari/537.36',
      ),
    ).toBe(false);
  });
});

describe('conversion timing', () => {
  it('flags a conversion that happens implausibly fast after the click', () => {
    const click = new Date('2026-07-01T00:00:00.000Z');
    const conversion = new Date('2026-07-01T00:00:01.000Z');
    const result = checkConversionTiming(click, conversion, 2);
    expect(result.suspicious).toBe(true);
    expect(result.secondsElapsed).toBe(1);
  });

  it('does not flag a conversion with plausible timing', () => {
    const click = new Date('2026-07-01T00:00:00.000Z');
    const conversion = new Date('2026-07-01T00:05:00.000Z');
    const result = checkConversionTiming(click, conversion, 2);
    expect(result.suspicious).toBe(false);
  });
});

describe('receipt validation', () => {
  it('accepts a well-formed receipt', () => {
    const result = validateReceiptShape({ amount: 49.99, currency: 'USD' });
    expect(result.valid).toBe(true);
  });

  it('rejects a non-positive amount', () => {
    const result = validateReceiptShape({ amount: 0, currency: 'USD' });
    expect(result.valid).toBe(false);
    expect(result.reasons).toContain('non_positive_amount');
  });

  it('rejects a malformed currency', () => {
    const result = validateReceiptShape({ amount: 10, currency: 'US' });
    expect(result.valid).toBe(false);
    expect(result.reasons).toContain('invalid_currency');
  });
});
