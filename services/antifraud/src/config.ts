import 'dotenv/config';

export const config = {
  host: process.env.HOST ?? '0.0.0.0',
  port: Number(process.env.PORT ?? 4005),
  databaseUrl:
    process.env.DATABASE_URL ?? 'postgres://attribution:attribution@localhost:5432/attribution',
  minConversionSeconds: Number(process.env.MIN_CONVERSION_SECONDS ?? 2),
  clickVelocityWindowSeconds: Number(process.env.CLICK_VELOCITY_WINDOW_SECONDS ?? 60),
  clickVelocityMaxPerIp: Number(process.env.CLICK_VELOCITY_MAX_PER_IP ?? 20),
  clickVelocityMaxPerFingerprint: Number(process.env.CLICK_VELOCITY_MAX_PER_FINGERPRINT ?? 10),
  fraudScoreThreshold: Number(process.env.FRAUD_SCORE_THRESHOLD ?? 50),
};

export type Config = typeof config;
