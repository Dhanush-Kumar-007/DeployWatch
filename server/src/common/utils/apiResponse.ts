import type { Response } from 'express';

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface SuccessEnvelope<T> {
  success: true;
  data: T;
  meta?: PaginationMeta;
}

export function sendSuccess<T>(
  response: Response,
  data: T,
  statusCode = 200,
  meta?: PaginationMeta,
): Response<SuccessEnvelope<T>> {
  const envelope: SuccessEnvelope<T> = meta
    ? { success: true, data, meta }
    : { success: true, data };
  return response.status(statusCode).json(envelope);
}
