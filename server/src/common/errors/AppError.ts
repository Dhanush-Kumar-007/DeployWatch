import { ERROR_CODES, type ErrorCode } from './errorCodes';

export class AppError extends Error {
  readonly isOperational = true;

  constructor(
    readonly statusCode: number,
    readonly code: ErrorCode,
    message: string,
    readonly details?: unknown,
  ) {
    super(message);
    this.name = 'AppError';
    Object.setPrototypeOf(this, new.target.prototype);
  }

  static validation(message: string, details?: unknown): AppError {
    return new AppError(400, ERROR_CODES.VALIDATION_ERROR, message, details);
  }

  static unauthenticated(message = 'Authentication required'): AppError {
    return new AppError(401, ERROR_CODES.UNAUTHENTICATED, message);
  }

  static tokenExpired(message = 'Access token has expired'): AppError {
    return new AppError(401, ERROR_CODES.TOKEN_EXPIRED, message);
  }

  static forbidden(message = 'You do not have permission to perform this action'): AppError {
    return new AppError(403, ERROR_CODES.FORBIDDEN, message);
  }

  static notFound(message = 'Resource not found'): AppError {
    return new AppError(404, ERROR_CODES.NOT_FOUND, message);
  }

  static conflict(message = 'Resource conflict'): AppError {
    return new AppError(409, ERROR_CODES.CONFLICT, message);
  }

  static invalidTransition(message: string): AppError {
    return new AppError(422, ERROR_CODES.INVALID_STATE_TRANSITION, message);
  }
}
