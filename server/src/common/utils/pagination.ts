import type { PaginationMeta } from './apiResponse';

export interface Pagination {
  page: number;
  limit: number;
  skip: number;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function parseInteger(value: unknown, fallback: number): number {
  const numericValue =
    typeof value === 'number' || typeof value === 'string'
      ? Number(value)
      : Number.NaN;

  return Number.isFinite(numericValue) ? Math.trunc(numericValue) : fallback;
}

export function parsePagination(query: unknown): Pagination {
  const values = isRecord(query) ? query : {};
  const page = Math.max(1, parseInteger(values.page, 1));
  const limit = Math.min(50, Math.max(1, parseInteger(values.limit, 10)));

  return { page, limit, skip: (page - 1) * limit };
}

export function buildMeta(
  total: number,
  page: number,
  limit: number,
): PaginationMeta {
  return {
    page,
    limit,
    total,
    totalPages: limit > 0 ? Math.ceil(total / limit) : 0,
  };
}
