const BOT_PATTERNS = [
  /bot/i,
  /crawler/i,
  /spider/i,
  /slurp/i,
  /googlebot/i,
  /bingbot/i,
  /yandexbot/i,
  /baiduspider/i,
  /duckduckbot/i,
  /facebookexternalhit/i,
  /curl\//i,
  /wget\//i,
  /python-requests/i,
  /axios\//i,
  /go-http-client/i,
  /headlesschrome/i,
  /phantomjs/i,
  /puppeteer/i,
  /playwright/i,
];

export const isBotUserAgent = (userAgent: string | null | undefined): boolean => {
  if (!userAgent) {
    return false;
  }
  return BOT_PATTERNS.some((pattern) => pattern.test(userAgent));
};
