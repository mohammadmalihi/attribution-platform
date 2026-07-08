export interface PageInfo {
  url: string;
  path: string;
  referrer?: string;
  title?: string;
}

export const collectPageInfo = (): PageInfo => ({
  url: window.location.href,
  path: window.location.pathname,
  referrer: document.referrer || undefined,
  title: document.title || undefined,
});

export interface ClientInfo {
  user_agent?: string;
  language?: string;
  screen?: { width: number; height: number; pixel_ratio?: number };
  timezone?: string;
}

export const collectClientInfo = (): ClientInfo => {
  let timezone: string | undefined;
  try {
    timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  } catch {
    timezone = undefined;
  }
  return {
    user_agent: navigator.userAgent,
    language: navigator.language,
    screen: {
      width: window.screen?.width ?? 0,
      height: window.screen?.height ?? 0,
      pixel_ratio: window.devicePixelRatio,
    },
    timezone,
  };
};
