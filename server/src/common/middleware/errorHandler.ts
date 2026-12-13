import type { ErrorRequestHandler } from 'express';
import { env } from '../../config/env';
import { AppError } from '../errors/AppError';
import { ERROR_CODES } from '../errors/errorCodes';

interface ErrorEnvelope {
  success: false;
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function sendError(
  response: Parameters<ErrorRequestHandler>[2],
  statusCode: number,
  code: string,
  message: string,
  details?: unknown,
): void {
  const error = details === undefined
    ? { code, message }
    : { code, message, details };
  const envelope: ErrorEnvelope = { success: false, error };
  response.status(statusCode).json(envelope);
}

export const errorHandler: ErrorRequestHandler = (
  error: unknown,
  request,
  response,
  _next,
) => {
  if (error instanceof AppError) {
    sendError(
      response,
      error.statusCode,
      error.code,
      error.message,
      error.details,
    );
    return;
  }

  if (isRecord(error) && error.type === 'entity.parse.failed') {
    sendError(
      response,
      400,
      ERROR_CODES.VALIDATION_ERROR,
      'Malformed JSON body',
    );
    return;
  }

  if (isRecord(error) && error.name === 'ValidationError') {
    const fields = isRecord(error.errors) ? error.errors : {};
    const details = Object.entries(fields).map(([path, value]) => ({
      path,
      message: isRecord(value) && typeof value.message === 'string'
        ? value.message
        : 'Invalid value',
    }));
    sendError(
      response,
      400,
      ERROR_CODES.VALIDATION_ERROR,
      'Database validation failed',
      details,
    );
    return;
  }

  if (isRecord(error) && error.name === 'CastError') {
    sendError(
      response,
      400,
      ERROR_CODES.VALIDATION_ERROR,
      'Invalid value for database field',
    );
    return;
  }

  if (isRecord(error) && error.code === 11000) {
    sendError(
      response,
      409,
      ERROR_CODES.CONFLICT,
      'A record with this value already exists',
    );
    return;
  }

  console.error(`Unexpected error for request ${request.id}`);
  const message =
    env.NODE_ENV === 'production'
      ? 'Internal server error'
      : error instanceof Error
        ? error.message
        : 'Internal server error';
  sendError(response, 500, ERROR_CODES.INTERNAL_ERROR, message);
};
