import type { RequestHandler } from 'express';
import type { Role } from '../constants/enums';
import { AppError } from '../errors/AppError';

export function authorize(...roles: Role[]): RequestHandler {
  return (request, _response, next) => {
    if (!request.user) {
      next(AppError.unauthenticated('Authentication required'));
      return;
    }
    if (!roles.includes(request.user.role)) {
      next(AppError.forbidden());
      return;
    }
    next();
  };
}
