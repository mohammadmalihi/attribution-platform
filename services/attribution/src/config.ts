import 'dotenv/config';

const hoursToMs = (raw: string | undefined, fallbackHours: number): number =>
  Number(raw ?? fallbackHours) * 3600 * 1000;

export const config = {
  host: process.env.HOST ?? '0.0.0.0',
  port: Number(process.env.PORT ?? 4002),
  databaseUrl:
    process.env.DATABASE_URL ?? 'postgres://attribution:attribution@localhost:5432/attribution',
  redisUrl: process.env.REDIS_URL ?? 'redis://localhost:6379',
  attributionWindowMs: hoursToMs(process.env.ATTRIBUTION_WINDOW_HOURS, 168),
  fingerprintWindowMs: hoursToMs(process.env.FINGERPRINT_WINDOW_HOURS, 24),
  defaultModel: (process.env.ATTRIBUTION_MODEL ?? 'last_touch') as 'last_touch' | 'first_touch',
  conversions: (process.env.ATTRIBUTION_CONVERSIONS ?? 'signup,purchase')
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean),
  conversionQueue: process.env.CONVERSION_QUEUE ?? 'attribution.conversions',
  queuePrefix: process.env.QUEUE_PREFIX ?? 'attribution',
  publicBaseUrl: process.env.PUBLIC_BASE_URL ?? 'http://localhost:4002',
  cookieVisitor: process.env.COOKIE_VISITOR ?? '_apv',
  cookieClick: process.env.COOKIE_CLICK ?? '_apc',
  cookieDomain: process.env.COOKIE_DOMAIN || undefined,
  attributionVersion: process.env.ATTRIBUTION_VERSION ?? 'attribution-1.0.0',
  uploadDir: process.env.UPLOAD_DIR ?? 'uploads',
  maxUploadBytes: Number(process.env.MAX_UPLOAD_BYTES ?? 500 * 1024 * 1024),
};

export type Config = typeof config;
