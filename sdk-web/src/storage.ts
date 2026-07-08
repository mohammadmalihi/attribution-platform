export interface CookieOptions {
  domain?: string;
  maxAgeSeconds?: number;
  path?: string;
  sameSite?: 'Lax' | 'Strict' | 'None';
  secure?: boolean;
}

export const setCookie = (name: string, value: string, options: CookieOptions = {}): void => {
  if (typeof document === 'undefined') {
    return;
  }
  const parts = [`${encodeURIComponent(name)}=${encodeURIComponent(value)}`];
  parts.push(`path=${options.path ?? '/'}`);
  if (options.domain) {
    parts.push(`domain=${options.domain}`);
  }
  if (options.maxAgeSeconds !== undefined) {
    parts.push(`max-age=${options.maxAgeSeconds}`);
  }
  parts.push(`samesite=${options.sameSite ?? 'Lax'}`);
  if (options.secure ?? true) {
    parts.push('secure');
  }
  document.cookie = parts.join('; ');
};

export const getCookie = (name: string): string | undefined => {
  if (typeof document === 'undefined') {
    return undefined;
  }
  const target = `${encodeURIComponent(name)}=`;
  const entry = document.cookie.split('; ').find((part) => part.startsWith(target));
  return entry ? decodeURIComponent(entry.slice(target.length)) : undefined;
};

export const getLocalStorage = (key: string): string | undefined => {
  try {
    return window.localStorage.getItem(key) ?? undefined;
  } catch {
    return undefined;
  }
};

export const setLocalStorage = (key: string, value: string): void => {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    return;
  }
};

export const removeLocalStorage = (key: string): void => {
  try {
    window.localStorage.removeItem(key);
  } catch {
    return;
  }
};

export const getSessionStorage = (key: string): string | undefined => {
  try {
    return window.sessionStorage.getItem(key) ?? undefined;
  } catch {
    return undefined;
  }
};

export const setSessionStorage = (key: string, value: string): void => {
  try {
    window.sessionStorage.setItem(key, value);
  } catch {
    return;
  }
};
