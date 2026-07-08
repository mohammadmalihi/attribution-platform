import { newVisitorId } from '@attribution/event-schema';
import {
  getCookie,
  getLocalStorage,
  removeLocalStorage,
  setCookie,
  setLocalStorage,
} from './storage.js';

const VISITOR_COOKIE = '_attr_vid';
const VISITOR_STORAGE_KEY = 'attribution:visitor_id';
const USER_STORAGE_KEY = 'attribution:user_id';

export interface IdentityOptions {
  cookieDomain?: string;
  visitorCookieMaxAgeSeconds: number;
}

export const getOrCreateVisitorId = (options: IdentityOptions): string => {
  const fromCookie = getCookie(VISITOR_COOKIE);
  if (fromCookie) {
    setLocalStorage(VISITOR_STORAGE_KEY, fromCookie);
    return fromCookie;
  }
  const fromStorage = getLocalStorage(VISITOR_STORAGE_KEY);
  if (fromStorage) {
    setCookie(VISITOR_COOKIE, fromStorage, {
      domain: options.cookieDomain,
      maxAgeSeconds: options.visitorCookieMaxAgeSeconds,
    });
    return fromStorage;
  }
  const generated = newVisitorId();
  setCookie(VISITOR_COOKIE, generated, {
    domain: options.cookieDomain,
    maxAgeSeconds: options.visitorCookieMaxAgeSeconds,
  });
  setLocalStorage(VISITOR_STORAGE_KEY, generated);
  return generated;
};

export const getStoredUserId = (): string | undefined => getLocalStorage(USER_STORAGE_KEY);

export const persistUserId = (userId: string): void => {
  setLocalStorage(USER_STORAGE_KEY, userId);
};

export const clearIdentity = (): void => {
  removeLocalStorage(VISITOR_STORAGE_KEY);
  removeLocalStorage(USER_STORAGE_KEY);
};
