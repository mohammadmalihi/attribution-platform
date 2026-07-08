import { describe, expect, it } from 'vitest';
import {
  captureMarketingParams,
  persistMarketingParams,
  readPersistedMarketingParams,
} from '../src/urlParams.js';

describe('urlParams', () => {
  it('captures utm params and click_id from the URL', () => {
    const params = captureMarketingParams(
      'https://shop.example.com/?utm_source=google&utm_medium=cpc&utm_campaign=summer&click_id=abc123&other=ignored',
    );
    expect(params).toEqual({
      utm_source: 'google',
      utm_medium: 'cpc',
      utm_campaign: 'summer',
      click_id: 'abc123',
    });
  });

  it('returns undefined when no marketing params are present', () => {
    expect(captureMarketingParams('https://shop.example.com/pricing')).toBeUndefined();
  });

  it('returns undefined for an invalid URL', () => {
    expect(captureMarketingParams('not a url')).toBeUndefined();
  });

  it('round-trips through sessionStorage', () => {
    const params = { utm_source: 'newsletter', click_id: 'xyz' };
    persistMarketingParams(params, window.sessionStorage);
    expect(readPersistedMarketingParams(window.sessionStorage)).toEqual(params);
  });
});
