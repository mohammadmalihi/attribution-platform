import { beforeEach, describe, expect, it } from 'vitest';
import {
  getOrCreateVisitorId,
  getStoredUserId,
  persistUserId,
  clearIdentity,
} from '../src/identity.js';

const options = { visitorCookieMaxAgeSeconds: 3600 };

beforeEach(() => {
  document.cookie.split(';').forEach((cookie) => {
    const name = cookie.split('=')[0]?.trim();
    if (name) {
      document.cookie = `${name}=;expires=Thu, 01 Jan 1970 00:00:00 GMT;path=/`;
    }
  });
  window.localStorage.clear();
});

describe('identity', () => {
  it('generates a visitor id and persists it in both cookie and localStorage', () => {
    const id = getOrCreateVisitorId(options);
    expect(id).toMatch(/^[0-9a-f-]{36}$/);
    expect(document.cookie).toContain('_attr_vid=');
    expect(window.localStorage.getItem('attribution:visitor_id')).toBe(id);
  });

  it('reuses the same visitor id on subsequent calls', () => {
    const first = getOrCreateVisitorId(options);
    const second = getOrCreateVisitorId(options);
    expect(second).toBe(first);
  });

  it('recovers the visitor id from localStorage when the cookie is missing', () => {
    const id = getOrCreateVisitorId(options);
    document.cookie = '_attr_vid=;expires=Thu, 01 Jan 1970 00:00:00 GMT;path=/';
    const recovered = getOrCreateVisitorId(options);
    expect(recovered).toBe(id);
  });

  it('stores and clears the user id', () => {
    expect(getStoredUserId()).toBeUndefined();
    persistUserId('user_42');
    expect(getStoredUserId()).toBe('user_42');
    clearIdentity();
    expect(getStoredUserId()).toBeUndefined();
  });
});
