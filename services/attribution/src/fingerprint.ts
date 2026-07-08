import { createHash } from 'node:crypto';
import type { FastifyRequest } from 'fastify';

export const computeFingerprint = (ip: string, userAgent: string): string =>
  createHash('sha256').update(`${ip.trim()}|${userAgent.trim().toLowerCase()}`).digest('hex');

export const getClientIp = (request: FastifyRequest): string => {
  const forwarded = request.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.length > 0) {
    return forwarded.split(',')[0]!.trim();
  }
  return request.ip;
};
