import { config } from './config.js';

export interface TimeRange {
  from: string;
  to: string;
}

export interface QueryLike {
  from?: unknown;
  to?: unknown;
  page?: unknown;
  page_size?: unknown;
  group_by?: unknown;
}

export const parseTimeRange = (query: QueryLike): TimeRange => {
  const toDate = (value: unknown, fallback: Date): Date => {
    if (typeof value === 'string' && value.length > 0) {
      const parsed = new Date(value);
      if (!Number.isNaN(parsed.getTime())) {
        return parsed;
      }
    }
    return fallback;
  };
  const now = new Date();
  const defaultFrom = new Date(now.getTime() - 30 * 24 * 3600 * 1000);
  const from = toDate(query.from, defaultFrom);
  const to = toDate(query.to, now);
  return { from: from.toISOString(), to: to.toISOString() };
};

export interface Pagination {
  page: number;
  pageSize: number;
  offset: number;
}

export const parsePagination = (query: QueryLike): Pagination => {
  const page = Math.max(1, Number(query.page ?? 1) || 1);
  const requestedSize = Number(query.page_size ?? config.defaultPageSize) || config.defaultPageSize;
  const pageSize = Math.min(Math.max(1, requestedSize), config.maxPageSize);
  return { page, pageSize, offset: (page - 1) * pageSize };
};

export const parseGroupBy = (query: QueryLike, allowed: string[], fallback: string[]): string[] => {
  if (typeof query.group_by !== 'string' || query.group_by.length === 0) {
    return fallback;
  }
  const requested = query.group_by.split(',').map((value) => value.trim());
  const filtered = requested.filter((value) => allowed.includes(value));
  return filtered.length > 0 ? filtered : fallback;
};
